"use client";
import { ApprovalResultBanner, useFinanceActionFeedback, publishFinanceFeedback } from "@/features/payment-request/components/shared/approval-result-banner";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  FinanceSlackSendDialog,
  FinancePaymentMethodDialog,
  type FinanceBankReviewItem,
} from "./finance-slack-send-dialog";

import {
  fetchInvoicePayment,
  fetchInvoicePayments,
} from "@/data/payment-requests/invoice-payment/api";
import {
  fetchTravelAllowance,
  fetchTravelAllowances,
} from "@/data/payment-requests/travel-allowance/api";
import {
  fetchCashAdvance,
  fetchCashAdvances,
} from "@/data/payment-requests/cash-advance/cash-advance-api";
import {
  fetchPettyCashRequest,
  fetchPettyCashRequests,
} from "@/data/payment-requests/petty-cash/api";
import {
  fetchClaimRequest,
  fetchClaimRequests,
} from "@/data/payment-requests/claims/api";
import { fetchPaymentVoucher } from "@/data/payment-vouchers/payment-voucher-api";
import loadingStyles from "@/features/payment-records/components/shared/my-request-action.module.css";
import { usePaymentVouchers } from "@/features/payment-voucher/hooks/use-payment-vouchers";
import type { PaymentVoucherRecord } from "@/domain/payment-vouchers/types";
import { FinanceProcessingPanel } from "@/features/payment-voucher/components/finance/finance-payment-panel";
import type { InvoicePaymentRequestRecord } from "@/domain/payment-requests/invoice-payment/types";
import type { TravelAllowanceRecord } from "@/domain/payment-requests/travel-allowance/types";
import type { CashAdvanceRecord } from "@/domain/payment-requests/cash-advance/types";
import type { PettyCashRecord } from "@/domain/payment-requests/petty-cash/types";
import type { ClaimRecord } from "@/domain/payment-requests/claims/types";
import { standardPaymentStatusLabel } from "@/domain/payment-requests/standard-payment-status";
import { readBetaSession, type BetaAccount } from "@/lib/auth/beta-accounts";
import { publishPendingQueueCount } from "@/app/beta/sidebar-action-counts";
import { ListPagination } from "@/components/ui/list-pagination/list-pagination";
import { useListPagination } from "@/components/ui/list-pagination/use-list-pagination";
import { DIVISION_SELECT_OPTIONS } from "@/shared/constants/payment-options";
import { paymentVoucherProofDueAt } from "@/domain/payment-vouchers/payment-timing";

import styles from "../manager-pending-approvals/manager-pending-approvals.module.css";
import financeStyles from "./finance-pending-processing.module.css";
import reviewStyles from "@/features/payment-voucher/components/shared/payment-voucher-review-modal.module.css";
import { InvoicePaymentFinanceReview } from "../invoice-payment/finance/invoice-payment-finance-review";
import { TravelAllowanceFinanceReview } from "../travel-allowance/finance/travel-allowance-finance-review";
import { CashAdvanceFinanceReview } from "../cash-advance/finance/cash-advance-finance-review";
import { PettyCashFinanceReview } from "../petty-cash/finance/petty-cash-finance-review";
import { ClaimFinanceReview } from "../claims/finance/claim-finance-review";

import {
  saveFinanceBankGroup,
  fetchFinanceBankGroups,
  type FinancePreparedPayment,
  type FinanceBankGroup,
} from "@/data/dashboard/finance-dashboard-api";

type PaymentType = "PV" | "PC" | "INV" | "TA" | "CA" | "CL";
type StageFilter =
  | "ALL"
  | "PROCESSING"
  | "RECONCILIATION"
  | "VERIFICATION"
  | "PROOF"
  | "PROOF_UPLOADED";
type Row = {
  key: string;
  type: PaymentType;
  reference: string;
  requester: string;
  purpose: string;
  projectName: string;
  amount: number;
  updatedAt: string;
  status: string;
  statusLabel: string;
  claimType?: string;
  paymentReference?: string;
  proofRecorded: boolean;
  href: string;
  voucher?: PaymentVoucherRecord;
  detail?:
    | InvoicePaymentRequestRecord
    | TravelAllowanceRecord
    | CashAdvanceRecord
    | PettyCashRecord
    | ClaimRecord;
};

const paymentTypes: Array<{ value: PaymentType; label: string }> = [
  { value: "PV", label: "Payment Voucher" },
  { value: "PC", label: "Petty Cash" },
  { value: "INV", label: "Invoice Payment" },
  { value: "TA", label: "Travel Allowance" },
  { value: "CA", label: "Cash Advance" },
  { value: "CL", label: "Claims" },
];
const financeVoucherStatuses = [
  "APPROVED_FOR_PAYMENT",
  "FINANCE_PROCESSING",
  "PAYMENT_PROCESSED",
  "APPROVED_IN_BANK",
  "PENDING_FINANCE_VERIFICATION",
];
const financePettyStatuses = [
  "APPROVED_IN_BANK",
  "PENDING_FINANCE_REVIEW",
  "PENDING_FINANCE_PAYMENT",
  "PAYMENT_PROCESSED",
  "FINANCE_VERIFIED",
  "PENDING_FINANCE_RECONCILIATION",
  "TRANSACTION_PROOF_UPLOADED",
];
const label = (value: string) =>
  value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
const money = (value: number) =>
  new Intl.NumberFormat("en-MY", { style: "currency", currency: "MYR" }).format(
    value,
  );
const date = (value: string) =>
  new Intl.DateTimeFormat("en-MY", {
    day: "2-digit",
    month: "short",
  }).format(new Date(value));
const stageLabel = (row: Row) => {
  if (row.type === "PV" && row.status === "APPROVED_IN_BANK")
    return "Approved in bank";
  if (row.type === "PV" && row.status === "PENDING_FINANCE_VERIFICATION")
    return "Signed PV returned";
  const value = stage(row);
  if (value === "RECONCILIATION") return "Finance reconciliation";
  if (value === "VERIFICATION") return "Finance payment is processed";
  if (value === "PROOF") return "Approved in bank";
  if (value === "PROOF_UPLOADED") return "Finance transaction uploaded";
  return "Finance processing";
};
const stageNote = (row: Row) => {
  if (row.type === "PV" && row.status === "APPROVED_IN_BANK")
    return "Generate Payment Voucher";
  if (row.type === "PV" && row.status === "PENDING_FINANCE_VERIFICATION")
    return "Check signed PV and archive";
  const value = stage(row);
  if (value === "RECONCILIATION") return "Review";
  if (value === "VERIFICATION") return "Waiting for Director bank approval";
  if (value === "PROOF") return "Upload transaction proof";
  if (value === "PROOF_UPLOADED") return "Transaction proof uploaded";
  return row.statusLabel;
};
const actionLabel = (row: Row) => {
  if (row.type === "PV" && row.status === "APPROVED_IN_BANK")
    return "Generate PV";
  if (row.type === "PV" && row.status === "PENDING_FINANCE_VERIFICATION")
    return "Review signed PV";
  const value = stage(row);
  if (value === "RECONCILIATION") return "Reconcile";
  if (value === "VERIFICATION") return "Waiting";
  if (value === "PROOF") return "Upload proof";
  if (value === "PROOF_UPLOADED") return "View";
  return "Process";
};
const requestedPaymentType = (): "ALL" | PaymentType => {
  if (typeof window === "undefined") return "ALL";
  const requestedType = new URLSearchParams(window.location.search).get(
    "type",
  ) as PaymentType | null;
  return requestedType &&
    paymentTypes.some((type) => type.value === requestedType)
    ? requestedType
    : "ALL";
};
function stage(row: Row): Exclude<StageFilter, "ALL"> {
  if (row.type === "PV" && row.status === "PAYMENT_PROCESSED")
    return "VERIFICATION";
  if (row.type === "PV" && row.status === "APPROVED_IN_BANK") return "PROOF";
  if (row.type === "PV" && row.status === "PENDING_FINANCE_VERIFICATION")
    return "PROOF";
  if (row.proofRecorded) return "PROOF_UPLOADED";
  if (
    ["PENDING_FINANCE_RECONCILIATION", "RECON_PENDING_CHILD_CLOSURE"].includes(
      row.status,
    )
  )
    return "RECONCILIATION";
  if (row.status === "PAYMENT_PROCESSED") return "VERIFICATION";
  if (row.status === "APPROVED_IN_BANK") return "PROOF";
  if (row.status === "FINANCE_VERIFIED" || row.paymentReference) return "PROOF";
  return "PROCESSING";
}
export function openFinanceProcessingReview(key: string) {
  window.dispatchEvent(
    new CustomEvent("estuary:finance-review-request", { detail: { key } }),
  );
}

