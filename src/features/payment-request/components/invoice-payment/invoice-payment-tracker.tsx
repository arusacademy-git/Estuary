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
  const managerDone = Boolean(record.directorReviewedAt);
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
      id: "manager-notified",
      title: "Manager notified (for info)",
      description: "No Manager approval or rejection is required.",
      actorName: managerName,
      actorRole: "Manager",
      informational: true,
      state: "complete",
      receivedAt: submittedAt,
      completedAt: submittedAt,
    },
    {
      id: "director-approval",
      title: "Director approval",
      description: managerDone
        ? "Approved and sent to Finance."
        : "The assigned Director reviews the request.",
      actorName: directorName,
      actorRole: "Director",
      state:
        record.directorReturnedAt && returned
          ? "returned"
          : managerDone
            ? "complete"
            : record.status === "PENDING_DIRECTOR_REVIEW"
              ? "current"
              : "pending",
      receivedAt: submittedAt,
      completedAt: record.directorReviewedAt ?? record.directorReturnedAt,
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
      receivedAt: record.directorReviewedAt,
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
            : "Director",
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
