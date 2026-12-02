import type { PettyCashRecord } from "@/domain/payment-requests/petty-cash/types";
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
    return betaAccounts.find((account) => account.id === id)?.name ?? id;
}

function paymentDueAt(submittedAt: string) {
    const due = new Date(submittedAt);
    due.setHours(due.getHours() + 24);
    while ([0, 6].includes(due.getDay())) due.setDate(due.getDate() + 1);
    return due.toISOString();
}

export function PettyCashTracker({ record }: { record: PettyCashRecord }) {
    const submittedAt = record.createdAt;
    const directorName = personName(record.directorApproverId) ?? "Director";
    const managerName = personName(record.managerApproverId) ?? "Manager";
    const directorDone = Boolean(record.directorApprovedAt);
    const financeDone = Boolean(record.paidAt || record.paymentDate);
    const staffDone = Boolean(record.requesterReviewedAt);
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
            description: "Paid within 24 business hours of submission.",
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
            id: "staff-signs",
            title: "Staff signs for the cash",
            description: "Signs the Petty Cash form when receiving the money.",
            actorName: record.requesterName,
            actorRole: "Staff",
            state: staffDone ? "complete" : financeDone ? "current" : "pending",
            receivedAt: record.paidAt ?? record.paymentDate,
            completedAt: record.requesterReviewedAt,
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
    const waitingMinutes = businessMinutesBetween(submittedAt, new Date());
    const summaries: PaymentProgressSummary[] = [
        { label: "Waiting with", value: directorDone ? "Finance" : "Director" },
        { label: "Waiting for", value: formatBusinessDuration(waitingMinutes) },
    ];

    return (
        <PaymentProgressTimeline
            deadlines={[
                {
                    label: "Payment due",
                    dueAt: paymentDueAt(submittedAt),
                    achievedAt: record.paidAt ?? record.paymentDate ?? null,
                    startedAt: submittedAt,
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