function detailString(row: Row, name: string) {
  const source = (row.voucher ?? row.detail) as unknown as
    | Record<string, unknown>
    | undefined;
  return typeof source?.[name] === "string"
    ? (source[name] as string)
    : undefined;
}
function submittedDate(row: Row) {
  return (
    detailString(row, "submittedAt") ??
    detailString(row, "createdAt") ??
    row.updatedAt
  );
}
function rawOverviewDue(row: Row) {
  if (stage(row) === "RECONCILIATION")
    return detailString(row, "reconciliationDueAt");
  if (row.type === "CL") return detailString(row, "paymentRunAt");
  if (row.type === "TA" || row.type === "CA")
    return detailString(row, "paymentDueAt");
  const stored = detailString(row, "paymentProofDueAt");
  if (stored) return stored;
  try {
    return paymentVoucherProofDueAt(submittedDate(row));
  } catch {
    return undefined;
  }
}
function overviewDue(row: Row) {
  const value = rawOverviewDue(row);
  return value && Number.isFinite(Date.parse(value)) ? value : undefined;
}
export function financeOverviewUrgency(row: Row, now: number) {
  if (stage(row) !== "PROCESSING")
    return { label: stageNote(row), overdue: false };
  const due = overviewDue(row);
  if (!due) return { label: "Payment target unavailable", overdue: false };
  const minutes = Math.ceil(Math.abs(Date.parse(due) - now) / 60_000);
  const span =
    minutes < 60
      ? `${Math.max(1, minutes)} min`
      : minutes < 1440
        ? `${Math.ceil(minutes / 60)} h`
        : `${Math.ceil(minutes / 1440)} days`;
  const overdue = Date.parse(due) < now;
  return { label: overdue ? `Overdue ${span}` : `Due in ${span}`, overdue };
}
export function financeOverviewActionRows(rows: Row[]) {
  return rows
    .filter((row) =>
      ["PROCESSING", "PROOF", "RECONCILIATION"].includes(stage(row)),
    )
    .sort((a, b) => {
      const aDue = Date.parse(overviewDue(a) ?? ""),
        bDue = Date.parse(overviewDue(b) ?? "");
      return (
        (Number.isNaN(aDue) ? Infinity : aDue) -
          (Number.isNaN(bDue) ? Infinity : bDue) ||
        submittedDate(a).localeCompare(submittedDate(b)) ||
        a.key.localeCompare(b.key)
      );
    });
}

function financeDetailRows(
  invoices: InvoicePaymentRequestRecord[],
  travel: TravelAllowanceRecord[],
  cash: CashAdvanceRecord[],
  petty: PettyCashRecord[],
  claims: ClaimRecord[],
  financeId: string,
): Row[] {
  return [
    ...invoices
      .filter((item) =>
        [
          "PENDING_FINANCE_REVIEW",
          "PAYMENT_PROCESSED",
          "APPROVED_IN_BANK",
          "TRANSACTION_PROOF_UPLOADED",
        ].includes(item.status),
      )
      .map(
        (item): Row => ({
          key: `INV:${item.id}`,
          type: "INV",
          reference: item.requestNumber,
          requester: item.staffName,
          purpose: item.purpose,
          projectName: item.projectName,
          amount: item.totalAmount,
          updatedAt: item.updatedAt,
          status: item.status,
          statusLabel: standardPaymentStatusLabel(item.status),
          paymentReference: item.financePaymentReference,
          proofRecorded: item.status === "TRANSACTION_PROOF_UPLOADED",
          href: `/beta/finance/payment-requests/invoice-payments/${item.id}`,
          detail: item,
        }),
      ),
    ...travel
      .filter((item) =>
        [
          "PENDING_FINANCE_VERIFICATION",
          "PAYMENT_PROCESSED",
          "APPROVED_IN_BANK",
          "TRANSACTION_PROOF_UPLOADED",
        ].includes(item.status),
      )
      .map(
        (item): Row => ({
          key: `TA:${item.id}`,
          type: "TA",
          reference: item.requestNumber,
          requester: item.requesterName,
          purpose:
            [...new Set(item.lines.map((line) => line.reason))].join(", ") ||
            "Travel allowance",
          projectName:
            [...new Set(item.lines.map((line) => line.projectName))].join(
              ", ",
            ) || "—",
          amount: item.totalAmount,
          updatedAt: item.updatedAt,
          status: item.status,
          statusLabel: standardPaymentStatusLabel(item.status),
          paymentReference: item.financePaymentReference,
          proofRecorded:
            item.status === "TRANSACTION_PROOF_UPLOADED" ||
            Boolean(item.financeTransactionProof),
          href: `/beta/finance/payment-requests/travel-allowances/${item.id}`,
          detail: item,
        }),
      ),
    ...cash
      .filter((item) =>
        [
          "PENDING_FINANCE_PROCESSING",
          "PAYMENT_PROCESSED",
          "APPROVED_IN_BANK",
          "PENDING_FINANCE_RECONCILIATION",
          "TRANSACTION_PROOF_UPLOADED",
        ].includes(item.status),
      )
      .map(
        (item): Row => ({
          key: `CA:${item.id}`,
          type: "CA",
          reference: item.requestNumber,
          requester: item.requesterName,
          purpose: item.purpose,
          projectName: item.projectName,
          amount: item.totalAmount,
          updatedAt: item.updatedAt,
          status: item.status,
          statusLabel: label(item.status),
          paymentReference: item.financePaymentReference,
          proofRecorded:
            item.status === "TRANSACTION_PROOF_UPLOADED" ||
            Boolean(item.financeTransactionProof),
          href: `/beta/finance/payment-requests/cash-advance/${item.id}`,
          detail: item,
        }),
      ),
    ...petty
      .filter(
        (item) =>
          financePettyStatuses.includes(item.status) &&
          (item.status !== "PENDING_FINANCE_REVIEW" ||
            item.financeReviewerId === financeId),
      )
      .map(
        (item): Row => ({
          key: `PC:${item.id}`,
          type: "PC",
          reference: item.requestNumber,
          requester: item.requesterName,
          purpose:
            item.notes?.trim() ||
            [...new Set(item.lines.map((line) => line.details))].join(", ") ||
            "Petty Cash request",
          projectName:
            [...new Set(item.lines.map((line) => line.division))].join(", ") ||
            (item.location === "PENANG" ? "Penang" : "Kuala Lumpur"),
          amount: item.totalAmount,
          updatedAt: item.updatedAt,
          status: item.status,
          statusLabel: label(item.status),
          paymentReference: item.paymentReference,
          proofRecorded: Boolean(item.paymentProofLink),
          href: `/beta/finance/payment-requests/petty-cash/${item.id}`,
          detail: item,
        }),
      ),
    ...claims
      .filter((item) =>
        [
          "PENDING_FINANCE_VERIFICATION",
          "PENDING_FINANCE_PROCESSING",
          "APPROVED_FOR_PAYMENT",
          "PAYMENT_PROCESSED",
          "APPROVED_IN_BANK",
          "TRANSACTION_PROOF_UPLOADED",
        ].includes(item.status),
      )
      .map(
        (item): Row => ({
          key: `CL:${item.id}`,
          type: "CL",
          reference: item.claimNumber,
          requester: item.requesterName,
          purpose:
            item.notes?.trim() ||
            [...new Set(item.lines.map((line) => line.details))].join(", ") ||
            "Claim request",
          projectName:
            [...new Set(item.lines.map((line) => line.division))].join(", ") ||
            "—",
          amount: item.totalAmount,
          updatedAt: item.updatedAt,
          status: item.status,
          statusLabel: standardPaymentStatusLabel(item.status),
          claimType: item.claimType,
          paymentReference: item.paymentReference,
          proofRecorded: item.status === "TRANSACTION_PROOF_UPLOADED",
          href: `/beta/finance/payment-requests/claims/${item.id}`,
          detail: item,
        }),
      ),
  ];
}
function financeVoucherRow(item: PaymentVoucherRecord): Row {
  return {
    key: `PV:${item.id}`,
    type: "PV",
    reference: item.voucherNumber,
    requester: item.recipientName,
    purpose: item.purpose,
    projectName: item.division,
    amount: item.amount,
    updatedAt: item.updatedAt,
    status: item.status,
    statusLabel: label(item.status),
    paymentReference: item.paymentReference,
    proofRecorded: Boolean(item.paymentProofFileName || item.receiptFileName),
    href: `/beta/finance?queue=processing&voucher=${encodeURIComponent(item.id)}`,
    voucher: item,
  };
}
async function loadFinanceReviewRow(
  key: string,
  financeId: string,
): Promise<Row> {
  const colon = key.indexOf(":"),
    type = key.slice(0, colon),
    id = key.slice(colon + 1);
  let rows: Row[];
  switch (type) {
    case "PV": {
      const voucher = await fetchPaymentVoucher(id);
      rows =
        voucher && financeVoucherStatuses.includes(voucher.status)
          ? [financeVoucherRow(voucher)]
          : [];
      break;
    }
    case "INV":
      rows = financeDetailRows(
        [await fetchInvoicePayment(id)],
        [],
        [],
        [],
        [],
        financeId,
      );
      break;
    case "TA":
      rows = financeDetailRows(
        [],
        [await fetchTravelAllowance(id)],
        [],
        [],
        [],
        financeId,
      );
      break;
    case "CA":
      rows = financeDetailRows(
        [],
        [],
        [await fetchCashAdvance(id)],
        [],
        [],
        financeId,
      );
      break;
    case "PC":
      rows = financeDetailRows(
        [],
        [],
        [],
        [await fetchPettyCashRequest(id)],
        [],
        financeId,
      );
      break;
    case "CL":
      rows = financeDetailRows(
        [],
        [],
        [],
        [],
        [await fetchClaimRequest(id)],
        financeId,
      );
      break;
    default:
      throw new Error("Invalid Finance request type.");
  }
  const row = rows.find((item) => item.key === key);
  if (!row)
    throw new Error(
      "This request no longer has an available Finance action. Refresh the overview.",
    );
  return row;
}

