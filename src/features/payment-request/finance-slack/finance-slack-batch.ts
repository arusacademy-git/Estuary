import { PaymentType, Prisma } from "@prisma/client";

import { prisma } from "@/lib/db/prisma";
import { scheduleSlackRequestNotice } from "@/lib/slack/request-thread";
import { matchesFinancePaymentType } from "./finance-payment-list-preparation";
import type { FinancePaymentListItem } from "./finance-payment-list";
import {
  approvePaymentVoucherInBankInDatabase,
  returnPaymentVoucherFromBankToFinanceInDatabase,
} from "@/data/payment-vouchers/prisma-payment-voucher-repository";
import { decideInvoicePaymentInBankInDatabase } from "@/data/payment-requests/invoice-payment/prisma-repository";
import { decideTravelAllowanceInBankInDatabase } from "@/data/payment-requests/travel-allowance/prisma-repository";
import { decideCashAdvanceInBankInDatabase } from "@/data/payment-requests/cash-advance/prisma-cash-advance-repository";
import { decidePettyCashInBankInDatabase } from "@/data/payment-requests/petty-cash/prisma-repository";
import { decideClaimInBankInDatabase } from "@/data/payment-requests/claims/prisma-repository";

export type BankDecision = "APPROVED_IN_BANK" | "RETURN_TO_FINANCE";
const types: Record<FinancePaymentListItem["type"], PaymentType> = {
  PV: PaymentType.PAYMENT_VOUCHER,
  INV: PaymentType.INVOICE_PAYMENT,
  TA: PaymentType.TRAVEL_ALLOWANCE,
  CA: PaymentType.CASH_ADVANCE,
  PC: PaymentType.PETTY_CASH_TOPUP,
  CL: PaymentType.EXPENSE_CLAIM,
};

export async function partitionFinanceSlackItems(
  items: FinancePaymentListItem[],
) {
  const ids = items.map((item) => item.key.slice(item.type.length + 1));
  const records = await prisma.submission.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      organization_id: true,
      approval_steps: {
        where: { required_role: "DIRECTOR" },
        orderBy: { step_number: "desc" },
        take: 1,
        select: { assigned_user_id: true },
      },
    },
  });
  const byId = new Map(records.map((record) => [record.id, record]));
  const groups = new Map<string, FinancePaymentListItem[]>();
  for (const item of items) {
    const record = byId.get(item.key.slice(item.type.length + 1));
    const directorId = record?.approval_steps[0]?.assigned_user_id;
    if (!record || !directorId)
      throw new Error(
        `${item.reference} has no assigned Director for bank approval.`,
      );
    const key = `${record.organization_id}:${directorId}`;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.values()];
}

/** Resolve only the partition's trusted assigned Director, never a browser-supplied mention. */
export async function financeSlackDirectorRecipient(items: FinancePaymentListItem[]) {
  const records = await prisma.submission.findMany({
    where: { id: { in: items.map((item) => item.key.slice(item.type.length + 1)) } },
    select: {
      id: true, organization_id: true, approval_steps: {
        where: { required_role: "DIRECTOR" }, orderBy: { step_number: "desc" }, take: 1,
        select: { assigned_user_id: true },
      }
    },
  });
  const directorId = records[0]?.approval_steps[0]?.assigned_user_id;
  const organizationId = records[0]?.organization_id;
  if (!directorId || records.length !== items.length || records.some((r) =>
    r.organization_id !== organizationId || r.approval_steps[0]?.assigned_user_id !== directorId))
    throw new Error("Send a separate payment list for each assigned Director.");
  const member = await prisma.userOrgMembership.findFirst({
    where: {
      user_id: directorId, organization_id: organizationId, is_active: true,
      membership_status: "ACTIVE", roles: { some: { role: "DIRECTOR" } }
    },
    select: { slack_user_id: true },
  });
  if (!member) throw new Error("The assigned Director is not active in this organization.");
  let slackUserId = member.slack_user_id || "";
  if (directorId === "estuary-developer-director" && process.env.ESTUARY_DEV_SLACK_USER_ID?.trim())
    slackUserId = process.env.ESTUARY_DEV_SLACK_USER_ID.trim();
  else if (process.env.ESTUARY_BANK_SLACK_DEV === "true")
    throw new Error("Use Developer Test Director with the development workspace Slack member ID for bank testing.");
  else if (!slackUserId) {
    try {
      const map: unknown = JSON.parse(process.env.SLACK_DIRECTOR_USER_MAP ?? "{}");
      const matches = map && typeof map === "object" && !Array.isArray(map)
        ? Object.entries(map).filter(([, userId]) => userId === directorId).map(([slackId]) => slackId) : [];
      if (matches.length === 1) slackUserId = matches[0];
    } catch { /* Missing/ambiguous mappings fail closed below. */ }
  }
  if (!/^[UW][A-Z0-9]+$/.test(slackUserId))
    throw new Error("Link the assigned Director's Slack member ID in Administration before sending this payment list.");
  return { directorId, slackUserId };
}

