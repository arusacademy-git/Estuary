import { cashAdvanceWorkflow } from "@/domain/payment-requests/cash-advance/policy";
import { createLocalNotification } from "@/data/notifications/local-notification-store";
import type { CreateNotificationInput } from "@/domain/notifications/types";
import type { CashAdvanceRecord } from "@/domain/payment-requests/cash-advance/types";
import { betaAccounts, type BetaAccount } from "@/lib/auth/beta-accounts";

function createSafely(input: CreateNotificationInput) {
  try {
    createLocalNotification(input);
  } catch (error) {
    console.error(
      "The Cash Advance changed, but its notification could not be created.",
      error,
    );
  }
}
const staffHref = (record: CashAdvanceRecord) =>
  `/beta/payment-records/cash-advances/${encodeURIComponent(record.requestNumber)}`;

export function notifyCashAdvanceSubmitted(
  record: CashAdvanceRecord,
  actor: BetaAccount,
) {
  createSafely({
    recipientId: cashAdvanceWorkflow(record).managerApprovalEnabled
      ? record.managerApproverId
      : record.directorApproverId,
    actorId: actor.id,
    type: "CASH_ADVANCE_SUBMITTED",
    entityType: "CASH_ADVANCE",
    entityId: record.id,
    referenceNumber: record.requestNumber,
    title: cashAdvanceWorkflow(record).managerApprovalEnabled
      ? "Cash Advance requires Manager approval"
      : "Cash Advance requires Director approval",
    message: `${actor.name} submitted ${record.requestNumber}. ${cashAdvanceWorkflow(record).managerApprovalEnabled ? "Manager" : "Director"} approval and signature are required.`,
    href: staffHref(record),
  });
  if (
    !cashAdvanceWorkflow(record).managerApprovalEnabled &&
    record.managerApproverId &&
    record.managerApproverId !== record.requesterId
  )
    createSafely({
      recipientId: record.managerApproverId,
      actorId: actor.id,
      type: "CASH_ADVANCE_SUBMITTED",
      entityType: "CASH_ADVANCE",
      entityId: record.id,
      referenceNumber: record.requestNumber,
      title: "Cash Advance submitted — for information",
      message: `${record.requestNumber} was sent directly to the Director. You may sign an optional acknowledgement in the details. The process continues without it; no Manager approval or rejection is required.`,
      href: staffHref(record),
    });
}
export function notifyCashAdvanceManagerApproved(
  record: CashAdvanceRecord,
  actor: BetaAccount,
) {
  createSafely({
    recipientId: record.directorApproverId,
    actorId: actor.id,
    type: "CASH_ADVANCE_MANAGER_APPROVED",
    entityType: "CASH_ADVANCE",
    entityId: record.id,
    referenceNumber: record.requestNumber,
    title: "Cash Advance requires Director approval",
    message: `The Manager approved and signed ${record.requestNumber}.`,
    href: staffHref(record),
  });
}
export function notifyCashAdvanceDirectorApproved(
  record: CashAdvanceRecord,
  actor: BetaAccount,
) {
  betaAccounts
    .filter((item) => item.role === "finance" && item.id !== record.requesterId)
    .forEach((finance) =>
      createSafely({
        recipientId: finance.id,
        actorId: actor.id,
        type: "CASH_ADVANCE_DIRECTOR_APPROVED",
        entityType: "CASH_ADVANCE",
        entityId: record.id,
        referenceNumber: record.requestNumber,
        title: "Cash Advance requires payment",
        message: `${actor.name} approved ${record.requestNumber}. Finance payment is required.`,
        href: `/beta/finance/payment-requests/cash-advance/${encodeURIComponent(record.requestNumber)}`,
      }),
    );
}
export function notifyCashAdvanceReturned(
  record: CashAdvanceRecord,
  actor: BetaAccount,
  stage: "Manager" | "Director" | "Finance" | "Finance reconciliation",
) {
  createSafely({
    recipientId: record.requesterId,
    actorId: actor.id,
    type: "CASH_ADVANCE_RETURNED",
    entityType: "CASH_ADVANCE",
    entityId: record.id,
    referenceNumber: record.requestNumber,
    title:
      stage === "Finance reconciliation"
        ? "Cash Advance reconciliation needs correction"
        : "Cash Advance rejected and closed",
    message:
      stage === "Finance reconciliation"
        ? `${stage} returned ${record.requestNumber}. Correct the reconciliation; the original deadline remains.`
        : `${stage} rejected ${record.requestNumber}. Start a new form if payment is still needed.`,
    href: staffHref(record),
  });
}
export function notifyCashAdvancePaid(
  record: CashAdvanceRecord,
  actor: BetaAccount,
) {
  createSafely({
    recipientId: record.requesterId,
    actorId: actor.id,
    type: "CASH_ADVANCE_PAID",
    entityType: "CASH_ADVANCE",
    entityId: record.id,
    referenceNumber: record.requestNumber,
    title: "Cash Advance paid — reconciliation required",
    message: `Finance recorded payment for ${record.requestNumber}. Submit the Cash Advance reconciliation after spending.`,
    href: staffHref(record),
  });
}
export function notifyCashAdvanceReconciliationSubmitted(
  record: CashAdvanceRecord,
  actor: BetaAccount,
) {
  betaAccounts
    .filter((item) => item.role === "finance" && item.id !== record.requesterId)
    .forEach((finance) =>
      createSafely({
        recipientId: finance.id,
        actorId: actor.id,
        type: "CASH_ADVANCE_RECONCILIATION_SUBMITTED",
        entityType: "CASH_ADVANCE",
        entityId: record.id,
        referenceNumber: record.requestNumber,
        title: "Cash Advance reconciliation requires review",
        message: `${actor.name} submitted the reconciliation for ${record.requestNumber}.`,
        href: `/beta/finance/payment-requests/cash-advance/${encodeURIComponent(record.requestNumber)}`,
      }),
    );
}
export function notifyCashAdvanceCompleted(
  record: CashAdvanceRecord,
  actor: BetaAccount,
) {
  createSafely({
    recipientId: record.requesterId,
    actorId: actor.id,
    type: "CASH_ADVANCE_COMPLETED",
    entityType: "CASH_ADVANCE",
    entityId: record.id,
    referenceNumber: record.requestNumber,
    title: "Cash Advance completed",
    message: `${record.requestNumber} reconciliation was verified and the Cash Advance is complete.`,
    href: staffHref(record),
  });
}
