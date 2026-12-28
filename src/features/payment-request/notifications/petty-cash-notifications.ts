import { pettyCashWorkflow } from "@/domain/payment-requests/petty-cash/policy";
import { createLocalNotification } from "@/data/notifications/local-notification-store";
import type { CreateNotificationInput } from "@/domain/notifications/types";
import type { PettyCashRecord } from "@/domain/payment-requests/petty-cash/types";
import { betaAccounts, type BetaAccount } from "@/lib/auth/beta-accounts";

function createSafely(input: CreateNotificationInput) {
  try {
    createLocalNotification(input);
  } catch (error) {
    console.error(
      "The Petty Cash request changed, but its notification could not be created.",
      error,
    );
  }
}
const recordHref = (record: PettyCashRecord) =>
  `/beta/payment-records/petty-cash/${encodeURIComponent(record.requestNumber)}`;
export function notifyPettyCashSubmitted(
  record: PettyCashRecord,
  actor: BetaAccount,
) {
  const enabled = pettyCashWorkflow(record).managerApprovalEnabled;
  const recipients = enabled
    ? [
        ...new Set([
          record.managerApproverId,
          ...(record.managerApproverIds ?? []),
        ]),
      ]
    : [record.directorApproverId];
  for (const recipientId of recipients) {
    if (!recipientId || recipientId === actor.id) continue;
    createSafely({
      recipientId,
      actorId: actor.id,
      type: "PETTY_CASH_SUBMITTED",
      entityType: "PETTY_CASH",
      entityId: record.id,
      referenceNumber: record.requestNumber,
      title: "Petty Cash approval required",
      message: enabled
        ? "All assigned project Managers must approve before Director review."
        : "Director approval is required before Finance processing.",
      href: recordHref(record),
    });
  }
}
export function notifyPettyCashManagerApproved(
  record: PettyCashRecord,
  actor: BetaAccount,
) {
  createSafely({
    recipientId: record.requesterId,
    actorId: actor.id,
    type: "PETTY_CASH_MANAGER_APPROVED",
    entityType: "PETTY_CASH",
    entityId: record.id,
    referenceNumber: record.requestNumber,
    title: "Manager approved Petty Cash request",
    message: `${actor.name} approved ${record.requestNumber}. Director review starts after every assigned Manager approves.`,
    href: recordHref(record),
  });
}
export function notifyPettyCashDirectorApproved(
  record: PettyCashRecord,
  actor: BetaAccount,
) {
  createSafely({
    recipientId: record.requesterId,
    actorId: actor.id,
    type: "PETTY_CASH_DIRECTOR_APPROVED",
    entityType: "PETTY_CASH",
    entityId: record.id,
    referenceNumber: record.requestNumber,
    title: "Director approved Petty Cash request",
    message: `${actor.name} approved ${record.requestNumber}. Finance processing can now begin.`,
    href: recordHref(record),
  });
  betaAccounts
    .filter((item) => item.role === "finance" && item.id !== record.requesterId)
    .forEach((finance) =>
      createSafely({
        recipientId: finance.id,
        actorId: actor.id,
        type: "PETTY_CASH_DIRECTOR_APPROVED",
        entityType: "PETTY_CASH",
        entityId: record.id,
        referenceNumber: record.requestNumber,
        title: "Petty Cash request requires processing",
        message: `${actor.name} approved ${record.requestNumber}. Finance processing can now begin.`,
        href: `/beta/finance/payment-requests/petty-cash/${encodeURIComponent(record.requestNumber)}`,
      }),
    );
}
export function notifyPettyCashFinancePeerReviewed(
  record: PettyCashRecord,
  actor: BetaAccount,
) {
  createSafely({
    recipientId: record.requesterId,
    actorId: actor.id,
    type: "PETTY_CASH_FINANCE_REVIEWED",
    entityType: "PETTY_CASH",
    entityId: record.id,
    referenceNumber: record.requestNumber,
    title: "Independent preview recorded",
    message: `${actor.name} previewed ${record.requestNumber}. Finance processing continues independently.`,
    href: recordHref(record),
  });
}
export function notifyPettyCashReturned(
  record: PettyCashRecord,
  actor: BetaAccount,
  stage: "Manager" | "Director" | "Finance",
) {
  createSafely({
    recipientId: record.requesterId,
    actorId: actor.id,
    type: "PETTY_CASH_RETURNED",
    entityType: "PETTY_CASH",
    entityId: record.id,
    referenceNumber: record.requestNumber,
    title: "Petty Cash request rejected",
    message: `${stage} rejected ${record.requestNumber}. This request is closed. Submit a new request if payment is still needed.`,
    href: recordHref(record),
  });
}
export function notifyPettyCashFinanceVerified(
  record: PettyCashRecord,
  actor: BetaAccount,
) {
  createSafely({
    recipientId: record.requesterId,
    actorId: actor.id,
    type: "PETTY_CASH_FINANCE_VERIFIED",
    entityType: "PETTY_CASH",
    entityId: record.id,
    referenceNumber: record.requestNumber,
    title: "Petty Cash payment information verified",
    message: `Finance verified payment information for ${record.requestNumber}. Final paid confirmation is pending.`,
    href: recordHref(record),
  });
}
export function notifyPettyCashPaid(
  record: PettyCashRecord,
  actor: BetaAccount,
) {
  createSafely({
    recipientId: record.requesterId,
    actorId: actor.id,
    type: "PETTY_CASH_PAID",
    entityType: "PETTY_CASH",
    entityId: record.id,
    referenceNumber: record.requestNumber,
    title: "Petty Cash request paid",
    message: `${record.requestNumber} was marked paid and recorded in the Petty Cash ledger.`,
    href: recordHref(record),
  });
}
