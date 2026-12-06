"use client";

import { useEffect, useMemo, useState } from "react";

import { fetchInvoicePayments } from "@/data/payment-requests/invoice-payment/api";
import { fetchTravelAllowances } from "@/data/payment-requests/travel-allowance/api";
import { fetchCashAdvances } from "@/data/payment-requests/cash-advance/cash-advance-api";
import { fetchPettyCashRequests } from "@/data/payment-requests/petty-cash/api";
import { fetchClaimRequests } from "@/data/payment-requests/claims/api";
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
  if (value === "RECONCILIATION") return "Review reconciliation";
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

export function FinancePendingProcessing({
  overview = false,
}: { overview?: boolean } = {}) {
  const [overviewNow, setOverviewNow] = useState(() => Date.now());
  const [account] = useState<BetaAccount | null>(() => readBetaSession());
  const [records, setRecords] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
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
  const [slackSent, setSlackSent] = useState(false);
  const [slackSending, setSlackSending] = useState(false);
  const [slackError, setSlackError] = useState("");
  const {
    records: vouchers,
    isLoading: vouchersLoading,
    refresh: refreshVouchers,
  } = usePaymentVouchers();
  useEffect(() => {
    if (!overview) return;
    const timer = window.setInterval(() => setOverviewNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, [overview]);

  useEffect(() => {
    if (account?.role !== "finance") return;
    const open = (event: Event) => {
      const key = (event as CustomEvent<{ key?: string }>).detail?.key;
      if (!key || !/^(PV|INV|TA|CA|PC|CL):.+/.test(key)) return;
      setDirectReviewKey(key);
      setRefreshVersion((value) => value + 1);
    };
    window.addEventListener("estuary:finance-review-request", open);
    return () =>
      window.removeEventListener("estuary:finance-review-request", open);
  }, [account?.id, account?.role]);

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
        setRecords([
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
                  [...new Set(item.lines.map((line) => line.reason))].join(
                    ", ",
                  ) || "Travel allowance",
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
                  item.financeReviewerId === account.id),
            )
            .map(
              (item): Row => ({
                key: `PC:${item.id}`,
                type: "PC",
                reference: item.requestNumber,
                requester: item.requesterName,
                purpose:
                  item.notes?.trim() ||
                  [...new Set(item.lines.map((line) => line.details))].join(
                    ", ",
                  ) ||
                  "Petty Cash request",
                projectName:
                  [...new Set(item.lines.map((line) => line.division))].join(
                    ", ",
                  ) || (item.location === "PENANG" ? "Penang" : "Kuala Lumpur"),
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
                  [...new Set(item.lines.map((line) => line.details))].join(
                    ", ",
                  ) ||
                  "Claim request",
                projectName:
                  [...new Set(item.lines.map((line) => line.division))].join(
                    ", ",
                  ) || "—",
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
        ]);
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
        .map((item) => ({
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
          proofRecorded: Boolean(
            item.paymentProofFileName || item.receiptFileName,
          ),
          href: `/beta/finance?queue=processing&voucher=${encodeURIComponent(item.id)}`,
          voucher: item,
        })),
    [vouchers],
  );
  const allRows = useMemo(
    () => [...voucherRows, ...records],
    [records, voucherRows],
  );
  const queueRows = useMemo(() => {
    if (status === "PROOF_UPLOADED") {
      return allRows.filter((row) => stage(row) === "PROOF_UPLOADED");
    }
    return allRows.filter((row) => stage(row) !== "PROOF_UPLOADED");
  }, [allRows, status]);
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
    publishPendingQueueCount("finance", queueRows.length);
  }, [loading, queueRows.length, vouchersLoading]);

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
    () => queueRows.filter((row) => stage(row) === "VERIFICATION"),
    [queueRows],
  );
  useEffect(() => {
    if (account?.role !== "finance" || waitingForDirectorRows.length === 0) return;
    const timer = window.setInterval(() => {
      setRefreshVersion((current) => current + 1);
      void refreshVouchers();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [account?.role, refreshVouchers, waitingForDirectorRows.length]);
  const reviewRows = directReviewKey
    ? queueRows.filter((row) => row.key === directReviewKey)
    : selectedRows;
  const reviewIndex = directReviewKey ? 0 : openIndex;
  const openRow = reviewIndex === null ? undefined : reviewRows[reviewIndex];
  const nextUp = financeOverviewActionRows(queueRows);
  const closeReview = () => {
    setDirectReviewKey(null);
    setOpenIndex(null);
    setSelected([]);
    window.dispatchEvent(new Event("estuary:finance-queue-changed"));
    void refreshVouchers();
  };

  if (!account || account.role !== "finance")
    return (
      <main className={styles.state}>
        <h1>Finance access required</h1>
        <p>Sign in using a Finance account.</p>
      </main>
    );
  if (loading || vouchersLoading)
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
    <Container className={overview ? financeStyles.overviewPanel : styles.page}>
      {overview && (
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
      {!overview && (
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
            {slackSent && (
              <div className={financeStyles.slackSuccess} role="status">
                <i aria-hidden="true">✓</i>
                <span>
                  <strong>
                    Payment list sent to Maryam and Farid on Slack
                  </strong>{" "}
                  · they approve in Maybank2u Biz, then confirm Approved in
                  bank.
                </span>
              </div>
            )}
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
                disabled={waitingForDirectorRows.length === 0}
                onClick={() => setSlackModalOpen(true)}
                type="button"
              >
                {slackSent
                  ? `Send updated list (${waitingForDirectorRows.length})`
                  : `Send list to Slack (${waitingForDirectorRows.length})`}
              </button>
            </div>
            {error && <div className={styles.error}>{error}</div>}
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
      {slackModalOpen && (
        <div className={financeStyles.slackOverlay} role="presentation">
          <section
            aria-labelledby="send-payment-list-title"
            aria-modal="true"
            className={financeStyles.slackModal}
            role="dialog"
          >
            <header>
              <div>
                <span>Send to Director</span>
                <h2 id="send-payment-list-title">Send payment list on Slack</h2>
                <p>
                  The payment list PDF and bank decision buttons will be sent to Slack.
                </p>
              </div>
              <button
                aria-label="Close"
                onClick={() => setSlackModalOpen(false)}
                type="button"
              >
                ×
              </button>
            </header>
            <div className={financeStyles.slackRecipient}>
              <span>To</span>
              <strong># ArusSage</strong>
              <small>Directors: Maryam and Farid Iskandar</small>
            </div>
            <div className={financeStyles.slackPreview}>
              <span
                aria-hidden="true"
                className={financeStyles.slackBrandIcon}
              />
              <div className={financeStyles.slackPreviewBody}>
                <strong>
                  Estuary <small>Preview</small>
                </strong>
                <p>
                  I have {waitingForDirectorRows.length} payment
                  {waitingForDirectorRows.length === 1 ? "" : "s"} in M2U to
                  approve ·{" "}
                  {money(
                    waitingForDirectorRows.reduce(
                      (sum, row) => sum + row.amount,
                      0,
                    ),
                  )}
                </p>
                {[
                  ...new Set(waitingForDirectorRows.map((row) => row.type)),
                ].map((type) => (
                  <div key={type}>
                    <b>{type}</b>
                    {waitingForDirectorRows
                      .filter((row) => row.type === type)
                      .map((row) => (
                        <span key={row.key}>
                          • {row.reference} · {row.requester} ·{" "}
                          {money(row.amount)}
                        </span>
                      ))}
                  </div>
                ))}
                <small className={financeStyles.slackPdfChip}>
                  <b>PDF</b> Payment-list-{date(new Date().toISOString())}.pdf
                </small>
                <div
                  aria-label="Slack-only action preview"
                  className={financeStyles.slackPreviewActions}
                >
                  <button disabled type="button">
                    ✓ Approved in bank
                  </button>
                  <button disabled type="button">
                    Return to Finance
                  </button>
                </div>
              </div>
            </div>
            <footer>
              <button onClick={() => setSlackModalOpen(false)} type="button">
                Cancel
              </button>
              <button
                disabled={waitingForDirectorRows.length === 0 || slackSending}
                onClick={async () => {
                  setSlackSending(true);
                  setSlackError("");
                  try {
                    const response = await fetch(
                      "/api/v1/finance/payment-lists/slack",
                      {
                        body: JSON.stringify({
                          items: waitingForDirectorRows.map((row) => ({
                            amount: row.amount,
                            key: row.key,
                            projectName: row.projectName,
                            purpose: row.purpose,
                            reference: row.reference,
                            requester: row.requester,
                            type: row.type,
                          })),
                          financeId: account!.id,
                        }),
                        headers: { "Content-Type": "application/json" },
                        method: "POST",
                      },
                    );
                    const result = (await response.json()) as {
                      message?: string;
                      data?: { mode?: "mock" | "live" };
                    };
                    if (!response.ok) {
                      throw new Error(
                        result.message || "The payment list could not be sent.",
                      );
                    }
                    if (result.data?.mode !== "live") {
                      throw new Error("Slack is in mock mode. No message was sent.");
                    }
                    setSlackSent(true);
                    setSlackModalOpen(false);
                  } catch (sendError) {
                    setSlackError(
                      sendError instanceof Error
                        ? sendError.message
                        : "The payment list could not be sent.",
                    );
                  } finally {
                    setSlackSending(false);
                  }
                }}
                type="button"
              >
                {slackSending ? "Preparing PDF…" : "Send to Slack"}
              </button>
            </footer>
            {slackError && (
              <p className={financeStyles.slackSendError} role="alert">
                {slackError}
              </p>
            )}
          </section>
        </div>
      )}
      {openRow && (
        <div className={financeStyles.overlay} role="presentation">
          <section
            aria-modal="true"
            className={financeStyles.modal}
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
                key={`${openRow.voucher.id}-${openRow.voucher.updatedAt}`}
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
                    embedded
                    initialRecord={
                      openRow.detail as InvoicePaymentRequestRecord
                    }
                    requestId={openRow.key.slice(4)}
                  />
                )}
                {openRow.type === "TA" && (
                  <TravelAllowanceFinanceReview
                    embedded
                    initialRecord={openRow.detail as TravelAllowanceRecord}
                    requestId={openRow.key.slice(3)}
                  />
                )}
                {openRow.type === "CA" && (
                  <CashAdvanceFinanceReview
                    embedded
                    id={openRow.key.slice(3)}
                    initialRecord={openRow.detail as CashAdvanceRecord}
                  />
                )}
                {openRow.type === "PC" && (
                  <PettyCashFinanceReview
                    embedded
                    initialRecord={openRow.detail as PettyCashRecord}
                    requestId={openRow.key.slice(3)}
                  />
                )}
                {openRow.type === "CL" && (
                  <ClaimFinanceReview
                    embedded
                    initialRecord={openRow.detail as ClaimRecord}
                    requestId={openRow.key.slice(3)}
                  />
                )}
              </div>
            )}
            <footer>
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
                    Math.min(selectedRows.length - 1, (value ?? 0) + 1),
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
