import { after } from "next/server";
import { PaymentType } from "@prisma/client";

import { prisma } from "@/lib/db/prisma";

type Notice = "submitted" | "status" | "payment" | "completed" | "reconciliation";

const claimPaymentTypes = new Set<PaymentType>([
  "EXPENSE_CLAIM",
  "INTERNET_COMMUTE_CLAIM",
  "MEDICAL_CLAIM",
  "MILEAGE_CLAIM",
  "PD_CLAIM",
  "TECH_CLAIM",
]);

function developerClaimSlackId(userId: string) {
  const id = process.env.ESTUARY_DEV_SLACK_USER_ID?.trim();
  return process.env.NODE_ENV === "development" &&
    /^estuary-developer-(staff|manager|director|finance|admin)$/.test(userId) &&
    id &&
    /^[UW][A-Z0-9]+$/.test(id)
    ? id
    : undefined;
}

const statusText: Record<string, string> = {
  APPROVE: "approved by Director — ready for Finance",
  REVIEW_BY_DIRECTOR: "approved by Director — ready for Finance",
  APPROVE_BY_DIRECTOR: "approved by Director — ready for Finance",
  REJECT: "returned by Director for correction",
  RECORD_PAYMENT: "PV generated — requester can share the signing link",
  ISSUE_RECIPIENT_LINK: "recipient signing link prepared by requester",
  COLLECT_SIGNATURE: "signed by the external recipient — awaiting requester confirmation of the signed PV",
  CONFIRM_SIGNED_PV: "signed PV confirmed by requester — awaiting Finance verification",
  APPROVE_BY_MANAGER: "approved by Manager",
  RETURN_BY_DIRECTOR: "returned by Director for correction",
  RETURN_BY_MANAGER: "returned by Manager for correction",
  RETURN_BY_FINANCE: "returned by Finance for correction",
  RETURN_RECONCILIATION: "reconciliation returned by Finance for correction",
  RETURN_FROM_BANK: "returned to Finance from bank approval",
  RETURN_SIGNED_PV: "returned by Finance for correction",
  APPROVE_IN_BANK: "approved in bank by Director",
  APPROVED_IN_BANK: "approved in bank by Director",
  RETURN_TO_FINANCE: "returned to Finance from bank approval",
};

const names: Record<PaymentType, string> = {
  PAYMENT_VOUCHER: "Payment Voucher",
  INVOICE_PAYMENT: "Invoice Payment",
  CASH_ADVANCE: "Cash Advance",
  TRAVEL_ALLOWANCE: "Travel Allowance",
  EXPENSE_CLAIM: "Expense Claim",
  INTERNET_COMMUTE_CLAIM: "Internet/Commute Claim",
  MEDICAL_CLAIM: "Medical Claim",
  MILEAGE_CLAIM: "Mileage Claim",
  PD_CLAIM: "PD Claim",
  TECH_CLAIM: "Tech Claim",
  PETTY_CASH_TOPUP: "Petty Cash",
};

function requestPath(type: PaymentType, reference: string, id: string) {
  switch (type) {
    case "PAYMENT_VOUCHER":
      return `/beta/payment-vouchers/${encodeURIComponent(id)}`;
    case "INVOICE_PAYMENT":
      return `/beta/payment-records/invoice-payments/${encodeURIComponent(id)}`;
    case "CASH_ADVANCE":
      return `/beta/payment-records/cash-advances/${encodeURIComponent(reference)}`;
    case "TRAVEL_ALLOWANCE":
      return `/beta/payment-records/travel-allowances/${encodeURIComponent(id)}`;
    case "PETTY_CASH_TOPUP":
      return `/beta/payment-records/petty-cash/${encodeURIComponent(reference)}`;
    default:
      return `/beta/payment-records/claims/${encodeURIComponent(reference)}`;
  }
}

