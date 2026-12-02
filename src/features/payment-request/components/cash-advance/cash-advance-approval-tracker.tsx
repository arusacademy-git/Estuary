import type { CashAdvanceRecord } from "@/domain/payment-requests/cash-advance/types";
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

function name(id?: string) {
  return betaAccounts.find((account) => account.id === id)?.name ?? id ?? "—";
}

function paymentDueAt(value: string) {
  const due = new Date(value);
  due.setHours(due.getHours() + 24);
  while ([0, 6].includes(due.getDay())) due.setDate(due.getDate() + 1);
  return due.toISOString();
}

export function CashAdvanceApprovalTracker({
  record,
}: {
  record: CashAdvanceRecord;
}) {
  const managerName = name(record.managerApproverId);
  const directorName = name(record.directorApproverId);
  const managerDone = Boolean(record.managerApprovedAt);
  const directorDone = Boolean(record.directorApprovedAt);
  const financeDone = Boolean(record.financePaidAt);
  const reconciliationDone = Boolean(
    record.reconciliation && !record.reconciliation.isDraft,
  );
  const completed = record.status === "COMPLETED";
  const returned = record.status === "RETURNED_TO_STAFF";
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
      title: "Manager review and signature",
      description: managerDone
        ? "Signed and forwarded to the Director."
        : "Waiting for review and signature.",
      actorName: managerName,
      actorRole: "Manager",
      state:
        returned && !managerDone
          ? "returned"
          : managerDone
            ? "complete"
            : record.status === "PENDING_MANAGER_APPROVAL"
              ? "current"
              : "pending",
      receivedAt: record.staffSignedAt,
      completedAt: record.managerApprovedAt,
    },
    {
      id: "director",
      title: "Director approval and signature",
      description: directorDone
        ? "Signed and sent to Finance."
        : "Signs after the Manager.",
      actorName: directorName,
      actorRole: "Director",
      state:
        returned && managerDone
          ? "returned"
          : directorDone
            ? "complete"
            : record.status === "PENDING_DIRECTOR_APPROVAL"
              ? "current"
              : "pending",
      receivedAt: record.managerApprovedAt,
      completedAt: record.directorApprovedAt,
    },
    {
      id: "finance",
      title: "Finance pays the advance",
      description: "Paid within 24 business hours of final approval.",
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
      id: "reconciliation",
      title: "Reconcile with receipts",
      description: "Upload receipts within 30 days of payment.",
      actorName: record.requesterName,
      actorRole: "Staff",
      state: reconciliationDone
        ? "complete"
        : financeDone
          ? "current"
          : "pending",
      receivedAt: record.financePaidAt,
      completedAt: record.reconciliation?.submittedAt,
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
  const currentRole = managerDone
    ? directorDone
      ? "Finance"
      : "Director"
    : "Manager";
  const waitingSince = record.managerApprovedAt ?? record.staffSignedAt;
  const summaries: PaymentProgressSummary[] = [
    { label: "Waiting with", value: currentRole },
    {
      label: "Waiting for",
      value: formatBusinessDuration(
        businessMinutesBetween(waitingSince, new Date()),
      ),
    },
  ];

  return (
    <PaymentProgressTimeline
      deadlines={[
        {
          label: "Payment due",
          dueAt: paymentDueAt(record.directorApprovedAt ?? record.createdAt),
          achievedAt: record.financePaidAt ?? null,
          startedAt: record.directorApprovedAt ?? record.createdAt,
          startedBy: record.requesterName.split(" ")[0],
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
