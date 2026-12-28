import { pettyCashWorkflow } from "@/domain/payment-requests/petty-cash/policy";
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
  const managerOn = pettyCashWorkflow(record).managerApprovalEnabled;
  const managerCount = new Set([
    record.managerApproverId,
    ...(record.managerApproverIds ?? []),
  ]).size;
  const managerDone =
    (record.managerApprovedByIds?.length ?? 0) >= managerCount;
  const directorDone = Boolean(record.directorApprovedAt);
  const financeDone =
    Boolean(record.paidAt || record.paymentDate) &&
    record.status !== "PENDING_FINANCE_PAYMENT";
  const staffDone =
    record.status !== "PENDING_RECONCILIATION" &&
    Boolean(record.reconciliation);
  const completed = ["PAID", "RECONCILED"].includes(record.status);
  const returned = ["REJECTED", "RETURNED_TO_STAFF"].includes(record.status);
  const stages: PaymentProgressStage[] = [
    {
      id: "submission",
      title: "Petty Cash submitted",
      description: `Submitted the expenses with ${record.lines.length} ${record.lines.length === 1 ? "receipt" : "receipts"}.`,
      actorName: record.requesterName,
      actorRole: record.requesterRole,
      state: "complete",
      receivedAt: submittedAt,
      completedAt: submittedAt,
    },
    {
      id: "manager-notified",
      title: managerOn
        ? "All project Managers approve"
        : "Managers notified (for info)",
      description: managerOn
        ? `${record.managerApprovedByIds?.length ?? 0} of ${managerCount} Managers approved. All approvals are required before Director review.`
        : "Managers are informed after Director approval; no approval is required.",
      actorName: managerName,
      actorRole: "Manager",
      informational: !managerOn,
      state: managerOn
        ? managerDone
          ? "complete"
          : record.status === "PENDING_MANAGER_APPROVAL"
            ? "current"
            : "pending"
        : directorDone
          ? "complete"
          : "pending",
      receivedAt: submittedAt,
      completedAt: record.managerApprovedAt,
    },
    {
      id: "director-approval",
      title: "Director approval",
      description: returned
        ? "Rejected and closed. The requester must submit a new form."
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
      title: "Finance verifies and processes payment",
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
      description: "The assigned Director records bank approval through Slack.",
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
      actorRole: record.requesterRole,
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
  if (!managerOn) {
    const managerStage = stages.splice(1, 1)[0];
    stages.splice(2, 0, managerStage);
  }
  const waitingMinutes = elapsedMinutesBetween(
    submittedAt,
    record.paymentProofUploadedAt ?? new Date(),
  );
  const summaries: PaymentProgressSummary[] = [
    {
      label: "Waiting with",
      value: returned
        ? "Closed"
        : record.status === "PENDING_MANAGER_APPROVAL"
          ? "Project Managers"
          : record.status === "PENDING_RECONCILIATION"
            ? record.requesterName
            : directorDone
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