export async function createFinanceSlackBatch(
  items: FinancePaymentListItem[],
  financeId: string,
) {
  const keys = new Set(items.map((item) => item.key));
  if (keys.size !== items.length)
    throw new Error("The payment list contains duplicate payments.");
  const ids = items.map((item) => item.key.slice(item.type.length + 1));
  if (
    items.some(
      (item, index) => item.key !== `${item.type}:${ids[index]}` || !ids[index],
    )
  ) {
    throw new Error("The payment list contains an invalid payment key.");
  }
  const records = await prisma.submission.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      organization_id: true,
      payment_type: true,
      current_state_code: true,
      submission_number: true,
      total_amount: true,
    },
  });
  if (records.length !== items.length)
    throw new Error("A payment in this list no longer exists.");
  const byId = new Map(records.map((record) => [record.id, record]));
  const organizationId = records[0].organization_id;
  if (records.some((record) => record.organization_id !== organizationId)) {
    throw new Error("Send a separate payment list for each organization.");
  }
  for (const item of items) {
    const record = byId.get(item.key.slice(item.type.length + 1));
    if (
      !record ||
      !matchesFinancePaymentType(item.type, record.payment_type) ||
      record.current_state_code !== "PAYMENT_PROCESSED"
    ) {
      throw new Error(
        `${item.reference} is no longer waiting for bank approval. Refresh the Finance queue.`,
      );
    }
    if (
      record.submission_number !== item.reference ||
      Number(record.total_amount) !== item.amount
    ) {
      throw new Error(
        `${item.reference} changed. Refresh the Finance queue before sending.`,
      );
    }
  }
  const member = await prisma.userOrgMembership.findFirst({
    where: {
      user_id: financeId,
      organization_id: organizationId,
      is_active: true,
      membership_status: "ACTIVE",
      roles: { some: { role: "FINANCE_ADMIN" } },
    },
  });
  if (!member)
    throw new Error(
      "Only an active Finance member can send this payment list.",
    );
  return prisma.exportBatch.create({
    data: {
      organization_id: organizationId,
      export_type: "SLACK_PAYMENT_LIST",
      requested_by_id: financeId,
      status: "PENDING",
      items: {
        create: items.map((item) => ({
          submission_id: item.key.slice(item.type.length + 1),
          snapshot_json: item as unknown as Prisma.InputJsonValue,
        })),
      },
    },
    include: { requested_by: { select: { name: true } } },
  });
}

export async function markFinanceSlackBatchSent(id: string) {
  await prisma.exportBatch.update({
    where: { id },
    data: { status: "COMPLETE", completed_at: new Date() },
  });
}

export async function markFinanceSlackBatchFailed(id: string, error: unknown) {
  await prisma.exportBatch.update({
    where: { id },
    data: {
      status: "FAILED",
      reason_text:
        error instanceof Error
          ? error.message.slice(0, 500)
          : "Slack delivery failed.",
    },
  });
}

