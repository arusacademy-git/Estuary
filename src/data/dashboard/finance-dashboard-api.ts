import { fetchDashboardSummary } from "@/data/dashboard/api";
import {
  managerTypeLabels,
  type ManagerDashboardRecord,
} from "@/data/dashboard/manager-dashboard-api";
import { getPaymentVoucherStatusLabel } from "@/domain/payment-vouchers/status";
import type { PaymentVoucherRecord } from "@/domain/payment-vouchers/types";
import type { BetaAccount } from "@/lib/auth/beta-accounts";

const titleCase = (value: string) =>
  value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

function financeRecordHref(type: ManagerDashboardRecord["type"], id: string) {
  const segment: Record<ManagerDashboardRecord["type"], string> = {
    PAYMENT_VOUCHER: "payment-vouchers",
    INVOICE_PAYMENT: "finance/payment-requests/invoice-payments",
    TRAVEL_ALLOWANCE: "finance/payment-requests/travel-allowances",
    CASH_ADVANCE: "finance/payment-requests/cash-advance",
    PETTY_CASH: "finance/payment-requests/petty-cash",
    EXPENSE_CLAIM: "finance/payment-requests/claims",
  };
  return `/beta/${segment[type]}/${encodeURIComponent(id)}`;
}

export const financeCompletedStatuses = new Set([
  "COMPLETED",
  "COMPLETE",
  "CLOSED",
  "PAID",
  "RECONCILED",
  "ARCHIVED",
]);

export function financeNeedsProcessing(
  record: Pick<ManagerDashboardRecord, "type" | "status">,
) {
  if (record.status === "PAYMENT_PROCESSED") return false;
  const statuses: Record<ManagerDashboardRecord["type"], string[]> = {
    PAYMENT_VOUCHER: [
      "APPROVED_IN_BANK",
      "APPROVED_FOR_PAYMENT",
      "FINANCE_PROCESSING",
      "PENDING_FINANCE_VERIFICATION",
    ],
    INVOICE_PAYMENT: [
      "APPROVED_IN_BANK",
      "PENDING_FINANCE_REVIEW",
      "PAYMENT_PROCESSED",
      "TRANSACTION_PROOF_UPLOADED",
    ],
    TRAVEL_ALLOWANCE: [
      "APPROVED_IN_BANK",
      "PENDING_FINANCE_VERIFICATION",
      "PAYMENT_PROCESSED",
      "TRANSACTION_PROOF_UPLOADED",
    ],
    CASH_ADVANCE: [
      "APPROVED_IN_BANK",
      "PENDING_FINANCE_PROCESSING",
      "PAYMENT_PROCESSED",
      "PENDING_FINANCE_RECONCILIATION",
      "TRANSACTION_PROOF_UPLOADED",
    ],
    PETTY_CASH: [
      "APPROVED_IN_BANK",
      "PENDING_FINANCE_REVIEW",
      "PENDING_FINANCE_PAYMENT",
      "FINANCE_VERIFIED",
      "PENDING_FINANCE_RECONCILIATION",
      "TRANSACTION_PROOF_UPLOADED",
    ],
    EXPENSE_CLAIM: [
      "APPROVED_IN_BANK",
      "PENDING_FINANCE_VERIFICATION",
      "PENDING_FINANCE_PROCESSING",
      "APPROVED_FOR_PAYMENT",
      "PAYMENT_PROCESSED",
      "TRANSACTION_PROOF_UPLOADED",
    ],
  };
  return statuses[record.type].includes(record.status);
}

export async function fetchFinanceDashboard(account: BetaAccount) {
  const records = await fetchDashboardSummary({
    role: "finance",
    userId: account.id,
    view: "ORGANIZATION",
  });

  return records.map<ManagerDashboardRecord>((record) => ({
    id: record.id,
    notifiedToManager: false,
    managerViewed: record.managerViewed,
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
    href: financeRecordHref(record.paymentType, record.id),
  }));
}

export type FinanceOverviewGroup =
  | "PENDING"
  | "SENT"
  | "REJECTED"
  | "UNRECONCILED"
  | "COMPLETED";
export function financeOverviewGroup(
  record: Pick<ManagerDashboardRecord, "type" | "status">,
): FinanceOverviewGroup | "OTHER" {
  if (["REJECTED", "PAYMENT_REJECTED"].includes(record.status))
    return "REJECTED";
  if (financeCompletedStatuses.has(record.status)) return "COMPLETED";
  if (record.status === "PAYMENT_PROCESSED") return "SENT";
  if (financeNeedsProcessing(record)) return "PENDING";
  if (
    ["CASH_ADVANCE", "PETTY_CASH"].includes(record.type) &&
    [
      "PENDING_RECONCILIATION",
      "RECON_PENDING_CHILD_CLOSURE",
      "RECONCILIATION_DUE",
    ].includes(record.status)
  )
    return "UNRECONCILED";
  return "OTHER";
}
export function financeOverviewAction(record: ManagerDashboardRecord): string {
  if (!financeNeedsProcessing(record)) return "VIEW";
  if (
    record.status === "PENDING_FINANCE_VERIFICATION" &&
    record.type !== "PAYMENT_VOUCHER"
  )
    return "VERIFY_REQUEST";
  if (record.status === "PENDING_FINANCE_RECONCILIATION") return "RECONCILE";
  if (record.status === "APPROVED_IN_BANK")
    return record.type === "PAYMENT_VOUCHER" ? "GENERATE_PV" : "UPLOAD_PROOF";
  if (record.status === "TRANSACTION_PROOF_UPLOADED") return "REVIEW_PROOF";
  if (
    record.type === "PAYMENT_VOUCHER" &&
    record.status === "PENDING_FINANCE_VERIFICATION"
  )
    return "VERIFY_SIGNED_PV";
  if (record.status === "FINANCE_VERIFIED") return "UPLOAD_PROOF";
  return "PROCESS";
}

export type FinancePreparedPayment = {
  paymentDate: string;
  paymentReference: string;
  notes?: string;
};
export type FinanceBankGroup = {
  id: string;
  requiresAnotherFinance?: boolean;
  status: string;
  method: "individual" | "bulk";
  createdAt: string;
  items: Array<
    FinancePreparedPayment & {
      key: string;
      type: "PV" | "INV" | "TA" | "CA" | "PC" | "CL";
      expectedUpdatedAt: string;
      beneficiaryName?: string;
      bankName?: string;
      bankAccountNumber?: string;
      identificationNumber?: string;
      bankRejectionReason?: string;
      directorName?: string;
      slackSentAt?: string;
      amount: number;
      reference: string;
      requester: string;
      projectName: string;
      purpose: string;
      status: string;
      released?: boolean;
      bankAccepted?: boolean;
      bankRejected?: boolean;
      slackSent?: boolean;
      slackDeliveryState?: "PENDING" | "SENDING" | "SENT" | "UNCERTAIN";
    }
  >;
};
export async function fetchFinanceBankGroups(): Promise<FinanceBankGroup[]> {
  const response = await fetch("/api/v1/finance/payment-batches", {
    cache: "no-store",
  });
  const body = await response.json();
  if (!response.ok)
    throw new Error(body.message || "Could not load bank groups.");
  return body.data;
}
export async function saveFinanceBankGroup(
  input: unknown,
): Promise<{ id: string; status: string }> {
  const response = await fetch("/api/v1/finance/payment-batches", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const body = await response.json();
  if (!response.ok)
    throw new Error(body.message || "The bank preparation could not be saved.");
  window.dispatchEvent(new Event("estuary:finance-queue-changed"));
  return body.data;
}
