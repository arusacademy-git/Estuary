import {
    staffCompletedStatuses,
    staffNeedsAction,
    type StaffDashboardRecord,
} from "@/data/dashboard/staff-dashboard-api";

export type StaffOverviewBucket =
    | "PENDING"
    | "REJECTED"
    | "RECONCILIATION"
    | "COMPLETED";
const rejected = new Set(["REJECTED", "PAYMENT_REJECTED"]);
const reconciliation = new Set([
    "PENDING_RECONCILIATION",
    "PROCESSED_PENDING_RECONCILIATION",
    "PENDING_FINANCE_RECONCILIATION",
]);
const inactive = new Set([
    "DRAFT",
    "CLOSED",
    "CANCELLED",
    "CANCELED",
    "INACTIVE",
]);
export function staffOverviewBucket(
    record: StaffDashboardRecord,
): StaffOverviewBucket | null {
    if (staffCompletedStatuses.has(record.status)) return "COMPLETED";
    if (rejected.has(record.status)) return "REJECTED";
    if (
        ["CASH_ADVANCE", "PETTY_CASH"].includes(record.type) &&
        reconciliation.has(record.status)
    )
        return "RECONCILIATION";
    if (staffCompletedStatuses.has(record.status) || inactive.has(record.status))
        return null;
    return "PENDING";
}
export function staffOverviewNeedsAction(record: StaffDashboardRecord) {
    return (
        !rejected.has(record.status) &&
        record.status !== "PENDING_FINANCE_RECONCILIATION" &&
        staffNeedsAction(record)
    );
}
export function staffOverviewMessage(record: StaffDashboardRecord) {
    if (rejected.has(record.status))
        return "Request rejected. Open the details to read the reason and available next steps.";
    if (record.status === "PENDING_FINANCE_RECONCILIATION")
        return "Reconciliation submitted; waiting for Finance review.";
    if (staffOverviewBucket(record) === "RECONCILIATION")
        return "Reconciliation is due. Upload receipts and record any unused balance.";
    if (record.status.startsWith("RETURNED_TO_"))
        return "Corrections requested. Open the details, update and resubmit.";
    if (record.status === "DRAFT") return "Draft saved; not submitted yet.";
    if (staffCompletedStatuses.has(record.status))
        return "Request completed. Open the details for payment records.";
    if (record.status === "APPROVED_IN_BANK")
        return "Approved in bank; waiting for the next payment step.";
    if (record.status === "PAYMENT_PROCESSED")
        return "Finance has processed the payment; bank approval is pending.";
    if (record.status.includes("DIRECTOR"))
        return "Waiting for the assigned Director.";
    if (record.status.includes("FINANCE")) return "Waiting for Finance.";
    if (staffOverviewNeedsAction(record))
        return "Your action is needed. Open the details to continue.";
    return record.statusLabel;
}
