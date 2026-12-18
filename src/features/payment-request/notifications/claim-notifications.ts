import { createLocalNotification } from "@/data/notifications/local-notification-store";
import type { CreateNotificationInput } from "@/domain/notifications/types";
import type { ClaimRecord } from "@/domain/payment-requests/claims/types";
import { betaAccounts, type BetaAccount } from "@/lib/auth/beta-accounts";

function createSafely(input: CreateNotificationInput) {
  try {
    createLocalNotification(input);
  } catch (error) {
    console.error(
      "The Claim changed, but its notification could not be created.",
      error,
    );
  }
}

const recordHref = (record: ClaimRecord) =>
  `/beta/payment-records/claims/${encodeURIComponent(record.claimNumber)}`;

function notifyFinance(
  record: ClaimRecord,
  actor: BetaAccount,
  type: "CLAIM_SUBMITTED" | "CLAIM_DIRECTOR_FORWARDED",
  title: string,
  message: string,
) {
  const recipients =
    record.requesterRole === "finance"
      ? betaAccounts.filter((item) => item.id === record.requesterId)
      : betaAccounts.filter((item) => item.role === "finance");

  recipients.forEach((finance) =>
    createSafely({
      recipientId: finance.id,
      actorId: actor.id,
      type,
      entityType: "EXPENSE_CLAIM",
      entityId: record.id,
      referenceNumber: record.claimNumber,
      title,
      message,
      href: `/beta/finance/payment-requests/claims/${encodeURIComponent(record.claimNumber)}`,
    }),
  );
}

export function notifyClaimSubmitted(record: ClaimRecord, actor: BetaAccount) {
  if (record.status !== "PENDING_FINANCE_VERIFICATION") return;
  const managerIds = new Set(
    [record.managerApproverId, ...(record.managerApproverIds ?? [])].filter(
      (id): id is string => Boolean(id),
    ),
  );
  notifyFinance(
    record,
    actor,
    "CLAIM_SUBMITTED",
    "Claim ready for Finance processing",
    `${record.claimNumber} was submitted for verification and payment processing.${managerIds.size ? " Manager is notified for information only." : ""}`,
  );
  for (const managerId of managerIds)
    createSafely({
      recipientId: managerId,
      actorId: actor.id,
      type: "CLAIM_SUBMITTED",
      entityType: "EXPENSE_CLAIM",
      entityId: record.id,
      referenceNumber: record.claimNumber,
      title: "Claim submitted — for information",
      message: `${record.claimNumber} was sent directly to Finance. No Manager approval or rejection is required.`,
      href: recordHref(record),
    });
}

export function notifyClaimManagerApproved(
  record: ClaimRecord,
  actor: BetaAccount,
) {
  void record;
  void actor;
}

export function notifyClaimDirectorForwarded(
  record: ClaimRecord,
  actor: BetaAccount,
) {
  // Retained for old callers; request-stage Director forwarding is retired.
  void record;
  void actor;
}

export function notifyClaimReturned(
  record: ClaimRecord,
  actor: BetaAccount,
  stage: "Manager" | "Director" | "Finance",
) {
  createSafely({
    recipientId: record.requesterId,
    actorId: actor.id,
    type: "CLAIM_RETURNED",
    entityType: "EXPENSE_CLAIM",
    entityId: record.id,
    referenceNumber: record.claimNumber,
    title:
      stage === "Director"
        ? "Claim payment rejected"
        : "Claim returned for correction",
    message:
      stage === "Director"
        ? `${actor.name} rejected ${record.claimNumber}. Review the rejection reason in Payment Records.`
        : `${stage} returned ${record.claimNumber}. Review the correction notes before resubmitting.`,
    href: recordHref(record),
  });
}

export function notifyClaimPaid(record: ClaimRecord, actor: BetaAccount) {
  createSafely({
    recipientId: record.requesterId,
    actorId: actor.id,
    type: "CLAIM_PAID",
    entityType: "EXPENSE_CLAIM",
    entityId: record.id,
    referenceNumber: record.claimNumber,
    title: "Claim payment processed",
    message: `${record.claimNumber} was processed by Finance. Transaction proof will be available after it is uploaded.`,
    href: recordHref(record),
  });
}