export async function directorForSlackUser(
  slackUserId: string,
  batchId: string,
) {
  if (!batchId.startsWith("PL-")) return null;
  const batch = await prisma.exportBatch.findUnique({
    where: { id: batchId.slice(3) },
    select: { organization_id: true },
  });
  if (!batch) return null;
  // Explicit QA identity applies only to lists entirely assigned to the test Director.
  // Never alter the person's employee Slack link or infer a browser persona here.
  const developerSlackId = process.env.ESTUARY_DEV_SLACK_USER_ID?.trim();
  const testDirectorId = "estuary-developer-director";
  if (developerSlackId && slackUserId === developerSlackId) {
    const testBatch = await prisma.exportBatch.findUnique({
      where: { id: batchId.slice(3) },
      include: { items: true },
    });
    if (
      testBatch?.export_type === "SLACK_PAYMENT_LIST" &&
      testBatch.organization_id === batch.organization_id &&
      testBatch.items.length > 0
    ) {
      const assigned = await prisma.submission.findMany({
        where: {
          id: { in: testBatch.items.map((item) => item.submission_id) },
        },
        select: {
          id: true,
          organization_id: true,
          approval_steps: {
            where: { required_role: "DIRECTOR" },
            orderBy: { step_number: "desc" },
            take: 1,
            select: { assigned_user_id: true },
          },
        },
      });
      if (
        assigned.length === testBatch.items.length &&
        assigned.every(
          (item) =>
            item.organization_id === batch.organization_id &&
            item.approval_steps[0]?.assigned_user_id === testDirectorId,
        )
      ) {
        const testDirector = await prisma.userOrgMembership.findFirst({
          where: {
            user_id: testDirectorId,
            organization_id: batch.organization_id,
            is_active: true,
            membership_status: "ACTIVE",
            roles: { some: { role: "DIRECTOR" } },
          },
          select: { user_id: true },
        });
        if (testDirector) return testDirector.user_id;
      }
    }
  }
  const membership = await prisma.userOrgMembership.findFirst({
    where: {
      organization_id: batch.organization_id,
      slack_user_id: slackUserId,
      is_active: true,
      membership_status: "ACTIVE",
      roles: { some: { role: "DIRECTOR" } },
    },
    select: { user_id: true },
  });
  if (membership) return membership.user_id;

  // Keep existing approval mappings working until administrators match their
  // Director accounts in the employee directory.
  try {
    const legacyMap = JSON.parse(
      process.env.SLACK_DIRECTOR_USER_MAP ?? "{}",
    ) as Record<string, unknown>;
    const legacyUserId = legacyMap[slackUserId];
    return typeof legacyUserId === "string" && legacyUserId
      ? legacyUserId
      : null;
  } catch {
    return null;
  }
}

