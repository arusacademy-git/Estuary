import { cashAdvanceWorkflow } from "@/domain/payment-requests/cash-advance/policy";
import type { CashAdvanceRecord } from "@/domain/payment-requests/cash-advance/types";
import { paymentVoucherProofDueAt } from "@/domain/payment-vouchers/payment-timing";
import { betaAccounts } from "@/lib/auth/beta-accounts";
import { PaymentProgressTimeline } from "@/features/payment-records/components/shared/payment-progress-timeline";
import {
  elapsedMinutesBetween,
  formatElapsedDuration,
} from "@/features/payment-records/components/shared/payment-progress-duration";
import type {
  PaymentProgressStage,
  PaymentProgressSummary,
} from "@/features/payment-records/components/shared/payment-progress-types";

function name(id?: string) {
  return betaAccounts.find((account) => account.id === id)?.name ?? id ?? "—";
}

function paymentDueAt(value: string) {
  return paymentVoucherProofDueAt(value);
}

export function CashAdvanceApprovalTracker({
  record,
}: {
  record: CashAdvanceRecord;
}) {
  const managerRequired = cashAdvanceWorkflow(record).managerApprovalEnabled;
  const rejected = record.status === "REJECTED";
  const managerName = name(record.managerApproverId);
  const directorName = name(record.directorApproverId);
  const directorDone = Boolean(record.directorApprovedAt);
  const financeDone =
    Boolean(record.financePaidAt) &&
    record.status !== "PENDING_FINANCE_PROCESSING";
  const reconciliationDone = Boolean(
    record.reconciliation && !record.reconciliation.isDraft,
  );
  const completed = record.status === "COMPLETED";
  const returned = record.status === "RETURNED_TO_STAFF" || rejected;
  const stages: PaymentProgressStage[] = [
    {
      id: "submission",
      title: "Cash Advance submitted",
      description: "Submitted and signed the Cash Advance form.",
      actorName: record.requesterName,
      actorRole: "Staff",
      state: "complete",
      receivedAt: record.staffSignedAt,
      completedAt: record.staffSignedAt,
    },
    {
      id: "manager",
      title: managerRequired
        ? "Manager approval and signature"
        : "Manager notified (for info)",
      description: managerRequired
        ? "The assigned Manager approves and signs before Director review."
        : "Optional acknowledgement does not block Director review, payment or reconciliation.",
      actorName: managerName,
      actorRole: "Manager",
      informational: !managerRequired,
      state: managerRequired
        ? record.managerApprovedAt
          ? "complete"
          : record.status === "PENDING_MANAGER_APPROVAL"
            ? "current"
            : rejected
              ? "returned"
              : "pending"
        : "complete",
      receivedAt: record.staffSignedAt,
      completedAt: managerRequired
        ? record.managerApprovedAt
        : (record.managerAcknowledgedAt ?? record.staffSignedAt),
    },
    {
      id: "director",
      title: "Director approval and signature",
      description: directorDone
        ? "Signed and sent to Finance."
        : "Reviews and signs the submitted request.",
      actorName: directorName,
      actorRole: "Director",
      state:
        returned && !directorDone
          ? "returned"
          : directorDone
            ? "complete"
            : record.status === "PENDING_DIRECTOR_APPROVAL"
              ? "current"
              : "pending",
      receivedAt: record.staffSignedAt,
      completedAt: record.directorApprovedAt,
    },
    {
      id: "finance",
      title: "Finance pays the advance",
      description:
        "Payment must be made within 24 elapsed hours of submission, including Director bank approval.",
      actorRole: "Finance team",
      state: financeDone
        ? "complete"
        : directorDone || record.status === "PENDING_FINANCE_PROCESSING"
          ? "current"
          : "pending",
      receivedAt: record.directorApprovedAt,
      completedAt: record.financePaidAt,
    },
    {
      id: "bank-approval",
      title: "Director bank approval",
      description:
        "The Director confirms approval in the bank or returns payment to Finance.",
      actorName: directorName,
      actorRole: "Director",
      state: record.bankApprovedAt
        ? "complete"
        : record.status === "PAYMENT_PROCESSED"
          ? "current"
          : "pending",
      completedAt: record.bankApprovedAt,
    },
    {
      id: "proof",
      title: "Finance proof upload / release",
      description:
        "Finance uploads proof after bank approval and releases the advance for reconciliation.",
      actorRole: "Finance team",
      state: [
        "PENDING_RECONCILIATION",
        "PENDING_FINANCE_RECONCILIATION",
        "COMPLETED",
      ].includes(record.status)
        ? "complete"
        : ["APPROVED_IN_BANK", "TRANSACTION_PROOF_UPLOADED"].includes(
              record.status,
            )
          ? "current"
          : "pending",
      completedAt: record.financeProofUploadedAt,
    },
    {
      id: "reconciliation",
      title: "Reconcile with receipts",
      description: record.reconciliationDueDate
        ? `Submit receipts early enough for Finance to verify and complete within 30 calendar days of payment. Due ${record.reconciliationDueDate}.`
        : "Requester reconciliation and Finance verification must both finish within 30 calendar days of payment.",
      actorName: record.requesterName,
      actorRole: "Staff",
      state: reconciliationDone
        ? "complete"
        : record.status === "PENDING_RECONCILIATION" ||
            (returned && record.returnedStage === "RECONCILIATION")
          ? "current"
          : "pending",
      receivedAt: record.financePaidAt,
      completedAt: record.reconciliation?.submittedAt,
    },
    {
      id: "finance-reconciliation",
      title: "Finance reviews reconciliation",
      description:
        "Finance checks receipts and any returned balance, then completes or returns the reconciliation.",
      actorRole: "Finance team",
      state: completed
        ? "complete"
        : record.status === "PENDING_FINANCE_RECONCILIATION"
          ? "current"
          : "pending",
      receivedAt: record.reconciliation?.submittedAt,
    },
    {
      id: "completed",
      title: "Cash Advance completed",
      description: "Reconciled, archived and locked.",
      state: completed ? "complete" : "pending",
      receivedAt: record.reconciliation?.submittedAt,
      completedAt: record.completedAt,
    },
  ];
  const currentRole = rejected
    ? "Closed — rejected"
    : record.status === "PENDING_MANAGER_APPROVAL" && managerRequired
      ? "Manager"
      : directorDone
        ? "Finance"
        : "Director";
  const waitingSince = record.directorApprovedAt ?? record.staffSignedAt;
  const summaries: PaymentProgressSummary[] = [
    {
      label: "Waiting with",
      value:
        record.status === "PAYMENT_PROCESSED"
          ? "Director (bank approval)"
          : record.status === "PENDING_RECONCILIATION"
            ? "Requester"
            : currentRole,
    },
    {
      label: "Waiting for",
      value: formatElapsedDuration(
        elapsedMinutesBetween(waitingSince, new Date()),
      ),
    },
  ];

  return (
    <PaymentProgressTimeline
      deadlines={
        record.status === "REJECTED"
          ? []
          : [
              {
                label: "Payment due",
                dueAt:
                  record.paymentDueAt ??
                  paymentDueAt(record.submittedAt ?? record.createdAt),
                achievedAt: record.paymentMadeAt ?? null,
                startedAt: record.submittedAt ?? record.createdAt,
                startedBy: record.requesterName.split(" ")[0],
                targetMinutes: 24 * 60,
              },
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
      title="Approval progress"
      variant="approval"
    />
  );
}
