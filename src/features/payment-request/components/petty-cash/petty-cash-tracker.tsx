import type { PettyCashRecord } from "@/domain/payment-requests/petty-cash/types";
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

function personName(id?: string) {
  return betaAccounts.find((account) => account.id === id)?.name ?? id;
}

function paymentDueAt(submittedAt: string) {
  return paymentVoucherProofDueAt(submittedAt);
}

export function PettyCashTracker({ record }: { record: PettyCashRecord }) {
  const submittedAt = record.submittedAt ?? record.createdAt;
  const directorName = personName(record.directorApproverId) ?? "Director";
  const managerName = personName(record.managerApproverId) ?? "Manager";
  const directorDone = Boolean(record.directorApprovedAt);
  const financeDone =
    Boolean(record.paidAt || record.paymentDate) &&
    record.status !== "PENDING_FINANCE_PAYMENT";
  const staffDone = Boolean(record.reconciliation);
  const completed = ["PAID", "RECONCILED"].includes(record.status);
  const returned = record.status === "RETURNED_TO_STAFF";
  const stages: PaymentProgressStage[] = [
    {
      id: "submission",
      title: "Petty Cash submitted",
      description: `Submitted the expenses with ${record.lines.length} ${record.lines.length === 1 ? "receipt" : "receipts"}.`,
      actorName: record.requesterName,
      actorRole: "Staff",
      state: "complete",
      receivedAt: submittedAt,
      completedAt: submittedAt,
    },
    {
      id: "manager-notified",
      title: "Manager notified (for info)",
      description: "Notified of the request. No action is needed.",
      actorName: managerName,
      actorRole: "Manager",
      informational: true,
      state: record.managerApprovedAt ? "complete" : "pending",
      receivedAt: submittedAt,
      completedAt: record.managerApprovedAt,
    },
    {
      id: "director-approval",
      title: "Director approval",
      description: returned
        ? "Returned to the requester with correction remarks."
        : directorDone
          ? "Approved and sent directly to Finance."
          : "Waiting for you to review and approve.",
      actorName: directorName,
      actorRole: "Director",
      state: returned
        ? "returned"
        : directorDone
          ? "complete"
          : record.status === "PENDING_DIRECTOR_APPROVAL"
            ? "current"
            : "pending",
      receivedAt: submittedAt,
      completedAt: record.directorApprovedAt ?? record.returnedAt,
    },
    {
      id: "finance-payment",
      title: "Finance pays from petty cash",
      description:
        "Process payment and upload transaction proof within 24 elapsed hours of submission.",
      actorRole: "Finance team",
      state: financeDone
        ? "complete"
        : directorDone || record.status === "PENDING_FINANCE_PAYMENT"
          ? "current"
          : "pending",
      receivedAt: record.directorApprovedAt,
      completedAt: record.paidAt ?? record.paymentDate,
    },
    {
      id: "bank-approval",
      title: "Director bank approval",
      description:
        "The Director confirms bank approval or returns payment to Finance.",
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
        "Finance uploads proof after bank approval and releases cash for reconciliation.",
      actorRole: "Finance team",
      state: record.paidAt
        ? "complete"
        : ["APPROVED_IN_BANK", "TRANSACTION_PROOF_UPLOADED"].includes(
              record.status,
            )
          ? "current"
          : "pending",
      completedAt: record.paymentProofUploadedAt,
    },
    {
      id: "staff-reconciliation",
      title: "Requester reconciliation",
      description: record.reconciliationDueAt
        ? `Submit receipts and balance details within 24 elapsed hours. Due ${new Date(record.reconciliationDueAt).toLocaleString("en-MY", { timeZone: "Asia/Kuala_Lumpur" })}.`
        : "Submit receipts and balance details within 24 elapsed hours of receiving cash.",
      actorName: record.requesterName,
      actorRole: "Staff",
      state: staffDone
        ? "complete"
        : record.status === "PENDING_RECONCILIATION" ||
            (returned && Boolean(record.paidAt))
          ? "current"
          : "pending",
      receivedAt: record.paidAt ?? record.paymentDate,
      completedAt: record.reconciliation?.submittedAt,
    },
    {
      id: "finance-reconciliation",
      title: "Finance reviews reconciliation",
      description:
        "Finance verifies receipts and returned funds, then completes or returns the reconciliation.",
      actorRole: "Finance team",
      state: completed
        ? "complete"
        : record.status === "PENDING_FINANCE_RECONCILIATION"
          ? "current"
          : "pending",
    },
    {
      id: "completed",
      title: "Petty Cash completed",
      description: "Archived and locked.",
      state: completed ? "complete" : "pending",
      receivedAt: record.requesterReviewedAt,
      completedAt: completed ? record.updatedAt : null,
    },
  ];
  const waitingMinutes = elapsedMinutesBetween(
    submittedAt,
    record.paymentProofUploadedAt ?? new Date(),
  );
  const summaries: PaymentProgressSummary[] = [
    { label: "Waiting with", value: directorDone ? "Finance" : "Director" },
    {
      label: record.paymentProofUploadedAt
        ? "Submission to proof"
        : "Elapsed since submission",
      value: formatElapsedDuration(waitingMinutes),
    },
  ];

  return (
    <PaymentProgressTimeline
      deadlines={[
        {
          label: "Transaction proof due",
          dueAt: record.paymentProofDueAt ?? paymentDueAt(submittedAt),
          achievedAt: record.paymentProofUploadedAt ?? null,
          startedAt: submittedAt,
          startedBy: record.requesterName.split(" ")[0],
          targetMinutes: 24 * 60,
        },
        ...(record.reconciliationDueAt
          ? [
              {
                label: "Requester reconciliation due",
                dueAt: record.reconciliationDueAt,
                achievedAt: record.reconciliation?.submittedAt ?? null,
                startedAt: record.paidAt,
                targetMinutes: 24 * 60,
              },
            ]
          : []),
      ]}
      stages={stages}
      summaries={summaries}
      title="Approval progress"
      variant="approval"
    />
  );
}
