import type { InvoicePaymentRequestRecord } from "@/domain/payment-requests/invoice-payment/types";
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
  return betaAccounts.find((account) => account.id === id)?.name ?? id ?? "—";
}

function paymentDueAt(submittedAt: string) {
  return paymentVoucherProofDueAt(submittedAt);
}

export function InvoicePaymentTracker({
  record,
}: {
  record: InvoicePaymentRequestRecord;
}) {
  const submittedAt = record.submittedAt ?? record.createdAt;
  const managerName = personName(record.managerApproverId);
  const directorName = personName(record.directorApproverId);
  const managerDone = Boolean(record.managerReviewedAt);
  const financeDone =
    Boolean(record.financePaymentDate) &&
    record.status !== "PENDING_FINANCE_REVIEW";
  const completed = record.status === "COMPLETED";
  const returned = record.status === "RETURNED_TO_STAFF";
  const stages: PaymentProgressStage[] = [
    {
      id: "submission",
      title: "Invoice Payment submitted",
      description: "Submitted the vendor invoice.",
      actorName: record.staffName,
      actorRole: "Staff",
      state: "complete",
      receivedAt: submittedAt,
      completedAt: submittedAt,
    },
    {
      id: "manager-approval",
      title: "Manager approval",
      description: returned
        ? "Returned to the requester with correction remarks."
        : managerDone
          ? "Approved and sent directly to Finance."
          : "Waiting for the Manager to review and approve.",
      actorName: managerName,
      actorRole: "Manager",
      state: returned
        ? "returned"
        : managerDone
          ? "complete"
          : record.status === "PENDING_MANAGER_REVIEW"
            ? "current"
            : "pending",
      receivedAt: submittedAt,
      completedAt: record.managerReviewedAt ?? record.managerReturnedAt,
    },
    {
      id: "director-notified",
      title: "Director notified (for info)",
      description: managerDone
        ? "Notified automatically when the Manager approved."
        : "Will be notified when the Manager approves.",
      actorName: directorName,
      actorRole: "Director",
      informational: true,
      state: managerDone ? "complete" : "pending",
      receivedAt: record.managerReviewedAt,
      completedAt: record.managerReviewedAt,
    },
    {
      id: "finance-payment",
      title: "Finance processes payment",
      description:
        "Process payment and upload transaction proof within 24 elapsed hours of submission.",
      actorRole: "Finance team",
      state: financeDone
        ? "complete"
        : managerDone || record.status === "PENDING_FINANCE_REVIEW"
          ? "current"
          : "pending",
      receivedAt: record.managerReviewedAt,
      completedAt: record.financePaymentDate,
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
      title: "Finance proof upload / close",
      description:
        "Finance uploads the receipt after bank approval and closes the request.",
      actorRole: "Finance",
      state: record.financeTransactionProof
        ? "complete"
        : record.status === "APPROVED_IN_BANK"
          ? "current"
          : "pending",
      receivedAt: record.bankApprovedAt,
      completedAt: record.paymentProofUploadedAt,
    },
    {
      id: "completed",
      title: "Invoice Payment completed",
      description: "Receipt uploaded, archived and locked.",
      state: completed ? "complete" : "pending",
      receivedAt: record.financePaymentDate,
      completedAt: completed ? record.updatedAt : null,
    },
  ];
  const waitingMinutes = elapsedMinutesBetween(
    submittedAt,
    record.paymentProofUploadedAt ?? new Date(),
  );
  const summaries: PaymentProgressSummary[] = [
    {
      label: "Waiting with",
      value:
        record.status === "PAYMENT_PROCESSED"
          ? "Director (bank approval)"
          : managerDone
            ? "Finance"
            : "Manager",
    },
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
          startedBy: record.staffName.split(" ")[0],
          targetMinutes: 24 * 60,
        },
      ]}
      stages={stages}
      summaries={summaries}
      title="Approval progress"
      variant="approval"
    />
  );
}