function slackText(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function elapsed(start: Date, end: Date) {
  const minutes = Math.max(0, Math.round((end.getTime() - start.getTime()) / 60_000));
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"}`;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return `${hours} hour${hours === 1 ? "" : "s"}${remainder ? ` ${remainder} minutes` : ""}`;
}

async function postMessage(token: string, channel: string, text: string, threadTs?: string) {
  const response = await fetch("https://slack.com/api/chat.postMessage", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json; charset=utf-8",
    },
    body: JSON.stringify({
      channel,
      text,
      thread_ts: threadTs,
      unfurl_links: false,
      unfurl_media: false,
    }),
    signal: AbortSignal.timeout(5_000),
  });
  const result = (await response.json()) as {
    ok?: boolean;
    error?: string;
    ts?: string;
  };
  if (!response.ok || !result.ok || !result.ts)
    throw new Error(result.error ?? `Slack HTTP ${response.status}`);
  return result.ts;
}

/** Call after the database action succeeds. Slack delivery never changes its API result. */
export function scheduleSlackRequestNotice(submissionId: string, notice: Notice) {
  if (!process.env.SLACK_BOT_TOKEN || !process.env.SLACK_TEST_CHANNEL_ID) return;
  after(async () => {
    try {
      await deliverSlackRequestNotice(submissionId, notice);
    } catch (error) {
      console.error(`Slack ${notice} notice failed for ${submissionId}`, error);
    }
  });
}

