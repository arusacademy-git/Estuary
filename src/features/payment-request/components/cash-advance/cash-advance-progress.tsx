import { cashAdvanceWorkflow } from "@/domain/payment-requests/cash-advance/policy";
import type { ReactNode } from "react";
import type { CashAdvanceRecord } from "@/domain/payment-requests/cash-advance/types";
import {
  elapsedMinutesBetween,
  formatElapsedDuration,
} from "@/features/payment-records/components/shared/payment-progress-duration";
import { PaymentProgressTimeline } from "@/features/payment-records/components/shared/payment-progress-timeline";
import type {
  PaymentProgressStage,
  PaymentProgressSummary,
} from "@/features/payment-records/components/shared/payment-progress-types";
import { betaAccounts } from "@/lib/auth/beta-accounts";

function accountName(id?: string) {
  if (!id) return undefined;
  return betaAccounts.find((account) => account.id === id)?.name ?? id;
}

function currentRequestReturnStage(record: CashAdvanceRecord) {
  if (record.returnedStage !== "REQUEST") return null;
  if (!record.directorApprovedAt) return "director-review";
  return "finance-payment";
}

function createStages(record: CashAdvanceRecord): PaymentProgressStage[] {
  const completed = record.status === "COMPLETED";
  const managerRequired = cashAdvanceWorkflow(record).managerApprovalEnabled;
  const requestReturnStage = currentRequestReturnStage(record);
  const reconciliationReturned =
    record.status === "RETURNED_TO_STAFF" &&
    record.returnedStage === "RECONCILIATION";
  const proofUploaded =
    Boolean(record.financeTransactionProof) ||
    [
      "TRANSACTION_PROOF_UPLOADED",
      "PENDING_RECONCILIATION",
      "PENDING_FINANCE_RECONCILIATION",
      "COMPLETED",
    ].includes(record.status) ||
    reconciliationReturned;
  const proofUploadedAt = record.financeProofUploadedAt ?? null;
  const reconciliationSubmittedAt =
    record.reconciliation && !record.reconciliation.isDraft
      ? record.reconciliation.submittedAt
      : null;

  const stages: PaymentProgressStage[] = [
    {
      id: "submission",
      kind: "submission",
      title: "Cash Advance submitted",
      description: "The requester signed and submitted the Cash Advance.",
      actorName: record.requesterName,
      actorRole: "Staff",
      state: "complete",
      receivedAt: record.staffSignedAt,
      completedAt: record.staffSignedAt,
    },
    {
      id: "manager-review",
      title: managerRequired
        ? "Manager approval and signature"
        : "Manager notified (for info)",
      description: managerRequired
        ? "The Manager signs and approves before Director review."
        : "Optional acknowledgement does not block processing.",
      actorName: accountName(record.managerApproverId),
      actorRole: "Manager",
      informational: !managerRequired,
      state: managerRequired
        ? record.managerApprovedAt
          ? "complete"
          : record.status === "PENDING_MANAGER_APPROVAL"
            ? "current"
            : record.status === "REJECTED" && !record.directorApprovedAt
              ? "returned"
              : "pending"
        : "complete",
      receivedAt: record.staffSignedAt,
      completedAt: managerRequired
        ? record.managerApprovedAt
        : (record.managerAcknowledgedAt ?? record.staffSignedAt),
    },
    {
      id: "director-review",
      kind: "approval",
      title: "Director review and approval",
      description:
        requestReturnStage === "director-review"
          ? "The Director rejected and closed the request."
          : record.directorApprovedAt
            ? "The Director approved and forwarded the request to Finance."
            : "The assigned Director reviews and signs the request.",
      actorName: accountName(record.directorApproverId),
      actorRole: "Director",
      state:
        requestReturnStage === "director-review"
          ? "returned"
          : record.directorApprovedAt
            ? "complete"
            : record.status === "PENDING_DIRECTOR_APPROVAL"
              ? "current"
              : "pending",
      receivedAt: record.staffSignedAt,
      completedAt:
        requestReturnStage === "director-review"
          ? record.returnedAt
          : record.directorApprovedAt,
    },
    {
      id: "finance-payment",
      kind: "payment",
      title: "Finance payment release",
      description:
        requestReturnStage === "finance-payment"
          ? "Finance rejected and closed the request."
          : record.financePaidAt
            ? "Finance released the advance to the requester."
            : "Finance records and releases payment after Director approval.",
      actorName: accountName(record.financePaidById),
      actorRole: "Finance",
      state:
        requestReturnStage === "finance-payment"
          ? "returned"
          : record.financePaidAt
            ? "complete"
            : record.status === "PENDING_FINANCE_PROCESSING"
              ? "current"
              : "pending",
      receivedAt: record.directorApprovedAt,
      completedAt:
        requestReturnStage === "finance-payment"
          ? record.returnedAt
          : record.financePaidAt,
    },
    {
      id: "bank-approval",
      kind: "approval",
      title: "Director bank approval",
      description:
        "The Director confirms bank approval or returns the payment to Finance.",
      actorName: accountName(record.directorApproverId),
      actorRole: "Director",
      state: record.bankApprovedAt
        ? "complete"
        : record.status === "PAYMENT_PROCESSED"
          ? "current"
          : "pending",
      completedAt: record.bankApprovedAt,
    },
    {
      id: "transaction-proof",
      kind: "payment",
      title: "Payment transaction proof uploaded",
      description: proofUploaded
        ? "Finance uploaded the payment transaction proof."
        : "Finance uploads transaction proof after releasing the advance.",
      actorName: accountName(record.financePaidById),
      actorRole: "Finance",
      state: proofUploaded
        ? "complete"
        : record.status === "APPROVED_IN_BANK"
          ? "current"
          : "pending",
      receivedAt: record.financePaidAt,
      completedAt: proofUploadedAt,
    },
    {
      id: "reconciliation-submission",
      kind: "reconciliation",
      title: "Requester reconciliation",
      description: reconciliationSubmittedAt
        ? "The requester submitted actual expenses and balance-return evidence."
        : `The requester must submit actual expenses and balance-return evidence within 30 calendar days of payment${record.reconciliationDueDate ? `, by ${record.reconciliationDueDate}` : ""}.`,
      actorName: record.requesterName,
      actorRole: "Staff",
      state: reconciliationSubmittedAt
        ? "complete"
        : record.status === "PENDING_RECONCILIATION"
          ? "current"
          : "pending",
      receivedAt: proofUploadedAt ?? record.financePaidAt,
      completedAt: reconciliationSubmittedAt,
    },
    {
      id: "finance-reconciliation",
      kind: "reconciliation",
      title: "Finance reconciliation review",
      description: reconciliationReturned
        ? "Finance returned the reconciliation for correction."
        : completed
          ? "Finance verified the expenses and returned-balance evidence."
          : "Finance reviews the submitted reconciliation and supporting evidence.",
      actorName: accountName(record.completedById ?? record.returnedById),
      actorRole: "Finance",
      state: reconciliationReturned
        ? "returned"
        : completed
          ? "complete"
          : record.status === "PENDING_FINANCE_RECONCILIATION"
            ? "current"
            : "pending",
      receivedAt: reconciliationSubmittedAt,
      completedAt: reconciliationReturned
        ? record.returnedAt
        : record.completedAt,
    },
    {
      id: "completed",
      kind: "completion",
      title: "Reconciled and completed",
      description: completed
        ? "The Cash Advance is reconciled, closed and locked."
        : "The record closes after Finance verifies the reconciliation.",
      actorName: accountName(record.completedById),
      actorRole: "Finance",
      state: completed ? "complete" : "pending",
      receivedAt: record.completedAt,
      completedAt: record.completedAt,
    },
  ];

  if (record.status === "RETURNED_TO_STAFF" && reconciliationReturned) {
    const returnedIndex = stages.findIndex(
      (stage) => stage.state === "returned",
    );
    const correctionIndex = returnedIndex >= 0 ? returnedIndex + 1 : 1;
    stages.splice(correctionIndex, 0, {
      id: reconciliationReturned
        ? "reconciliation-correction"
        : "request-correction",
      kind: "correction",
      title: reconciliationReturned
        ? "Correct and resubmit reconciliation"
        : "Correct and resubmit request",
      description:
        record.returnRemarks ||
        "Review the return remarks, make the required corrections and resubmit.",
      actorName: record.requesterName,
      actorRole: "Staff",
      state: "current",
      receivedAt: record.returnedAt,
    });
  }

  if (record.status === "REJECTED")
    stages.push({
      id: "rejected",
      kind: "completion",
      title: "Rejected and closed",
      description:
        record.returnRemarks ??
        "Start a new Cash Advance request if payment is still needed.",
      state: "returned",
      receivedAt: record.returnedAt,
      completedAt: record.returnedAt,
    });
  return stages;
}

