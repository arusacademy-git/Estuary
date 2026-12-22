import {
  invoiceIsRejected,
  invoiceWorkflow,
} from "@/domain/payment-requests/invoice-payment/workflow";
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
  const workflow = invoiceWorkflow(record);
  const submittedAt = record.submittedAt ?? record.createdAt;
  const managerName = personName(record.managerApproverId);
  const directorName = personName(record.directorApproverId);
  const managerDone = Boolean(record.directorReviewedAt);
  const financeDone =
    Boolean(record.financePaymentDate) &&
    record.status !== "PENDING_FINANCE_REVIEW";
  const completed = record.status === "COMPLETED";
  const returned = invoiceIsRejected(record.status);
  const closedAt = record.rejectedAt ?? record.closedAt ?? record.updatedAt;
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
      id: "manager-notified",
      title: "Manager notified (for info)",
      description: "No Manager approval or rejection is required.",
      actorName: managerName,
      actorRole: "Manager",
      informational: true,
      state: managerDone ? "complete" : "pending",
      receivedAt: record.directorReviewedAt,
      completedAt: record.directorReviewedAt,
    },
    {
      id: "finance-payment",
      title: "Finance processes payment",
      description:
        "Finance verifies the details and processes payment before Director bank approval.",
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
  if (workflow.managerApprovalEnabled) {
    stages.splice(1, 0, {
      id: "manager-approval",
      title: "Manager approval",
      description: record.managerReviewedAt
        ? "Approved and sent to the Director."
        : "The assigned Manager must approve or reject this Invoice.",
      actorName: managerName,
      actorRole: "Manager",
      state: record.managerReviewedAt
        ? "complete"
        : record.status === "PENDING_MANAGER_REVIEW"
          ? "current"
          : "pending",
      receivedAt: submittedAt,
      completedAt: record.managerReviewedAt,
    });
    const info = stages.findIndex((stage) => stage.id === "manager-notified");
    if (info >= 0) stages.splice(info, 1);
    const director = stages.find((stage) => stage.id === "director-approval");
    if (director) director.receivedAt = record.managerReviewedAt;
  }
  if (returned) {
    const reached = stages.filter((stage) => stage.state === "complete");
    stages.splice(0, stages.length, ...reached);
    stages.push({
      id: "rejected",
      title: "Rejected — closed",
      description:
        record.rejectionReason ??
        record.financeReturnRemarks ??
        record.directorReturnRemarks ??
        record.managerReturnRemarks ??
        "A new request is required if payment is still needed.",
      actorName: personName(record.rejectedById),
      state: "complete",
      receivedAt: closedAt,
      completedAt: closedAt,
    });
  }
  const waitingMinutes = elapsedMinutesBetween(
    submittedAt,
    returned ? closedAt : (record.paymentProofUploadedAt ?? new Date()),
  );
  const summaries: PaymentProgressSummary[] = [
    {
      label: returned || completed ? "Current status" : "Waiting with",
      value: returned
        ? "Closed — rejected"
        : completed
          ? "Completed"
          : record.status === "PENDING_MANAGER_REVIEW" &&
              workflow.managerApprovalEnabled
            ? "Manager"
            : record.status === "PAYMENT_PROCESSED"
              ? "Director (bank approval)"
              : managerDone
                ? "Finance"
                : "Director",
    },
    {
      label: returned
        ? "Submission to closure"
        : record.paymentProofUploadedAt
          ? "Submission to proof"
          : "Elapsed since submission",
      value: formatElapsedDuration(waitingMinutes),
    },
  ];

  return (
    <PaymentProgressTimeline
      deadlines={
        returned
          ? []
          : [
              {
                label: "Transaction proof due",
                dueAt: record.paymentProofDueAt ?? paymentDueAt(submittedAt),
                achievedAt: record.paymentProofUploadedAt ?? null,
                startedAt: submittedAt,
                startedBy: record.staffName.split(" ")[0],
                targetMinutes: 24 * 60,
              },
            ]
      }
      stages={stages}
      summaries={summaries}
      title="Approval progress"
      variant="approval"
    />
  );
}