export function FinancePendingProcessing({
  overview = false,
  actionsOnly = false,
}: { overview?: boolean; actionsOnly?: boolean } = {}) {
  const reviewGeneration = useRef(0);
  const [requestedKeys, setRequestedKeys] = useState<string[]>([]);
  const [requestedRows, setRequestedRows] = useState<Row[]>([]);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [overviewNow, setOverviewNow] = useState(() => Date.now());
  const [account] = useState<BetaAccount | null>(() => readBetaSession());
  const [records, setRecords] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [initialLoadComplete, setInitialLoadComplete] = useState(false);
  const [error, setError] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | PaymentType>(
    requestedPaymentType,
  );
  const [projectFilter, setProjectFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StageFilter>("ALL");
  const [selected, setSelected] = useState<string[]>([]);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [directReviewKey, setDirectReviewKey] = useState<string | null>(null);
  const [deepLinkHandled, setDeepLinkHandled] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [slackModalOpen, setSlackModalOpen] = useState(false);
  const [bankGroups, setBankGroups] = useState<FinanceBankGroup[]>([]);
  const [bankGroupsLoaded, setBankGroupsLoaded] = useState(false);
  useEffect(() => {
    if (account?.role !== "finance") return;
    let active = true;
    fetchFinanceBankGroups()
      .then((groups) => {
        if (active) {
          setBankGroups(groups);
          setBankGroupsLoaded(true);
        }
      })
      .catch(() => {
        if (active) setBankGroupsLoaded(false);
      });
    return () => {
      active = false;
    };
  }, [account?.id, account?.role, refreshVersion]);
  const feedback = useFinanceActionFeedback();
  const [slackSent, setSlackSent] = useState(false);
  const [processFlowKeys, setProcessFlowKeys] = useState<string[]>([]);
  const [preparedPayments, setPreparedPayments] = useState<
    Record<string, FinancePreparedPayment & { expectedUpdatedAt: string }>
  >({});
  const [resumeGroup, setResumeGroup] = useState<FinanceBankGroup | null>(null);
  const [bankSteps, setBankSteps] = useState<FinanceBankReviewItem[] | null>(
    null,
  );
  const [slackGroup, setSlackGroup] = useState<{
    items: FinanceBankReviewItem[];
    keys: string[];
    fixed: boolean;
    batchId?: string;
  } | null>(null);
  useEffect(() => {
    const resume = (event: Event) => {
      const group = (event as CustomEvent<FinanceBankGroup>).detail;
      if (!group) return;
      if (group.requiresAnotherFinance) {
        setError("Another Finance user must resume this preparation because it includes your own request.");
        return;
      }
      if (group.status === "RESERVED") {
        setResumeGroup(group);
        setBankSteps(group.items);
      } else {
        const items = group.items.filter(
          (i) =>
            i.bankAccepted && !i.released && !i.slackSent && i.status === "PAYMENT_PROCESSED" &&
            i.slackDeliveryState !== "UNCERTAIN" && i.slackDeliveryState !== "SENDING" &&
            (group.status !== "SEND_UNCERTAIN" || i.slackDeliveryState === "PENDING"),
        );
        if (!items.length) return;
        setSlackGroup({
          items,
          keys: items.map((i) => i.key),
          fixed: group.method === "bulk",
          batchId: group.id,
        });
        setSlackModalOpen(true);
      }
    };
    window.addEventListener("estuary:finance-resume-bank-group", resume);
    return () =>
      window.removeEventListener("estuary:finance-resume-bank-group", resume);
  }, []);
  const {
    records: vouchers,
    isLoading: vouchersLoading,
    refresh: refreshVouchers,
  } = usePaymentVouchers();
  // Remember the first completed load so background refreshes keep the table visible.
  // This guarded adjustment settles after one render instead of scheduling an effect.
  if (!initialLoadComplete && !loading && !vouchersLoading) {
    setInitialLoadComplete(true);
  }
  useEffect(() => {
    if (!overview) return;
    const timer = window.setInterval(() => setOverviewNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, [overview]);

  useEffect(() => {
    if (account?.role !== "finance") return;
    let active = true;
    const open = (event: Event) => {
      const detail = (event as CustomEvent<{ key?: string; keys?: string[] }>)
        .detail;
      const keys = [
        ...new Set(
          (detail?.keys?.length
            ? detail.keys
            : detail?.key
              ? [detail.key]
              : []
          ).filter((value) => /^(PV|INV|TA|CA|PC|CL):.+/.test(value)),
        ),
      ];
      if (!keys.length) return;
      const generation = ++reviewGeneration.current;
      setRequestedKeys(keys);
      setRequestedRows([]);
      setReviewLoading(true);
      setReviewError("");
      setPreparedPayments({});
      setProcessFlowKeys(keys);
      setSelected(keys);
      setOpenIndex(0);
      setDirectReviewKey(keys.length === 1 ? keys[0] : null);
      void Promise.all(keys.map((key) => loadFinanceReviewRow(key, account.id)))
        .then((rows) => {
          if (active && generation === reviewGeneration.current) {
            setRequestedRows(rows);
            setReviewLoading(false);
          }
        })
        .catch((error) => {
          if (active && generation === reviewGeneration.current) {
            setReviewError(
              error instanceof Error
                ? error.message
                : "The Finance request could not be loaded.",
            );
            setReviewLoading(false);
          }
        });
    };
    window.addEventListener("estuary:finance-review-request", open);
    return () => {
      active = false;
      window.removeEventListener("estuary:finance-review-request", open);
    };
  }, [account?.id, account?.role]);

  useEffect(() => {
    if (!actionsOnly) return;
    const show = () => {
      if (!bankGroupsLoaded) {
        setError(
          "Bank groups could not be checked yet. Refresh and try again.",
        );
        return;
      }
      setSlackGroup(null);
      setSlackModalOpen(true);
    };
    window.addEventListener("estuary:finance-open-slack", show);
    return () => window.removeEventListener("estuary:finance-open-slack", show);
  }, [actionsOnly, bankGroupsLoaded]);
  useEffect(() => {
    const refresh = () => setRefreshVersion((current) => current + 1);
    window.addEventListener("estuary:finance-queue-changed", refresh);
    return () =>
      window.removeEventListener("estuary:finance-queue-changed", refresh);
  }, []);

  useEffect(() => {
    if (!account || account.role !== "finance") return;
    let cancelled = false;
    Promise.all([
      fetchInvoicePayments({
        role: "finance",
        userId: account.id,
      }),
      fetchTravelAllowances({
        role: "finance",
        userId: account.id,
      }),
      fetchCashAdvances({
        role: "finance",
        userId: account.id,
      }),
      fetchPettyCashRequests({
        role: "finance",
        userId: account.id,
      }),
      fetchClaimRequests({ role: "finance", userId: account.id }),
    ])
      .then(([invoices, travel, cash, petty, claims]) => {
        if (cancelled) return;
        setRecords(
          financeDetailRows(invoices, travel, cash, petty, claims, account.id),
        );
      })
      .catch((caught) =>
        setError(
          caught instanceof Error
            ? caught.message
            : "Finance requests could not be loaded.",
        ),
      )
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [account, refreshVersion]);

  const voucherRows = useMemo<Row[]>(
    () =>
      vouchers
        .filter((item) => financeVoucherStatuses.includes(item.status))
        .map(financeVoucherRow),
    [vouchers],
  );
  const allRows = useMemo(() => {
    const rows = new Map<string, Row>();
    for (const row of [...voucherRows, ...records, ...requestedRows]) {
      const previous = rows.get(row.key);
      if (!previous || row.updatedAt >= previous.updatedAt)
        rows.set(row.key, row);
    }
    return [...rows.values()];
  }, [records, voucherRows, requestedRows]);
  const queueRows = useMemo(() => {
    if (actionsOnly) return allRows;
    if (status === "PROOF_UPLOADED") {
      return allRows.filter((row) => stage(row) === "PROOF_UPLOADED");
    }
    return allRows.filter((row) => stage(row) !== "PROOF_UPLOADED");
  }, [allRows, status, actionsOnly]);
  const projectOptions = useMemo(
    () =>
      [
        ...new Set(
          [
            ...DIVISION_SELECT_OPTIONS.map((option) => option.value),
            ...queueRows.map((row) => row.projectName.trim()),
          ].filter(Boolean),
        ),
      ].sort((left, right) => left.localeCompare(right)),
    [queueRows],
  );
  useEffect(() => {
    if (loading || vouchersLoading) return;
    publishPendingQueueCount(
      "finance",
      actionsOnly
        ? queueRows.filter((row) => row.status !== "PAYMENT_PROCESSED").length
        : queueRows.length,
    );
  }, [loading, queueRows, vouchersLoading, actionsOnly]);

  useEffect(() => {
    if (deepLinkHandled || allRows.length === 0) return;
    const requestedRecord = new URLSearchParams(window.location.search).get(
      "request",
    );
    if (!requestedRecord) {
      const timeoutId = window.setTimeout(() => setDeepLinkHandled(true), 0);
      return () => window.clearTimeout(timeoutId);
    }
    const row = allRows.find(
      (item) =>
        item.key === requestedRecord ||
        item.key.endsWith(`:${requestedRecord}`) ||
        item.reference === requestedRecord,
    );
    if (!row) return;
    const timeoutId = window.setTimeout(() => {
      setTypeFilter(row.type);
      setStatus("ALL");
      setSelected([row.key]);
      setOpenIndex(0);
      setDeepLinkHandled(true);
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [allRows, deepLinkHandled]);
  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return queueRows
      .filter(
        (row) =>
          (typeFilter === "ALL" || row.type === typeFilter) &&
          (projectFilter === "ALL" || row.projectName === projectFilter) &&
          (status === "ALL" || stage(row) === status) &&
          (!query ||
            [
              row.reference,
              row.requester,
              row.purpose,
              row.projectName,
              row.paymentReference ?? "",
              row.statusLabel,
            ].some((value) => value.toLowerCase().includes(query))),
      )
      .sort((a, b) => {
        const stageOrder: Record<Exclude<StageFilter, "ALL">, number> = {
          PROCESSING: 0,
          PROOF: 1,
          RECONCILIATION: 2,
          VERIFICATION: 3,
          PROOF_UPLOADED: 4,
        };
        return (
          stageOrder[stage(a)] - stageOrder[stage(b)] ||
          a.updatedAt.localeCompare(b.updatedAt)
        );
      });
  }, [projectFilter, queueRows, search, status, typeFilter]);
  const pagination = useListPagination(visible, 10);
  const selectedRows = useMemo(
    () => queueRows.filter((row) => selected.includes(row.key)),
    [queueRows, selected],
  );
  const waitingForDirectorRows = useMemo(
    () =>
      queueRows.filter(
        (row) =>
          row.status === "PAYMENT_PROCESSED" &&
          !bankGroups.some(
            (group) =>
              group.status !== "CANCELLED" &&
              group.items.some(
                (item) =>
                  item.key === row.key &&
                  !item.released &&
                  (item.slackSent ||
                    group.method === "bulk" ||
                    ["SENDING", "SEND_UNCERTAIN"].includes(group.status)),
              ),
          ),
      ),
    [queueRows, bankGroups],
  );
  useEffect(() => {
    if (account?.role !== "finance" || waitingForDirectorRows.length === 0)
      return;
    const timer = window.setInterval(() => {
      setRefreshVersion((current) => current + 1);
      void refreshVouchers();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [account?.role, refreshVouchers, waitingForDirectorRows.length]);
  const reviewRows = directReviewKey
    ? queueRows.filter((row) => row.key === directReviewKey)
    : actionsOnly
      ? selected.map((key) => queueRows.find((row) => row.key === key))
      : selectedRows;
  const reviewIndex = directReviewKey ? 0 : openIndex;
  const openRow =
    reviewLoading || reviewError || reviewIndex === null
      ? undefined
      : reviewRows[reviewIndex];
  const hasReview = Boolean(openRow) || reviewLoading || Boolean(reviewError);
  useEffect(() => {
    if (!hasReview) return;
    const trigger = document.activeElement as HTMLElement | null;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const modal = document.querySelector<HTMLElement>("[data-finance-review]");
    modal?.querySelector<HTMLElement>("button")?.focus();
    const keyboard = (event: KeyboardEvent) => {
      if (
        event.target instanceof Element &&
        event.target.closest('[role="dialog"]') !== modal
      )
        return;
      if (event.key === "Escape") {
        reviewGeneration.current++;
        setRequestedKeys([]);
        setRequestedRows([]);
        setReviewLoading(false);
        setReviewError("");
        setDirectReviewKey(null);
        setOpenIndex(null);
        setSelected([]);
      }
      if (event.key !== "Tab") return;
      const nodes = Array.from(
        modal?.querySelectorAll<HTMLElement>(
          'button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]',
        ) ?? [],
      ).filter((node) => node.getClientRects().length);
      const first = nodes[0],
        last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", keyboard);
    return () => {
      document.removeEventListener("keydown", keyboard);
      document.body.style.overflow = previous;
      trigger?.focus();
    };
  }, [hasReview, reviewLoading, reviewError]);
  const nextUp = financeOverviewActionRows(queueRows);
  const closeReview = () => {
    reviewGeneration.current++;
    setRequestedKeys([]);
    setRequestedRows([]);
    setReviewLoading(false);
    setReviewError("");
    setDirectReviewKey(null);
    setOpenIndex(null);
    setSelected([]);
    window.dispatchEvent(new Event("estuary:finance-queue-changed"));
    void refreshVouchers();
  };

  function bankItem(row: Row): FinanceBankReviewItem {
    return {
      key: row.key,
      type: row.type,
      reference: row.reference,
      requester: row.requester,
      projectName: row.projectName,
      purpose: row.purpose,
      amount: row.amount,
      beneficiaryName:
        detailString(row, "recipientName") ||
        detailString(row, "accountHolderName"),
      bankName: detailString(row, "bankName"),
      bankAccountNumber: detailString(row, "bankAccountNumber"),
      identificationNumber: detailString(row, "recipientIc"),
    };
  }
  const flowRows = processFlowKeys.map((key) =>
    allRows.find((row) => row.key === key),
  );
  const initialBankRows = flowRows.filter((row): row is Row =>
    Boolean(
      row &&
      {
        PV: ["APPROVED_FOR_PAYMENT", "FINANCE_PROCESSING"],
        INV: ["PENDING_FINANCE_REVIEW"],
        TA: ["PENDING_FINANCE_VERIFICATION"],
        CA: ["PENDING_FINANCE_PROCESSING"],
        PC: ["PENDING_FINANCE_PAYMENT"],
        CL: [
          "PENDING_FINANCE_PROCESSING",
          "PENDING_FINANCE_VERIFICATION",
          "APPROVED_FOR_PAYMENT",
        ],
      }[row.type].includes(row.status),
    ),
  );
  const canShowBankSteps = initialBankRows.length > 0;
  function preparePayment(row: Row, details: FinancePreparedPayment) {
    const nextPrepared = {
      ...preparedPayments,
      [row.key]: { ...details, expectedUpdatedAt: row.updatedAt },
    };
    setPreparedPayments(nextPrepared);
    const remaining = initialBankRows.find(
      (item) => nextPrepared[item.key]?.expectedUpdatedAt !== item.updatedAt,
    );
    if (remaining) {
      const nextIndex = reviewRows.findIndex(
        (item) => item?.key === remaining.key,
      );
      if (nextIndex < 0)
        throw new Error(
          "The next selected request is unavailable. Close and select the requests again.",
        );
      setDirectReviewKey(null);
      setOpenIndex(nextIndex);
      window.requestAnimationFrame(() => {
        const modal = document.querySelector<HTMLElement>(
          "[data-finance-review]",
        );
        if (modal) modal.scrollTop = 0;
        modal?.querySelectorAll<HTMLElement>("*").forEach((node) => {
          if (node.scrollHeight > node.clientHeight) node.scrollTop = 0;
        });
        modal?.querySelector<HTMLElement>("button")?.focus();
      });
      return;
    }
    if (flowRows.some((item) => !item))
      throw new Error(
        "A selected request is unavailable. Close and select the requests again.",
      );
    const snapshot = initialBankRows.map(bankItem);
    closeReview();
    setResumeGroup(null);
    setBankSteps(snapshot);
  }
  async function reserveGroup(
    method: "individual" | "bulk",
    requestKey: string,
    chosenItems?: FinanceBankReviewItem[],
  ) {
    if (!bankSteps) throw new Error("Choose payments first.");
    const selectedItems = chosenItems ?? bankSteps;
    const result = await saveFinanceBankGroup({
      action: "reserve",
      method,
      requestKey,
      items: selectedItems.map((item) => ({
        key: item.key,
        type: item.type,
        ...preparedPayments[item.key],
        beneficiaryName: item.beneficiaryName,
        bankName: item.bankName,
        bankAccountNumber: item.bankAccountNumber,
        identificationNumber: item.identificationNumber,
      })),
    });
    setBankSteps(selectedItems);
    return result;
  }
  async function continueToSlack(
    method: "individual" | "bulk",
    id: string,
    keys: string[],
    bankCount: number,
    bankTotalCents: number,
    rejectionReasons?: Record<string, string>,
  ) {
    if (!bankSteps) return;
    await saveFinanceBankGroup({
      action: "confirm",
      id,
      acceptedKeys: keys,
      bankCount,
      bankTotalCents,
      confirmed: true,
      rejectionReasons,
    });
    const rejectedCount = bankSteps.length - keys.length;
    publishFinanceFeedback({ tone: rejectedCount ? "warning" : "success",
      title: `${keys.length} payments processed.`,
      detail: `Batch ${id}. Awaiting the Director list on Slack.` + (rejectedCount ? ` ${rejectedCount} bank-rejected payments returned to Pending with their details kept.` : "") });
    const accepted = bankSteps.filter((item) => keys.includes(item.key));
    const waiting = waitingForDirectorRows.map(bankItem);
    const items =
      method === "bulk"
        ? accepted
        : [
            ...new Map(
              [...accepted, ...waiting].map((item) => [item.key, item]),
            ).values(),
          ];
    setSlackGroup({ items, keys, fixed: method === "bulk", batchId: id });
    setBankSteps(null);
    setResumeGroup(null);
    setSlackModalOpen(true);
    void refreshVouchers();
  }

  if (!account || account.role !== "finance")
    return (
      <main className={styles.state}>
        <h1>Finance access required</h1>
        <p>Sign in using a Finance account.</p>
      </main>
    );
  if (!actionsOnly && !initialLoadComplete && (loading || vouchersLoading))
    return (
      <section
        className={overview ? financeStyles.overviewCard : styles.state}
        aria-busy="true"
      >
        {overview ? <h2>Next up</h2> : <h1>Loading pending processing</h1>}
        <p>Loading Finance actions…</p>
      </section>
    );
  const Container = overview ? "section" : "main";
  return (
    <Container
      className={overview ? financeStyles.overviewPanel : styles.page}
      aria-busy={!actionsOnly && (loading || vouchersLoading)}
    >
      {overview && !actionsOnly && (
        <section
          className={financeStyles.overviewCard}
          aria-label="Next up Finance actions"
        >
          <header>
            <div>
              <h2>
                Next up <span>{nextUp.length} need your action</span>
              </h2>
              <p>
                The most urgent payments that need a Finance action. Act here,
                or open Pending Processing for the full list, filters and bulk
                actions.
              </p>
            </div>
          </header>
          {error && <p role="alert">{error}</p>}
          {directReviewKey && !openRow && (
            <p role="status">
              This request no longer needs a Finance action.{" "}
              <button type="button" onClick={() => setDirectReviewKey(null)}>
                Dismiss
              </button>
            </p>
          )}
          <div className={financeStyles.overviewTable}>
            <table>
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Requester</th>
                  <th>Amount</th>
                  <th>Submitted</th>
                  <th>Purpose</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {nextUp.slice(0, 5).map((row) => (
                  <tr key={row.key}>
                    <td>
                      <strong>{row.reference}</strong>
                      <small>
                        {
                          paymentTypes.find((type) => type.value === row.type)
                            ?.label
                        }
                      </small>
                    </td>
                    <td>{row.requester}</td>
                    <td>
                      <strong>{money(row.amount)}</strong>
                    </td>
                    <td>{date(submittedDate(row))}</td>
                    <td
                      className={financeStyles.overviewPurpose}
                      title={row.purpose}
                    >
                      {row.purpose}
                    </td>
                    <td>
                      <span
                        className={financeStyles.masterStage}
                        data-stage={stage(row)}
                      >
                        {stageLabel(row)}
                      </span>
                      <small
                        className={financeStyles.overviewDue}
                        data-overdue={
                          financeOverviewUrgency(row, overviewNow).overdue
                        }
                      >
                        {financeOverviewUrgency(row, overviewNow).label}
                      </small>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={financeStyles.rowAction}
                        onClick={() => {
                          setDirectReviewKey(null);
                          setSelected([row.key]);
                          setOpenIndex(0);
                        }}
                      >
                        {actionLabel(row)}
                      </button>
                    </td>
                  </tr>
                ))}
                {!nextUp.length && (
                  <tr>
                    <td colSpan={7}>
                      No payments need an immediate Finance action.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <a
            className={financeStyles.overviewAll}
            href="/beta/finance/pending-processing"
          >
            View all {queueRows.length} in Pending Processing →
          </a>
        </section>
      )}
      {!overview && !actionsOnly && (
        <>
          <section className={financeStyles.masterHeaderCard}>
            <header className={`${styles.hero} ${financeStyles.masterHero}`}>
              <div>
                <p>Finance · Processing</p>
                <h1>Pending processing</h1>
                <span>
                  Everything waiting for Finance in one list: process the
                  payment, close it with the receipt, or reconcile a cash
                  advance.
                </span>
              </div>
            </header>
            <div
              className={financeStyles.summaryChips}
              aria-label="Finance queue summary"
            >
              <span data-tone="processing">
                <i />
                {
                  queueRows.filter((row) => stage(row) === "PROCESSING").length
                }{" "}
                Finance processing
              </span>
              <span data-tone="director">
                <i />
                {
                  queueRows.filter((row) => stage(row) === "VERIFICATION")
                    .length
                }{" "}
                waiting for Director
              </span>
              <span data-tone="close">
                <i />
                {queueRows.filter((row) => stage(row) === "PROOF").length}{" "}
                approved in bank · to close
              </span>
              <span data-tone="reconciliation">
                <i />
                {
                  queueRows.filter((row) => stage(row) === "RECONCILIATION")
                    .length
                }{" "}
                Finance reconciliation
              </span>
            </div>
          </section>
          <section className={`${styles.queue} ${financeStyles.masterQueue}`}>
            <header className={financeStyles.queueCardHeader}>
              <div>
                <p>Finance queue</p>
                <h2>Finance queue</h2>
                <small>
                  Sorted by next step, then due time. Payments waiting for the
                  Director are at the bottom.
                </small>
              </div>
            </header>
            <div className={financeStyles.masterFilters}>
              <input
                aria-label="Search Finance queue"
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search reference or name"
                type="search"
                value={search}
              />
              <select
                aria-label="Filter by Finance action"
                onChange={(event) =>
                  setStatus(event.target.value as StageFilter)
                }
                value={status}
              >
                <option value="ALL">All Finance actions</option>
                <option value="PROCESSING">Finance processing</option>
                <option value="VERIFICATION">Waiting for Director</option>
                <option value="PROOF">Approved in bank · upload proof</option>
                <option value="PROOF_UPLOADED">
                  Finance transaction uploaded
                </option>
                <option value="RECONCILIATION">Finance reconciliation</option>
              </select>
              <select
                aria-label="Filter by payment type"
                onChange={(event) =>
                  setTypeFilter(event.target.value as "ALL" | PaymentType)
                }
                value={typeFilter}
              >
                <option value="ALL">All types</option>
                {paymentTypes.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter by project name"
                onChange={(event) => setProjectFilter(event.target.value)}
                value={projectFilter}
              >
                <option value="ALL">All projects</option>
                {projectOptions.map((project) => (
                  <option key={project} value={project}>
                    {project}
                  </option>
                ))}
              </select>
            </div>
            <div className={financeStyles.directorListBanner}>
              <i aria-hidden="true" />
              <div>
                <strong>
                  {slackSent
                    ? `Waiting for the Director · ${waitingForDirectorRows.length} payments · ${money(waitingForDirectorRows.reduce((sum, row) => sum + row.amount, 0))}`
                    : `${waitingForDirectorRows.length} payments processed · ${money(waitingForDirectorRows.reduce((sum, row) => sum + row.amount, 0))}`}
                </strong>
                <small>
                  {slackSent
                    ? "Sent to the Directors on Slack. Rows update automatically when they confirm Approved in bank."
                    : "Send the list to the Directors on Slack so they can approve it in Maybank2u Biz."}
                </small>
              </div>
              <span>12:00 next</span>
              <span>16:00</span>
              <button
                disabled={
                  !bankGroupsLoaded || waitingForDirectorRows.length === 0
                }
                onClick={() => setSlackModalOpen(true)}
                type="button"
              >
                {slackSent
                  ? `Send updated list (${waitingForDirectorRows.length})`
                  : `Send list to Slack (${waitingForDirectorRows.length})`}
              </button>
            </div>
            {(feedback.result || error) && (
              <div className={styles.actionFeedback}>
                <ApprovalResultBanner variant="inline" result={error
                  ? { tone: "error", title: "Finance action unavailable.", detail: error }
                  : feedback.result!} onDismiss={() => { feedback.dismiss(); setError(""); }} />
              </div>
            )}
            <div className={`${styles.tableWrap} ${financeStyles.masterTable}`}>
              <table>
                <thead>
                  <tr>
                    <th>
                      <input
                        aria-label="Select all visible requests"
                        checked={
                          pagination.pageRecords.length > 0 &&
                          pagination.pageRecords.every((row) =>
                            selected.includes(row.key),
                          )
                        }
                        onChange={(event) =>
                          setSelected((current) =>
                            event.target.checked
                              ? [
                                  ...new Set([
                                    ...current,
                                    ...pagination.pageRecords.map(
                                      (row) => row.key,
                                    ),
                                  ]),
                                ]
                              : current.filter(
                                  (key) =>
                                    !pagination.pageRecords.some(
                                      (row) => row.key === key,
                                    ),
                                ),
                          )
                        }
                        type="checkbox"
                      />
                    </th>
                    <th>Reference</th>
                    <th>Requester</th>
                    <th>Amount</th>
                    <th>Submitted</th>
                    <th>Purpose</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pagination.pageRecords.map((row) => (
                    <tr
                      data-selected={selected.includes(row.key)}
                      key={row.key}
                    >
                      <td>
                        <input
                          aria-label={`Select ${row.reference}`}
                          checked={selected.includes(row.key)}
                          onChange={(event) =>
                            setSelected((current) =>
                              event.target.checked
                                ? [...current, row.key]
                                : current.filter((key) => key !== row.key),
                            )
                          }
                          type="checkbox"
                        />
                      </td>
                      <td>
                        <strong>{row.reference}</strong>
                        <small>
                          {
                            paymentTypes.find((type) => type.value === row.type)
                              ?.label
                          }
                        </small>
                      </td>
                      <td>{row.requester}</td>
                      <td className={styles.amount}>{money(row.amount)}</td>
                      <td>{date(row.updatedAt)}</td>
                      <td>{row.purpose}</td>
                      <td>
                        <span
                          className={financeStyles.masterStage}
                          data-stage={stage(row)}
                        >
                          {stageLabel(row)}
                        </span>
                        <small className={financeStyles.stageNote}>
                          {stageNote(row)}
                        </small>
                      </td>
                      <td>
                        <button
                          className={financeStyles.rowAction}
                          disabled={stage(row) === "VERIFICATION"}
                          onClick={() => {
                            setSelected([row.key]);
                            setOpenIndex(0);
                          }}
                          type="button"
                        >
                          {actionLabel(row)}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {visible.length === 0 && (
              <div className={styles.empty}>
                No pending Finance records match these filters.
              </div>
            )}
            <footer className={financeStyles.queueFooter}>
              <span>
                {visible.length} requests ·{" "}
                {money(visible.reduce((sum, row) => sum + row.amount, 0))}
              </span>
              <span>
                Select rows to process them together. Each step has its own bulk
                button.
              </span>
            </footer>
            <ListPagination
              currentPage={pagination.currentPage}
              firstRecord={pagination.firstRecord}
              lastRecord={pagination.lastRecord}
              onPageChange={pagination.setPage}
              onPageSizeChange={pagination.setPageSize}
              pageCount={pagination.pageCount}
              pageSize={pagination.pageSize}
              totalRecords={pagination.totalRecords}
            />
            {selectedRows.length > 0 && openIndex === null && (
              <footer className={financeStyles.selectionBar}>
                <span>
                  <b>{selectedRows.length} selected</b>
                  {money(
                    selectedRows.reduce((sum, row) => sum + row.amount, 0),
                  )}
                </span>
                <div>
                  <button onClick={() => setSelected([])} type="button">
                    Clear
                  </button>
                  {selectedRows.some((row) => stage(row) === "PROCESSING") && (
                    <button
                      onClick={() => {
                        setSelected(
                          selectedRows
                            .filter((row) => stage(row) === "PROCESSING")
                            .map((row) => row.key),
                        );
                        setOpenIndex(0);
                      }}
                      type="button"
                    >
                      Process (
                      {
                        selectedRows.filter(
                          (row) => stage(row) === "PROCESSING",
                        ).length
                      }
                      )
                    </button>
                  )}
                  {selectedRows.some(
                    (row) => stage(row) === "PROOF" && row.type !== "PV",
                  ) && (
                    <button
                      onClick={() => {
                        setSelected(
                          selectedRows
                            .filter(
                              (row) =>
                                stage(row) === "PROOF" && row.type !== "PV",
                            )
                            .map((row) => row.key),
                        );
                        setOpenIndex(0);
                      }}
                      type="button"
                    >
                      Upload proof (
                      {
                        selectedRows.filter(
                          (row) => stage(row) === "PROOF" && row.type !== "PV",
                        ).length
                      }
                      )
                    </button>
                  )}
                  {selectedRows.some(
                    (row) =>
                      row.type === "PV" && row.status === "APPROVED_IN_BANK",
                  ) && (
                    <button
                      onClick={() => {
                        setSelected(
                          selectedRows
                            .filter(
                              (row) =>
                                row.type === "PV" &&
                                row.status === "APPROVED_IN_BANK",
                            )
                            .map((row) => row.key),
                        );
                        setOpenIndex(0);
                      }}
                      type="button"
                    >
                      Generate PV (
                      {
                        selectedRows.filter(
                          (row) =>
                            row.type === "PV" &&
                            row.status === "APPROVED_IN_BANK",
                        ).length
                      }
                      )
                    </button>
                  )}
                  {selectedRows.some(
                    (row) =>
                      row.type === "PV" &&
                      row.status === "PENDING_FINANCE_VERIFICATION",
                  ) && (
                    <button
                      onClick={() => {
                        setSelected(
                          selectedRows
                            .filter(
                              (row) =>
                                row.type === "PV" &&
                                row.status === "PENDING_FINANCE_VERIFICATION",
                            )
                            .map((row) => row.key),
                        );
                        setOpenIndex(0);
                      }}
                      type="button"
                    >
                      Review signed PV (
                      {
                        selectedRows.filter(
                          (row) =>
                            row.type === "PV" &&
                            row.status === "PENDING_FINANCE_VERIFICATION",
                        ).length
                      }
                      )
                    </button>
                  )}
                  {selectedRows.some(
                    (row) => stage(row) === "RECONCILIATION",
                  ) && (
                    <button
                      onClick={() => {
                        setSelected(
                          selectedRows
                            .filter((row) => stage(row) === "RECONCILIATION")
                            .map((row) => row.key),
                        );
                        setOpenIndex(0);
                      }}
                      type="button"
                    >
                      Reconcile (
                      {
                        selectedRows.filter(
                          (row) => stage(row) === "RECONCILIATION",
                        ).length
                      }
                      )
                    </button>
                  )}
                </div>
              </footer>
            )}
          </section>
        </>
      )}
      {actionsOnly && error && <p role="alert">{error}</p>}
      {actionsOnly &&
        !reviewLoading &&
        !reviewError &&
        !directReviewKey &&
        openIndex !== null &&
        !openRow &&
        !loading &&
        !vouchersLoading && (
          <section role="status">
            <p>
              This selected request no longer has an available Finance action.
            </p>
            <button
              type="button"
              disabled={openIndex === 0}
              onClick={() =>
                setOpenIndex((value) => Math.max(0, (value ?? 0) - 1))
              }
            >
              Previous selected
            </button>
            <button
              type="button"
              disabled={openIndex >= selected.length - 1}
              onClick={() =>
                setOpenIndex((value) =>
                  Math.min(selected.length - 1, (value ?? 0) + 1),
                )
              }
            >
              Next selected
            </button>
            <button type="button" onClick={closeReview}>
              Close review
            </button>
          </section>
        )}
      {actionsOnly &&
        !reviewLoading &&
        !reviewError &&
        directReviewKey &&
        !openRow &&
        !loading &&
        !vouchersLoading && (
          <p role="status">
            This request no longer has an available Finance action. Refresh the
            overview.
            <button type="button" onClick={closeReview}>
              Dismiss
            </button>
          </p>
        )}
      {bankSteps && (
        <FinancePaymentMethodDialog
          items={bankSteps}
          onClose={() => setBankSteps(null)}
          onContinue={continueToSlack}
          onReserve={reserveGroup}
          initialGroup={resumeGroup ?? undefined}
          onCancelGroup={async (id) => {
            await saveFinanceBankGroup({ action: "cancel", id });
          }}
        />
      )}
      {slackModalOpen && (
        <FinanceSlackSendDialog
          items={
            slackGroup?.items ??
            waitingForDirectorRows.map((row) => ({
              key: row.key,
              type: row.type,
              reference: row.reference,
              requester: row.requester,
              projectName: row.projectName,
              purpose: row.purpose,
              amount: row.amount,
            }))
          }
          financeId={account.id}
          initialIncludedKeys={slackGroup?.keys}
          fixedSelection={slackGroup?.fixed}
          startInReview={slackGroup?.fixed}
          batchId={slackGroup?.batchId}
          onClose={() => {
            setSlackModalOpen(false);
            setSlackGroup(null);
          }}
          onSent={() => {
            setSlackSent(true);
            publishFinanceFeedback({ tone: "success", title: "Payment list sent on Slack.", detail: "The selected Director list was sent. Bank approval remains a separate step." });
            setSlackModalOpen(false);
            window.dispatchEvent(new Event("estuary:finance-queue-changed"));
          }}
        />
      )}
      {(reviewLoading || reviewError) && (
        <div className={financeStyles.overlay} role="presentation">
          <section
            className={financeStyles.modal}
            role="dialog"
            aria-modal="true"
            aria-label="Finance payment review"
            aria-busy={reviewLoading}
            data-finance-review
          >
            <div
              className={loadingStyles.recordState}
              data-loading={reviewLoading || undefined}
            >
              <button
                className={loadingStyles.recordStateClose}
                type="button"
                aria-label="Close"
                onClick={closeReview}
              >
                ×
              </button>
              {reviewLoading && (
                <span
                  className={loadingStyles.recordSpinner}
                  aria-hidden="true"
                />
              )}
              <div
                className={loadingStyles.recordStateContent}
                role={reviewError ? "alert" : "status"}
              >
                <h1>
                  {reviewError
                    ? "Unable to open payment"
                    : `Loading ${requestedKeys.length > 1 ? "selected payments" : (paymentTypes.find((type) => type.value === requestedKeys[0]?.split(":")[0])?.label ?? "payment")}`}
                </h1>
                <p>{reviewError || "Reading the selected request details…"}</p>
              </div>
            </div>
            {reviewError && (
              <footer>
                <button
                  type="button"
                  onClick={() => {
                    const keys = [...requestedKeys];
                    window.dispatchEvent(
                      new CustomEvent("estuary:finance-review-request", {
                        detail: { keys },
                      }),
                    );
                  }}
                >
                  Try again
                </button>
                <button type="button" onClick={closeReview}>
                  Close review
                </button>
              </footer>
            )}
          </section>
        </div>
      )}
      {openRow && (
        <div className={financeStyles.overlay} role="presentation">
          <section
            aria-modal="true"
            className={financeStyles.modal}
            data-finance-review
            aria-label="Finance payment review"
            role="dialog"
          >
            <header className={financeStyles.reviewHeader}>
              <span
                className={`${reviewStyles.typeTile} ${
                  openRow.type === "PC"
                    ? reviewStyles.pettyCashTile
                    : openRow.type === "INV"
                      ? reviewStyles.invoiceTile
                      : openRow.type === "CA"
                        ? reviewStyles.cashAdvanceTile
                        : openRow.type === "TA"
                          ? reviewStyles.travelAllowanceTile
                          : openRow.type === "CL"
                            ? reviewStyles.claimTile
                            : ""
                }`}
              >
                {openRow.type}
              </span>
              <div className={reviewStyles.titleBlock}>
                <div>
                  <h2>{openRow.reference}</h2>
                  <span className={reviewStyles.statusBadge}>
                    {stageLabel(openRow)}
                  </span>
                </div>
                <p>
                  {paymentTypes.find((item) => item.value === openRow.type)
                    ?.label ?? openRow.type}
                  {" · "}
                  {openRow.purpose}
                  {" · Submitted by "}
                  {openRow.requester}, {date(openRow.updatedAt)}
                </p>
              </div>
              <span className={reviewStyles.position}>
                {(reviewIndex ?? 0) + 1} of {reviewRows.length}
              </span>
              <button aria-label="Close" onClick={closeReview} type="button">
                ×
              </button>
            </header>
            {openRow.type === "PV" && openRow.voucher ? (
              <FinanceProcessingPanel
                finance={account}
                onPreparePayment={
                  initialBankRows.some((row) => row.key === openRow.key)
                    ? (details) => preparePayment(openRow, details)
                    : undefined
                }
                key={openRow.voucher.id}
                onClose={closeReview}
                onUpdated={() => {
                  void refreshVouchers();
                  window.dispatchEvent(
                    new Event("estuary:finance-queue-changed"),
                  );
                }}
                voucher={openRow.voucher}
              />
            ) : (
              <div className={financeStyles.embeddedReview}>
                {openRow.type === "INV" && (
                  <InvoicePaymentFinanceReview
                    key={openRow.key}
                    onPreparePayment={
                      initialBankRows.some((row) => row.key === openRow.key)
                        ? (details) => preparePayment(openRow, details)
                        : undefined
                    }
                    embedded
                    initialRecord={
                      openRow.detail as InvoicePaymentRequestRecord
                    }
                    requestId={openRow.key.slice(4)}
                  />
                )}
                {openRow.type === "TA" && (
                  <TravelAllowanceFinanceReview
                    key={openRow.key}
                    onPreparePayment={
                      initialBankRows.some((row) => row.key === openRow.key)
                        ? (details) => preparePayment(openRow, details)
                        : undefined
                    }
                    embedded
                    initialRecord={openRow.detail as TravelAllowanceRecord}
                    requestId={openRow.key.slice(3)}
                  />
                )}
                {openRow.type === "CA" && (
                  <CashAdvanceFinanceReview
                    key={openRow.key}
                    onPreparePayment={
                      initialBankRows.some((row) => row.key === openRow.key)
                        ? (details) => preparePayment(openRow, details)
                        : undefined
                    }
                    embedded
                    id={openRow.key.slice(3)}
                    initialRecord={openRow.detail as CashAdvanceRecord}
                  />
                )}
                {openRow.type === "PC" && (
                  <PettyCashFinanceReview
                    key={openRow.key}
                    onPreparePayment={
                      initialBankRows.some((row) => row.key === openRow.key)
                        ? (details) => preparePayment(openRow, details)
                        : undefined
                    }
                    embedded
                    initialRecord={openRow.detail as PettyCashRecord}
                    requestId={openRow.key.slice(3)}
                  />
                )}
                {openRow.type === "CL" && (
                  <ClaimFinanceReview
                    key={openRow.key}
                    onPreparePayment={
                      initialBankRows.some((row) => row.key === openRow.key)
                        ? (details) => preparePayment(openRow, details)
                        : undefined
                    }
                    embedded
                    initialRecord={openRow.detail as ClaimRecord}
                    requestId={openRow.key.slice(3)}
                  />
                )}
              </div>
            )}
            <footer>
              {canShowBankSteps && (
                <span>
                  {
                    initialBankRows.filter(
                      (row) =>
                        preparedPayments[row.key]?.expectedUpdatedAt ===
                        row.updatedAt,
                    ).length
                  }{" "}
                  of {initialBankRows.length} details verified · payments still
                  pending
                </span>
              )}
              <button
                disabled={reviewIndex === 0}
                onClick={() =>
                  setOpenIndex((value) => Math.max(0, (value ?? 0) - 1))
                }
                type="button"
              >
                Previous
              </button>
              <button
                disabled={reviewIndex === reviewRows.length - 1}
                onClick={() =>
                  setOpenIndex((value) =>
                    Math.min(reviewRows.length - 1, (value ?? 0) + 1),
                  )
                }
                type="button"
              >
                Next
              </button>
              <button onClick={closeReview} type="button">
                Close
              </button>
            </footer>
          </section>
        </div>
      )}
    </Container>
  );
}