function currentUpdate(record: CashAdvanceRecord) {
  if (record.status === "RETURNED_TO_STAFF")
    return record.returnedStage === "RECONCILIATION"
      ? "Reconciliation correction required"
      : "Request correction required";
  const labels: Record<CashAdvanceRecord["status"], string> = {
    PENDING_MANAGER_APPROVAL: cashAdvanceWorkflow(record).managerApprovalEnabled
      ? "Waiting for Manager approval"
      : "Waiting for Director approval",
    PENDING_DIRECTOR_APPROVAL: "Waiting for Director approval",
    PENDING_FINANCE_PROCESSING: "Waiting for Finance payment",
    PAYMENT_PROCESSED: "Waiting for Director bank approval",
    APPROVED_IN_BANK: "Finance must upload transaction proof",
    TRANSACTION_PROOF_UPLOADED: "Finance must release for reconciliation",
    PENDING_RECONCILIATION: "Reconciliation required",
    PENDING_FINANCE_RECONCILIATION: "Finance reviewing reconciliation",
    RETURNED_TO_STAFF: "Correction required",
    COMPLETED: "Cash Advance reconciled",
    REJECTED: "Rejected and closed",
  };
  return labels[record.status];
}

export function CashAdvanceProgress({
  record,
  beforeSummaries,
}: {
  record: CashAdvanceRecord;
  beforeSummaries?: ReactNode;
}) {
  const stages = createStages(record);
  const completed = record.status === "COMPLETED";
  const lifecycleEnd =
    record.completedAt ??
    (record.status === "REJECTED"
      ? (record.returnedAt ?? record.updatedAt)
      : completed
        ? record.updatedAt
        : new Date());
  const summaries: PaymentProgressSummary[] = [
    {
      label: "Current update",
      value: currentUpdate(record),
      tone:
        record.status === "COMPLETED"
          ? "success"
          : record.status === "RETURNED_TO_STAFF"
            ? "warning"
            : "active",
    },
    {
      label:
        record.status === "COMPLETED"
          ? "Total lifecycle time"
          : "Elapsed lifecycle time",
      value: formatElapsedDuration(
        elapsedMinutesBetween(record.staffSignedAt, lifecycleEnd),
      ),
      tone: record.status === "COMPLETED" ? "success" : "neutral",
    },
  ];

  if (record.paymentMadeAt && !completed) {
    summaries.push({
      label: "Reconciliation deadline",
      value: record.reconciliationDueAt
        ? `${new Date(record.reconciliationDueAt).toLocaleString("en-MY", { timeZone: "Asia/Kuala_Lumpur" })} · requester + Finance completion`
        : "30 calendar days from payment",
      tone:
        record.status === "COMPLETED"
          ? "success"
          : record.status === "RETURNED_TO_STAFF"
            ? "warning"
            : "neutral",
    });
  }

  return (
    <PaymentProgressTimeline
      beforeSummaries={beforeSummaries}
      deadlines={
        completed || record.status === "REJECTED"
          ? []
          : [
              ...(record.paymentDueAt
                ? [
                    {
                      label: "Payment made due",
                      dueAt: record.paymentDueAt,
                      achievedAt: record.paymentMadeAt ?? null,
                      startedAt: record.submittedAt ?? record.createdAt,
                      targetMinutes: 24 * 60,
                    },
                  ]
                : []),
              ...(record.reconciliationDueAt
                ? [
                    {
                      label: "Reconciliation and Finance verification due",
                      dueAt: record.reconciliationDueAt,
                      achievedAt:
                        record.status === "COMPLETED"
                          ? (record.completedAt ?? null)
                          : null,
                      startedAt: record.paymentMadeAt,
                    },
                  ]
                : []),
            ]
      }
      stages={stages}
      summaries={summaries}
      variant={completed ? "approval" : "default"}
    />
  );
}