export async function decideFinanceSlackBatch(
  batchId: string,
  directorId: string,
  decision: BankDecision,
  slackUserId: string,
  reason?: string,
) {
  const id = batchId.startsWith("PL-") ? batchId.slice(3) : "";
  const batch = id
    ? await prisma.exportBatch.findUnique({
      where: { id },
      include: { items: true },
    })
    : null;
  if (
    !batch ||
    batch.export_type !== "SLACK_PAYMENT_LIST" ||
    batch.items.length === 0
  )
    throw new Error("Payment list not found.");
  const member = await prisma.userOrgMembership.findFirst({
    where: {
      user_id: directorId,
      organization_id: batch.organization_id,
      is_active: true,
      membership_status: "ACTIVE",
      roles: { some: { role: "DIRECTOR" } },
    },
  });
  if (!member)
    throw new Error(
      "This Slack user is not an active Director for the payment list.",
    );
  if (decision === "RETURN_TO_FINANCE" && (reason?.trim().length ?? 0) < 5)
    throw new Error("Enter a return reason of at least five characters.");
  const assigned = await prisma.submission.findMany({
    where: { id: { in: batch.items.map((item) => item.submission_id) } },
    select: {
      id: true,
      organization_id: true,
      approval_steps: {
        where: { required_role: "DIRECTOR" },
        orderBy: { step_number: "desc" },
        take: 1,
        select: { assigned_user_id: true },
      },
    },
  });
  if (
    assigned.length !== batch.items.length ||
    assigned.some(
      (item) =>
        item.organization_id !== batch.organization_id ||
        item.approval_steps[0]?.assigned_user_id !== directorId,
    )
  ) {
    throw new Error(
      "Only the Director assigned to every payment in this list can decide it.",
    );
  }
  if (batch.status === decision)
    return { alreadyApplied: true, count: batch.items.length };
  if (!["COMPLETE", "DECISION_FAILED"].includes(batch.status))
    throw new Error("This payment list cannot be decided again.");
  if (
    batch.status === "DECISION_FAILED" &&
    !batch.reason_text?.startsWith(`${decision}:`)
  )
    throw new Error(
      "This payment list already has a different bank decision in progress.",
    );
  const claimed = await prisma.exportBatch.updateMany({
    where: { id, status: batch.status },
    data: { status: "DECISION_PROCESSING", reason_text: decision },
  });
  if (claimed.count !== 1)
    throw new Error("This payment list is already being decided.");
  try {
    for (const item of batch.items) {
      const snapshot = item.snapshot_json as {
        type?: FinancePaymentListItem["type"];
        decision?: BankDecision;
      };
      if (snapshot.decision === decision) continue;
      if (!snapshot.type || types[snapshot.type] === undefined)
        throw new Error("Payment list contains an invalid payment type.");
      const current = await prisma.submission.findUnique({
        where: { id: item.submission_id },
        select: {
          organization_id: true,
          payment_type: true,
          current_state_code: true,
          transitions: {
            orderBy: { created_at: "desc" },
            take: 1,
            select: { action_code: true, actor_user_id: true },
          },
        },
      });
      if (
        !current ||
        current.organization_id !== batch.organization_id ||
        !matchesFinancePaymentType(snapshot.type, current.payment_type)
      ) {
        throw new Error(
          `Payment ${item.submission_id} is no longer part of this payment list.`,
        );
      }
      const completedStates: Record<
        FinancePaymentListItem["type"],
        [string, string]
      > = {
        PV: ["APPROVED_IN_BANK", "FINANCE_PROCESSING"],
        INV: ["APPROVED_IN_BANK", "PENDING_FINANCE_REVIEW"],
        TA: ["APPROVED_IN_BANK", "PENDING_FINANCE_VERIFICATION"],
        CA: ["APPROVED_IN_BANK", "PENDING_FINANCE_PROCESSING"],
        PC: ["APPROVED_IN_BANK", "PENDING_FINANCE_PAYMENT"],
        CL: ["APPROVED_IN_BANK", "PENDING_FINANCE_VERIFICATION"],
      };
      const expectedState =
        completedStates[snapshot.type][decision === "APPROVED_IN_BANK" ? 0 : 1];
      const expectedAction =
        snapshot.type === "PV"
          ? decision === "APPROVED_IN_BANK"
            ? "APPROVE_IN_BANK"
            : "RETURN_FROM_BANK"
          : decision;
      if (
        current?.current_state_code === expectedState &&
        current.transitions[0]?.action_code === expectedAction &&
        current.transitions[0]?.actor_user_id === directorId
      ) {
        await prisma.exportBatchItem.update({
          where: { id: item.id },
          data: {
            snapshot_json: {
              ...snapshot,
              decision,
              slackDirectorId: directorId,
              slackUserId,
              decidedAt: new Date().toISOString(),
            },
          },
        });
        continue;
      }
      if (current.current_state_code !== "PAYMENT_PROCESSED") {
        throw new Error(
          `Payment ${item.submission_id} is no longer waiting for bank approval.`,
        );
      }
      switch (snapshot.type) {
        case "PV":
          if (decision === "APPROVED_IN_BANK")
            await approvePaymentVoucherInBankInDatabase(
              item.submission_id,
              directorId,
            );
          else
            await returnPaymentVoucherFromBankToFinanceInDatabase(
              item.submission_id,
              directorId,
              reason!,
            );
          break;
        case "INV":
          await decideInvoicePaymentInBankInDatabase(
            item.submission_id,
            directorId,
            decision,
            reason,
          );
          break;
        case "TA":
          await decideTravelAllowanceInBankInDatabase(
            item.submission_id,
            directorId,
            decision,
            reason,
          );
          break;
        case "CA":
          await decideCashAdvanceInBankInDatabase(
            item.submission_id,
            directorId,
            decision,
            reason,
          );
          break;
        case "PC":
          await decidePettyCashInBankInDatabase(
            item.submission_id,
            directorId,
            decision,
            reason,
          );
          break;
        case "CL":
          await decideClaimInBankInDatabase(
            item.submission_id,
            directorId,
            decision,
            reason,
          );
          break;
      }
      await prisma.exportBatchItem.update({
        where: { id: item.id },
        data: {
          snapshot_json: {
            ...snapshot,
            decision,
            slackDirectorId: directorId,
            slackUserId,
            decidedAt: new Date().toISOString(),
          },
        },
      });
      scheduleSlackRequestNotice(item.submission_id, "status");
    }
    await prisma.exportBatch.update({
      where: { id },
      data: { status: decision, reason_text: reason?.trim() ?? null },
    });
    return { alreadyApplied: false, count: batch.items.length };
  } catch (error) {
    await prisma.exportBatch.update({
      where: { id },
      data: {
        status: "DECISION_FAILED",
        reason_text:
          `${decision}: ${error instanceof Error ? error.message : "Unknown error"}`.slice(
            0,
            500,
          ),
      },
    });
    throw error;
  }
}