export async function deliverSlackRequestNotice(submissionId: string, notice: Notice) {
  const token = process.env.SLACK_BOT_TOKEN?.trim();
  const channel = process.env.SLACK_TEST_CHANNEL_ID?.trim();
  if (!token || !channel) return;

  const submission = await prisma.submission.findUnique({
    where: { id: submissionId },
    select: {
      id: true,
      organization_id: true,
      payment_type: true,
      submission_number: true,
      submitted_at: true,
      submitted_by_id: true,
      current_assignee_id: true,
      current_state_code: true,
      submitted_by: { select: { name: true } },
    },
  });
  if (!submission?.submitted_at) return;
  const isClaim = claimPaymentTypes.has(submission.payment_type);

  // Direct mentions make later thread updates visible to their intended recipients.
  // Slack/OS preferences still determine banners, sound and Do Not Disturb behavior.
  const updateMentions = async () => {
    const ids = [
      ...new Set(
        [submission.submitted_by_id, submission.current_assignee_id].filter((id): id is string =>
          Boolean(id),
        ),
      ),
    ];
    const slackIds = await Promise.all(
      ids.map(async (userId) => {
        const developerId = developerClaimSlackId(userId);
        if (developerId) return developerId;
        const member = await prisma.userOrgMembership.findFirst({
          where: {
            organization_id: submission.organization_id,
            user_id: userId,
            is_active: true,
            membership_status: "ACTIVE",
          },
          select: { slack_user_id: true },
        });
        return member?.slack_user_id;
      }),
    );
    return [
      ...new Set(slackIds.filter((id): id is string => Boolean(id && /^[UW][A-Z0-9]+$/.test(id)))),
    ]
      .map((id) => ` <@${id}>`)
      .join("");
  };
  const mergeMentions = (...values: string[]) =>
    [
      ...new Set(
        values.flatMap((value) =>
          [...value.matchAll(/<@([UW][A-Z0-9]+)>/g)].map((match) => match[1]),
        ),
      ),
    ]
      .map((id) => ` <@${id}>`)
      .join("");

  const reference = submission.submission_number ?? submission.id;
  const base = new URL(process.env.ESTUARY_SLACK_BASE_URL || "https://estuary.arus.cc");
  if (base.protocol !== "https:") throw new Error("Estuary Slack links require HTTPS.");
  const link = new URL(
    requestPath(submission.payment_type, reference, submission.id),
    base,
  ).toString();
  let thread = await prisma.slackRequestThread.findUnique({
    where: { submission_id: submissionId },
  });

  // Existing requests have no Slack thread; only a new submission starts one.
  if (
    !thread &&
    notice !== "submitted" &&
    !(
      notice === "reconciliation" &&
      ["CASH_ADVANCE", "PETTY_CASH_TOPUP"].includes(submission.payment_type)
    )
  )
    return;
  if (!thread) {
    thread = await prisma.slackRequestThread.create({
      data: { submission_id: submissionId, channel_id: channel },
    });
  }

  if (!thread?.message_ts) {
    const membership = await prisma.userOrgMembership.findFirst({
      where: {
        organization_id: submission.organization_id,
        user_id: submission.submitted_by_id,
      },
      select: { slack_user_id: true },
    });
    const requesterSlackId =
      (isClaim ? developerClaimSlackId(submission.submitted_by_id) : undefined) ??
      membership?.slack_user_id;
    const requester =
      requesterSlackId && /^[UW][A-Z0-9]+$/.test(requesterSlackId)
        ? `<@${requesterSlackId}>`
        : slackText(submission.submitted_by.name);
    let approverMention = "";
    let requestName: string = names[submission.payment_type];
    if (
      (submission.payment_type === "PAYMENT_VOUCHER" ||
        submission.payment_type === "INVOICE_PAYMENT" ||
        submission.payment_type === "CASH_ADVANCE" ||
        submission.payment_type === "PETTY_CASH_TOPUP" ||
        submission.payment_type === "TRAVEL_ALLOWANCE") &&
      submission.current_assignee_id
    ) {
      const approverMembership = await prisma.userOrgMembership.findFirst({
        where: {
          organization_id: submission.organization_id,
          user_id: submission.current_assignee_id,
          is_active: true,
        },
        select: { slack_user_id: true },
      });
      const developerSlackId = process.env.ESTUARY_DEV_SLACK_USER_ID?.trim();
      const useDeveloperOverride =
        process.env.NODE_ENV === "development" &&
        submission.current_assignee_id === "estuary-developer-director" &&
        Boolean(developerSlackId && /^[UW][A-Z0-9]+$/.test(developerSlackId));
      const slackId = useDeveloperOverride ? developerSlackId : approverMembership?.slack_user_id;
      if (slackId && /^[UW][A-Z0-9]+$/.test(slackId)) {
        approverMention = ` Approval required from <@${slackId}>.`;
      }
    }
    if (isClaim) {
      const created = await prisma.submissionTransition.findFirst({
        where: {
          submission_id: submissionId,
          action_code: { in: ["CREATE", "RESUBMIT", "SUBMIT_DRAFT"] },
        },
        orderBy: { created_at: "desc" },
        select: { metadata_json: true },
      });
      const metadata = created?.metadata_json;
      const snapshot =
        metadata && typeof metadata === "object" && !Array.isArray(metadata)
          ? metadata.snapshot
          : undefined;
      if (snapshot && typeof snapshot === "object" && !Array.isArray(snapshot)) {
        if (
          submission.payment_type === "INTERNET_COMMUTE_CLAIM" &&
          Array.isArray(snapshot.lines) &&
          snapshot.lines.length > 0
        ) {
          const kinds = snapshot.lines.map((line) =>
            line && typeof line === "object" && !Array.isArray(line)
              ? line.internetCommuteKind
              : undefined,
          );
          if (kinds.every((kind) => kind === "INTERNET")) requestName = "Internet Claim";
          else if (kinds.every((kind) => kind === "COMMUTE")) requestName = "Commute Claim";
        }
        const ids = [
          snapshot.directorApproverId,
          snapshot.managerApproverId,
          ...(Array.isArray(snapshot.managerApproverIds) ? snapshot.managerApproverIds : []),
          submission.current_assignee_id,
        ].filter((id): id is string => typeof id === "string" && id !== submission.submitted_by_id);
        const members = await prisma.userOrgMembership.findMany({
          where: {
            organization_id: submission.organization_id,
            user_id: { in: [...new Set(ids)] },
            is_active: true,
            membership_status: "ACTIVE",
          },
          select: { slack_user_id: true },
        });
        const mentions = [
          ...new Set(
            members
              .map((member) => member.slack_user_id)
              .filter((id): id is string => Boolean(id && /^[UW][A-Z0-9]+$/.test(id))),
          ),
        ];
        approverMention =
          " Managers and Director are notified for information only." +
          mentions.map((id) => ` <@${id}>`).join("");
      }
    }
    const text = `New ${requestName} request *${slackText(reference)}* from ${requester}.${approverMention}${isClaim ? " Awaiting Finance verification." : ""} <${link}|View in Estuary>`;
    const ts = await postMessage(token, channel, text);
    thread = await prisma.slackRequestThread.update({
      where: { submission_id: submissionId },
      data: { message_ts: ts },
    });
  }

  if (notice === "submitted") return;

  if (notice === "status" || notice === "reconciliation") {
    const transitions = await prisma.submissionTransition.findMany({
      where: {
        submission_id: submissionId,
        action_code: {
          in: notice === "reconciliation" ? ["SUBMIT_RECONCILIATION"] : Object.keys(statusText),
        },
        created_at: { gte: submission.submitted_at },
      },
      orderBy: { created_at: "asc" },
      select: { id: true, action_code: true },
    });
    for (const transition of transitions) {
      if (
        submission.payment_type !== "PAYMENT_VOUCHER" &&
        ["RECORD_PAYMENT", "ISSUE_RECIPIENT_LINK", "COLLECT_SIGNATURE", "CONFIRM_SIGNED_PV"].includes(
          transition.action_code,
        )
      )
        continue;
      let message =
        transition.action_code === "SUBMIT_RECONCILIATION"
          ? "reconciliation submitted — awaiting Finance verification"
          : statusText[transition.action_code];
      if (
        (["CASH_ADVANCE", "PETTY_CASH_TOPUP", "TRAVEL_ALLOWANCE"].includes(
          submission.payment_type,
        ) ||
          isClaim) &&
        ["RETURN_BY_MANAGER", "RETURN_BY_DIRECTOR", "RETURN_BY_FINANCE"].includes(
          transition.action_code,
        )
      )
        message = "rejected and closed — requester must submit a new request";
      if (submission.payment_type === "PAYMENT_VOUCHER" && transition.action_code === "REJECT")
        message = "rejected and closed — requester must submit a new Payment Voucher";
      if (submission.payment_type === "PAYMENT_VOUCHER" && transition.action_code === "APPROVE") {
        const created = await prisma.submissionTransition.findFirst({
          where: { submission_id: submissionId, action_code: { in: ["CREATE", "SUBMIT"] } },
          orderBy: { created_at: "desc" },
          select: { metadata_json: true },
        });
        const metadata = created?.metadata_json;
        const snapshot =
          metadata && typeof metadata === "object" && !Array.isArray(metadata)
            ? metadata.snapshot
            : undefined;
        const managerId =
          snapshot &&
          typeof snapshot === "object" &&
          !Array.isArray(snapshot) &&
          snapshot.requesterRole !== "director" &&
          typeof snapshot.projectManagerId === "string"
            ? snapshot.projectManagerId
            : undefined;
        if (managerId && managerId !== submission.submitted_by_id) {
          const member = await prisma.userOrgMembership.findFirst({
            where: {
              organization_id: submission.organization_id,
              user_id: managerId,
              is_active: true,
              membership_status: "ACTIVE",
            },
            select: { slack_user_id: true },
          });
          const slackId = developerClaimSlackId(managerId) || member?.slack_user_id;
          message += ` — Manager notified for information only${slackId && /^[UW][A-Z0-9]+$/.test(slackId) ? ` <@${slackId}>` : ""}`;
        }
      }
      if (!message) continue;
      const delivered = await prisma.slackRequestStatusDelivery.findUnique({
        where: { transition_id: transition.id },
        select: { transition_id: true },
      });
      if (delivered) continue;
      let claimRecipient = "";
      if (
        ["CASH_ADVANCE", "PETTY_CASH_TOPUP"].includes(submission.payment_type) &&
        transition.action_code === "SUBMIT_RECONCILIATION"
      ) {
        const financeMembers = await prisma.userOrgMembership.findMany({
          where: {
            organization_id: submission.organization_id,
            is_active: true,
            membership_status: "ACTIVE",
            user_id: { not: submission.submitted_by_id },
            roles: { some: { role: "FINANCE_ADMIN" } },
          },
          select: { slack_user_id: true },
        });
        const ids = [
          ...new Set(
            financeMembers
              .map((member) => member.slack_user_id)
              .filter((id): id is string => Boolean(id && /^[UW][A-Z0-9]+$/.test(id))),
          ),
        ];
        claimRecipient = ids.map((id) => ` <@${id}>`).join("");
      }
      if (isClaim && transition.action_code === "APPROVED_IN_BANK") {
        let slackId = developerClaimSlackId(submission.submitted_by_id);
        if (!slackId) {
          const requesterMembership = await prisma.userOrgMembership.findFirst({
            where: {
              organization_id: submission.organization_id,
              user_id: submission.submitted_by_id,
              is_active: true,
            },
            select: { slack_user_id: true },
          });
          slackId = requesterMembership?.slack_user_id ?? undefined;
        }
        if (slackId && /^[UW][A-Z0-9]+$/.test(slackId)) claimRecipient = ` <@${slackId}>`;
      }
      if (transition.action_code !== "SUBMIT_RECONCILIATION") {
        claimRecipient = mergeMentions(claimRecipient, await updateMentions());
      }
      await postMessage(
        token,
        thread.channel_id,
        `*${slackText(reference)}* ${message}.${claimRecipient} <${link}|View in Estuary>`,
        thread.message_ts ?? undefined,
      );
      await prisma.slackRequestStatusDelivery.create({
        data: { transition_id: transition.id, submission_id: submissionId },
      });
    }
    return;
  }

  if (notice === "payment" && !thread.payment_notified_at) {
    const proof = await prisma.submissionTransition.findFirst({
      where: {
        submission_id: submissionId,
        action_code: { in: ["UPLOAD_TRANSACTION_PROOF", "MARK_PAID"] },
      },
      orderBy: { created_at: "asc" },
      select: { created_at: true },
    });
    const paidAt = proof?.created_at;
    if (paidAt) {
      const completed = submission.current_state_code === "COMPLETED";
      const nextStep = completed
        ? " The request is completed."
        : submission.payment_type === "CASH_ADVANCE"
          ? " Requester reconciliation and Finance verification are still required."
          : submission.payment_type === "PETTY_CASH_TOPUP"
            ? " Cash release and requester reconciliation must be completed, followed by Finance verification."
            : submission.payment_type === "PAYMENT_VOUCHER"
              ? " Finance generates the PV, then recipient signing, requester confirmation and final Finance verification are required."
              : " The request is awaiting its remaining workflow steps.";
      const recipients = await updateMentions();
      const text = `Transaction proof uploaded for *${slackText(reference)}*.${nextStep} Time from submission to payment: ${elapsed(submission.submitted_at, paidAt)}. <${link}|View payment proof in Estuary>${recipients}`;
      await postMessage(token, thread.channel_id, text, thread.message_ts ?? undefined);
      thread = await prisma.slackRequestThread.update({
        where: { submission_id: submissionId },
        data: { payment_notified_at: new Date() },
      });
    }
  }

  if (
    notice === "completed" &&
    !thread.completion_notified_at &&
    (submission.payment_type === "CASH_ADVANCE" ||
      submission.payment_type === "PETTY_CASH_TOPUP" ||
      submission.payment_type === "PAYMENT_VOUCHER")
  ) {
    if (submission.payment_type === "PAYMENT_VOUCHER" && submission.current_state_code !== "COMPLETED") return;
    const completed = await prisma.submissionTransition.findFirst({
      where: {
        submission_id: submissionId,
        action_code: { in: submission.payment_type === "PAYMENT_VOUCHER" ? ["COMPLETE"] : ["COMPLETE", "VERIFY_RECONCILIATION"] },
      },
      orderBy: { created_at: "desc" },
      select: { created_at: true },
    });
    if (!completed) return;
    const completionLink = submission.payment_type === "PAYMENT_VOUCHER"
      ? new URL(`/beta/payment-records?${new URLSearchParams({ scope: "mine", type: "PAYMENT_VOUCHER", summary: "COMPLETED", request: submission.id, open: "1" })}`, base).toString()
      : link;
    await postMessage(
      token,
      thread.channel_id,
      `${submission.payment_type === "PAYMENT_VOUCHER" ? "Payment Voucher verified, archived and completed" : "Reconciliation completed"} for *${slackText(reference)}*.${await updateMentions()} <${completionLink}|View in Estuary>`,
      thread.message_ts ?? undefined,
    );
    await prisma.slackRequestThread.update({
      where: { submission_id: submissionId },
      data: { completion_notified_at: new Date() },
    });
  }
}
