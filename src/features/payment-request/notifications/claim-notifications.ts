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
  if (record.status !== "PENDING_MANAGER_APPROVAL" || !record.managerApproverId)
    return;
  createSafely({
    recipientId: record.managerApproverId,
    actorId: actor.id,
    type: "CLAIM_SUBMITTED",
    entityType: "EXPENSE_CLAIM",
    entityId: record.id,
    referenceNumber: record.claimNumber,
    title: "Claim requires your approval",
    message: `${actor.name} submitted ${record.claimNumber}. Review the expenses and receipts before sending it to Finance.`,
    href: `/beta/project-manager/pending-approvals?type=CL&request=${encodeURIComponent(record.id)}`,
  });
}

export function notifyClaimManagerApproved(
  record: ClaimRecord,
  actor: BetaAccount,
) {
  createSafely({
    recipientId: record.requesterId,
    actorId: actor.id,
    type: "CLAIM_MANAGER_APPROVED",
    entityType: "EXPENSE_CLAIM",
    entityId: record.id,
    referenceNumber: record.claimNumber,
    title: "Claim approved by Manager",
    message: `${actor.name} approved ${record.claimNumber}. It is now with Finance for verification and payment.`,
    href: recordHref(record),
  });
  if (record.directorApproverId) {
    createSafely({
      recipientId: record.directorApproverId,
      actorId: actor.id,
      type: "CLAIM_MANAGER_APPROVED",
      entityType: "EXPENSE_CLAIM",
      entityId: record.id,
      referenceNumber: record.claimNumber,
      title: "Claim approved by Manager",
      message: `${actor.name} approved ${record.claimNumber} and sent it directly to Finance. No Director action is required.`,
      href: recordHref(record),
    });
  }
  notifyFinance(
    record,
    actor,
    "CLAIM_DIRECTOR_FORWARDED",
    "Claim ready for Finance verification",
    `${record.claimNumber} was approved by ${actor.name} and is ready for Finance verification.`,
  );
}

export function notifyClaimDirectorForwarded(
  record: ClaimRecord,
  actor: BetaAccount,
) {
  createSafely({
    recipientId: record.requesterId,
    actorId: actor.id,
    type: "CLAIM_DIRECTOR_FORWARDED",
    entityType: "EXPENSE_CLAIM",
    entityId: record.id,
    referenceNumber: record.claimNumber,
    title: "Claim approved for payment",
    message: `${actor.name} approved ${record.claimNumber}. It has returned to Finance for payment processing.`,
    href: recordHref(record),
  });
  if (record.status === "APPROVED_FOR_PAYMENT") {
    notifyFinance(
      record,
      actor,
      "CLAIM_DIRECTOR_FORWARDED",
      "Claim approved for payment",
      `${record.claimNumber} was approved by the assigned Director and is ready for payment processing.`,
    );
  }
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
