import { fetchDashboardSummary } from "@/data/dashboard/api";
import {
  managerCompletedStatuses,
  managerRequesterAction,
  managerReturnedStatuses,
  managerTypeCodes,
  managerTypeLabels,
  type ManagerDashboardRecord,
  type ManagerDashboardType,
  type ManagerProjectOption,
} from "@/data/dashboard/manager-dashboard-api";
import { getPaymentVoucherStatusLabel } from "@/domain/payment-vouchers/status";
import type { PaymentVoucherRecord } from "@/domain/payment-vouchers/types";
import type { BetaAccount } from "@/lib/auth/beta-accounts";
import { DIVISION_SELECT_OPTIONS } from "@/shared/constants/payment-options";

export type DirectorDashboardRecord = ManagerDashboardRecord;
export type DirectorDashboardType = ManagerDashboardType;
export type DirectorProjectOption = ManagerProjectOption;
export const directorCompletedStatuses = managerCompletedStatuses;
export const directorRequesterAction = managerRequesterAction;
export const directorReturnedStatuses = managerReturnedStatuses;
export const directorTypeCodes = managerTypeCodes;
export const directorTypeLabels = managerTypeLabels;

const titleCase = (value: string) =>
  value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

function directorRecordHref(type: ManagerDashboardRecord["type"], id: string) {
  const segment: Record<ManagerDashboardRecord["type"], string> = {
    PAYMENT_VOUCHER: "payment-vouchers",
    INVOICE_PAYMENT: "director/payment-requests/invoice-payments",
    TRAVEL_ALLOWANCE: "director/payment-requests/travel-allowances",
    CASH_ADVANCE: "director/payment-requests/cash-advance",
    PETTY_CASH: "director/payment-requests/petty-cash",
    EXPENSE_CLAIM: "director/payment-requests/claims",
  };
  return `/beta/${segment[type]}/${encodeURIComponent(id)}`;
}

export function directorNeedsApproval(record: ManagerDashboardRecord) {
  return ["PENDING_DIRECTOR_APPROVAL", "PENDING_DIRECTOR_REVIEW"].includes(
    record.status,
  );
}

export async function fetchDirectorDashboard(account: BetaAccount) {
  const [records, organizationRecords] = await Promise.all([
    fetchDashboardSummary({ role: "director", userId: account.id }),
    fetchDashboardSummary({
      role: "director",
      userId: account.id,
      view: "ORGANIZATION",
    }),
  ]);

  const mapRecord = (record: (typeof records)[number]) => ({
    id: record.id,
    reference: record.reference,
    type: record.paymentType,
    typeLabel: managerTypeLabels[record.paymentType],
    requesterId: record.requesterId,
    requesterName: record.requesterName,
    purpose: record.purpose || managerTypeLabels[record.paymentType],
    status: record.status,
    statusLabel:
      record.paymentType === "PAYMENT_VOUCHER"
        ? getPaymentVoucherStatusLabel(
            record.status as PaymentVoucherRecord["status"],
          )
        : titleCase(record.status),
    amount: record.amount,
    updatedAt: record.updatedAt,
    submittedAt: record.submittedAt,
    currentAssigneeId: record.currentAssigneeId,
    approverIds: record.approverIds,
    projectCode: record.projectCode,
    projectName: record.projectName,
    notifiedToManager: false,
    managerViewed: true,
    notifiedToDirector:
      record.requesterId !== account.id &&
      ["INVOICE_PAYMENT", "EXPENSE_CLAIM"].includes(record.paymentType) &&
      [
        "PENDING_FINANCE_REVIEW",
        "PENDING_FINANCE_VERIFICATION",
        "APPROVED_FOR_PAYMENT",
        "PAYMENT_PROCESSED",
        "APPROVED_IN_BANK",
        "TRANSACTION_PROOF_UPLOADED",
        "COMPLETED",
        "PAID",
      ].includes(record.status),
    href: directorRecordHref(record.paymentType, record.id),
  });

  return {
    records: records.map<ManagerDashboardRecord>(mapRecord),
    organizationRecords:
      organizationRecords.map<ManagerDashboardRecord>(mapRecord),
    projects: DIVISION_SELECT_OPTIONS.map<ManagerProjectOption>((project) => ({
      value: project.value,
      label: project.label,
    })),
  };
}

export function directorCanReview(
  record: DirectorDashboardRecord,
  directorId: string,
) {
  if (record.type === "EXPENSE_CLAIM") return false; // Claim bank decisions are recorded via Slack.
  return (
    directorNeedsApproval(record) &&
    record.currentAssigneeId === directorId &&
    record.requesterId !== directorId
  );
}
export function directorAwaitingBankDecision(
  record: DirectorDashboardRecord,
  directorId: string,
) {
  return (
    [
      "EXPENSE_CLAIM",
      "INVOICE_PAYMENT",
      "CASH_ADVANCE",
      "PETTY_CASH",
      "TRAVEL_ALLOWANCE",
      "PAYMENT_VOUCHER",
    ].includes(record.type) &&
    record.status === "PAYMENT_PROCESSED" &&
    record.requesterId !== directorId &&
    Boolean(record.approverIds?.includes(directorId))
  );
}
export function directorRecordGroup(record: DirectorDashboardRecord) {
  if (["REJECTED", "PAYMENT_REJECTED"].includes(record.status))
    return "REJECTED";
  if (
    directorCompletedStatuses.has(record.status) ||
    record.status === "ARCHIVED"
  )
    return "COMPLETED";
  return "OTHER";
}
export function directorAttention(record: DirectorDashboardRecord, now: Date) {
  const age = Math.max(
    0,
    (now.getTime() - new Date(record.updatedAt).getTime()) / 86400000,
  );
  return {
    APPROVAL: directorNeedsApproval(record) && age >= 7,
    FINANCE: record.status.includes("FINANCE") && age >= 5,
    RECONCILIATION: record.status.includes("RECONCILIATION") && age >= 30,
    REJECTED:
      directorRecordGroup(record) === "REJECTED" &&
      new Date(record.updatedAt)
        .toLocaleDateString("en-CA", {
          timeZone: "Asia/Kuala_Lumpur",
          year: "numeric",
          month: "2-digit",
        })
        .slice(0, 7) ===
        now
          .toLocaleDateString("en-CA", {
            timeZone: "Asia/Kuala_Lumpur",
            year: "numeric",
            month: "2-digit",
          })
          .slice(0, 7),
  };
}
