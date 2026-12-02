import type { InvoicePaymentRequestRecord } from "@/domain/payment-requests/invoice-payment/types";
import { betaAccounts } from "@/lib/auth/beta-accounts";
import { PaymentProgressTimeline } from "@/features/payment-records/components/shared/payment-progress-timeline";
import {
  businessMinutesBetween,
  formatBusinessDuration,
} from "@/features/payment-records/components/shared/payment-progress-duration";
import type {
  PaymentProgressStage,
  PaymentProgressSummary,
} from "@/features/payment-records/components/shared/payment-progress-types";

function personName(id?: string) {
  return betaAccounts.find((account) => account.id === id)?.name ?? id ?? "—";
}

function paymentDueAt(submittedAt: string) {
  const due = new Date(submittedAt);
  due.setHours(due.getHours() + 24);
  while ([0, 6].includes(due.getDay())) due.setDate(due.getDate() + 1);
  return due.toISOString();
}

export function InvoicePaymentTracker({
  record,
}: {
  record: InvoicePaymentRequestRecord;
}) {
  const submittedAt = record.createdAt;
  const managerName = personName(record.managerApproverId);
  const directorName = personName(record.directorApproverId);
  const managerDone = Boolean(record.managerReviewedAt);
  const financeDone = Boolean(record.financePaymentDate);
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
      state: record.directorReviewedAt
        ? "complete"
        : managerDone
          ? "current"
          : "pending",
      receivedAt: record.managerReviewedAt,
      completedAt: record.directorReviewedAt,
    },
    {
      id: "finance-payment",
      title: "Finance pays the vendor",
      description: "Paid within 24 business hours of submission.",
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
      id: "completed",
      title: "Invoice Payment completed",
      description: "Receipt uploaded, archived and locked.",
      state: completed ? "complete" : "pending",
      receivedAt: record.financePaymentDate,
      completedAt: completed ? record.updatedAt : null,
    },
  ];
  const waitingMinutes = businessMinutesBetween(submittedAt, new Date());
  const summaries: PaymentProgressSummary[] = [
    {
      label: "Waiting with",
      value: managerDone ? "Finance" : "Manager",
    },
    { label: "Waiting for", value: formatBusinessDuration(waitingMinutes) },
  ];

  return (
    <PaymentProgressTimeline
      deadlines={[
        {
          label: "Payment due",
          dueAt: paymentDueAt(submittedAt),
          achievedAt: record.financePaymentDate ?? null,
          startedAt: submittedAt,
          startedBy: record.staffName.split(" ")[0],
          targetBusinessMinutes: 24 * 60,
        },
      ]}
      stages={stages}
      summaries={summaries}
      title="Approval progress"
      variant="approval"
    />
  );
}
