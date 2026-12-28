"use client";
import { cashAdvanceCanReview } from "@/domain/payment-requests/cash-advance/policy";
import {
  invoiceCanReview,
  invoiceWorkflow,
} from "@/domain/payment-requests/invoice-payment/workflow";

import { claimReceiptLinks } from "@/domain/payment-requests/claims/receipts";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import {
  approveCashAdvanceByManager,
  fetchCashAdvances,
  returnCashAdvanceByManager,
} from "@/data/payment-requests/cash-advance/cash-advance-api";
import {
  fetchInvoicePayments,
  reviewInvoicePaymentByManager,
  returnInvoicePaymentByManager,
} from "@/data/payment-requests/invoice-payment/api";
import {
  approvePettyCashByManager,
  fetchPettyCashRequests,
} from "@/data/payment-requests/petty-cash/api";
import {
  approveClaimByManager,
  fetchClaimRequests,
  returnClaimByManager,
} from "@/data/payment-requests/claims/api";
import { usePaymentVouchers } from "@/features/payment-voucher/hooks/use-payment-vouchers";
import { markPaymentVoucherManagerViewed } from "@/data/payment-vouchers/payment-voucher-api";
import type { PaymentVoucherRecord } from "@/domain/payment-vouchers/types";
import type { PettyCashRecord } from "@/domain/payment-requests/petty-cash/types";
import type { InvoicePaymentRequestRecord } from "@/domain/payment-requests/invoice-payment/types";
import type { CashAdvanceRecord } from "@/domain/payment-requests/cash-advance/types";
import type { ClaimRecord } from "@/domain/payment-requests/claims/types";
import { publishPendingQueueCount } from "@/app/beta/sidebar-action-counts";
import { readBetaSession, type BetaAccount } from "@/lib/auth/beta-accounts";
import { useUserSignature } from "@/features/signatures/hooks/use-user-signature";
import { isProjectManagerAccount } from "@/features/administration/admin-settings";
import { DIVISION_SELECT_OPTIONS } from "@/shared/constants/payment-options";
import { PaymentVoucherReviewModal } from "@/features/payment-voucher/components/shared/payment-voucher-review-modal";
import { pettyCashCanReview } from "@/domain/payment-requests/petty-cash/policy";
import { PettyCashReviewModal } from "@/features/payment-request/components/petty-cash/shared/petty-cash-review-modal";
import { InvoicePaymentReviewModal } from "@/features/payment-request/components/invoice-payment/shared/invoice-payment-review-modal";
import { notifyDirectorInvoicePaymentApprovedByManager } from "@/features/payment-request/notifications/invoice-payment-notifications";
import { CashAdvanceReviewModal } from "@/features/payment-request/components/cash-advance/shared/cash-advance-review-modal";
import { ClaimReviewModal } from "@/features/payment-request/components/claims/claim-review-shared";
import {
  notifyClaimManagerApproved,
  notifyClaimReturned,
} from "@/features/payment-request/notifications/claim-notifications";
import {
  notifyCashAdvanceManagerApproved,
  notifyCashAdvanceReturned,
} from "@/features/payment-request/notifications/cash-advance-notifications";
import {
  ApprovalResultBanner,
  type ApprovalResult,
} from "@/features/payment-request/components/shared/approval-result-banner";

import styles from "./manager-pending-approvals.module.css";
import filterStyles from "./manager-pending-approvals-filter.module.css";

type PaymentType = "PV" | "PC" | "INV" | "CA" | "CL";
type ApprovalRow = {
  key: string;
  id: string;
  type: PaymentType;
  reference: string;
  requester: string;
  requesterRole?: string;
  programme: string;
  amount: number;
  submittedAt: string;
  status: string;
  stage: string;
  actionable: boolean;
  reviewed: boolean;
  details: Array<{ label: string; value: string }>;
  lines: Array<{ label: string; description: string; amount?: number }>;
  documents: Array<{ name: string; href: string; download?: string }>;
  href: string;
  voucher?: PaymentVoucherRecord;
  pettyCash?: PettyCashRecord;
  invoice?: InvoicePaymentRequestRecord;
  cashAdvance?: CashAdvanceRecord;
  claim?: ClaimRecord;
};

const tabs: Array<{ value: PaymentType; label: string; colour: string }> = [
  { value: "PV", label: "Payment Voucher", colour: "#2563eb" },
  { value: "PC", label: "Petty Cash", colour: "#ffffff" },
  { value: "INV", label: "Invoice Payment", colour: "#10b981" },
  { value: "CA", label: "Cash Advance", colour: "#e11d48" },
  { value: "CL", label: "Claims", colour: "#111827" },
];

function money(value: number) {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(value);
}

function date(value: string) {
  const parsed = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-MY", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
}

function monthLabel(value: string) {
  const parsed = new Date(`${value}-01T12:00:00`);
  return parsed.toLocaleDateString("en-MY", {
    month: "long",
    year: "numeric",
  });
}

function typeDetail(row: ApprovalRow) {
  const label =
    row.type === "CL"
      ? "Claim type"
      : row.type === "PC"
        ? "Location"
        : row.type === "INV"
          ? "Vendor"
          : row.type === "PV"
            ? "Division"
            : "Project";
  return (
    row.details.find((item) => item.label === label)?.value ?? row.programme
  );
}

function initialStatus() {
  return "APPROVAL_REQUIRED";
}

function requiresManagerApproval(row: ApprovalRow) {
  if (row.type === "PV") return false;
  if (row.type === "INV")
    return Boolean(
      row.invoice &&
      invoiceCanReview(
        row.invoice.status,
        "manager",
        invoiceWorkflow(row.invoice),
      ),
    );
  if (row.type === "CA")
    return Boolean(
      row.cashAdvance && cashAdvanceCanReview(row.cashAdvance, "manager"),
    );
  if (row.type === "PC")
    return Boolean(
      row.pettyCash && pettyCashCanReview(row.pettyCash, "manager"),
    );
  return row.type === "CL";
}

function paymentTypeSummary(rows: ApprovalRow[]) {
  const labels: Record<PaymentType, string> = {
    PV: "PV",
    PC: "Petty Cash",
    INV: "Invoices",
    CA: "CA",
    CL: "Claims",
  };
  return [...new Set(rows.map((row) => labels[row.type]))].join(", ");
}

function approvalDestination(row: ApprovalRow) {
  if (row.type === "INV" && row.invoice)
    return invoiceWorkflow(row.invoice).directorApprovalEnabled
      ? "Director"
      : "Finance";
  return row.type === "CA" || row.type === "PC" ? "Director" : "Finance";
}

export function ManagerPendingApprovals() {
  const [account] = useState<BetaAccount | null>(() => readBetaSession());
  const hasManagerAccess = Boolean(
    account &&
    (account.role === "manager" ||
      isProjectManagerAccount(account) ||
      /\b(?:project|operations) manager\b/i.test(account.position.trim())),
  );
  const { signature } = useUserSignature(account?.id);
  const [rows, setRows] = useState<ApprovalRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeType, setActiveType] = useState<PaymentType | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("APPROVAL_REQUIRED");
  const [claimTypeFilter, setClaimTypeFilter] = useState("ALL");
  const [month, setMonth] = useState("");
  const [sort, setSort] = useState<"OLDEST" | "NEWEST" | "AMOUNT_DESC">(
    "OLDEST",
  );
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [projectFilter, setProjectFilter] = useState("ALL");
  const [draftMonth, setDraftMonth] = useState("");
  const [draftSort, setDraftSort] = useState<typeof sort>("OLDEST");
  const [draftProject, setDraftProject] = useState("ALL");
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [reviewedKeys, setReviewedKeys] = useState<string[]>([]);
  const [reviewIndex, setReviewIndex] = useState<number | null>(null);
  const [standaloneReview, setStandaloneReview] = useState<ApprovalRow | null>(
    null,
  );
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showInvoiceReject, setShowInvoiceReject] = useState(false);
  const [invoiceRejectReason, setInvoiceRejectReason] = useState("");
  const [showCashReject, setShowCashReject] = useState(false);
  const [cashRejectReason, setCashRejectReason] = useState("");
  const [showClaimReject, setShowClaimReject] = useState(false);
  const [claimRejectReason, setClaimRejectReason] = useState("");
  const [actionResult, setActionResult] = useState<ApprovalResult | null>(null);
  const [deepLinkHandled, setDeepLinkHandled] = useState(false);
  const {
    records: vouchers,
    isLoading: vouchersLoading,
    refresh: refreshVouchers,
  } = usePaymentVouchers();

  useEffect(() => {
    const requestedType = new URLSearchParams(window.location.search).get(
      "type",
    ) as PaymentType | null;
    if (!requestedType || !tabs.some((tab) => tab.value === requestedType))
      return;
    setActiveType(requestedType);
    setStatusFilter(initialStatus());
    setClaimTypeFilter("ALL");
  }, []);

  useEffect(() => {
    if (!account || !hasManagerAccess) return;
    let cancelled = false;
    Promise.all([
      fetchInvoicePayments({
        role: "manager",
        userId: account.id,
      }),
      fetchCashAdvances({
        role: "manager",
        userId: account.id,
      }),
      fetchPettyCashRequests({
        role: "manager",
        userId: account.id,
      }),
      fetchClaimRequests({ role: "manager", userId: account.id }),
    ])
      .then(([invoices, cash, petty, claims]) => {
        if (cancelled) return;
        const next: ApprovalRow[] = [
          ...invoices
            .filter(
              (record) =>
                record.managerApproverId === account.id &&
                record.status === "PENDING_MANAGER_REVIEW",
            )
            .map((record) => ({
              key: `INV:${record.id}`,
              id: record.id,
              type: "INV" as const,
              reference: record.requestNumber,
              requester: record.staffName,
              programme: record.projectName,
              amount: record.totalAmount,
              submittedAt: record.requestDate,
              status: record.status,
              stage:
                record.status === "PENDING_MANAGER_REVIEW"
                  ? "Pending Manager Review"
                  : record.status === "PENDING_DIRECTOR_REVIEW"
                    ? "Pending Director Review"
                    : record.status.replaceAll("_", " "),
              actionable: record.status === "PENDING_MANAGER_REVIEW",
              reviewed: record.status !== "PENDING_MANAGER_REVIEW",
              details: [
                { label: "Vendor", value: record.vendorName },
                { label: "Purpose", value: record.purpose },
                { label: "Project", value: record.projectName },
                { label: "Payment portion", value: record.paymentPortion },
              ],
              lines: [
                {
                  label: record.vendorName,
                  description: record.purpose,
                  amount: record.totalAmount,
                },
              ],
              documents: record.supportingDocuments.map((document) => ({
                name: document.fileName,
                href: document.dataUrl,
                download: document.fileName,
              })),
              href: `/beta/project-manager/payment-requests/invoice-payments/${record.id}`,
              invoice: record,
            })),
          ...cash
            .filter(
              (record) =>
                record.managerApproverId === account.id &&
                record.status === "PENDING_MANAGER_APPROVAL",
            )
            .map((record) => ({
              key: `CA:${record.id}`,
              id: record.id,
              type: "CA" as const,
              reference: record.requestNumber,
              requester: record.requesterName,
              requesterRole: record.requesterPosition,
              programme: record.projectName,
              amount: record.totalAmount,
              submittedAt: record.requestDate,
              status: record.status,
              stage: "Manager approval",
              actionable: cashAdvanceCanReview(record, "manager"),
              reviewed: Boolean(record.managerApprovedAt),
              details: [
                { label: "Project", value: record.projectName },
                { label: "Purpose", value: record.purpose },
                { label: "Entries", value: String(record.lines.length) },
              ],
              lines: record.lines.map((line) => ({
                label: line.description,
                description: line.purpose,
                amount: line.amount,
              })),
              documents: record.supportingDocuments.map((document) => ({
                name: document.fileName,
                href: document.dataUrl,
                download: document.fileName,
              })),
              href: `/beta/project-manager/payment-requests/cash-advance/${encodeURIComponent(record.requestNumber)}`,
              cashAdvance: record,
            })),
          ...petty
            .filter(
              (record) =>
                record.managerApproverId === account.id ||
                record.financeReviewerId === account.id,
            )
            .map((record) => ({
              key: `PC:${record.id}`,
              id: record.id,
              type: "PC" as const,
              reference: record.requestNumber,
              requester: record.requesterName,
              requesterRole: record.requesterPosition,
              programme:
                record.location === "PENANG" ? "Penang" : "Kuala Lumpur",
              amount: record.totalAmount,
              submittedAt: record.requestDate,
              status: record.status,
              stage: pettyCashCanReview(record, "manager", account.id)
                ? "Manager approval"
                : "Notified",
              actionable: pettyCashCanReview(record, "manager", account.id),
              reviewed: Boolean(
                record.managerApprovedByIds?.includes(account.id),
              ),
              details: [
                {
                  label: "Location",
                  value:
                    record.location === "PENANG" ? "Penang" : "Kuala Lumpur",
                },
                { label: "Entries", value: String(record.lines.length) },
                { label: "Contact", value: record.requesterContact },
              ],
              lines: record.lines.map((line) => ({
                label: line.supplier,
                description: line.details,
                amount: line.amount,
              })),
              documents: record.lines
                .filter((line) => line.proofLink?.trim())
                .map((line, index) => ({
                  name: `${line.supplier || `Expense ${index + 1}`} proof`,
                  href: line.proofLink,
                })),
              href: `/beta/project-manager/payment-requests/petty-cash/${encodeURIComponent(record.requestNumber)}`,
              pettyCash: record,
            })),
          ...claims
            .filter(
              (record) =>
                record.managerApproverId === account.id &&
                record.status === "PENDING_MANAGER_APPROVAL",
            )
            .map((record) => ({
              key: `CL:${record.id}`,
              id: record.id,
              type: "CL" as const,
              reference: record.claimNumber,
              requester: record.requesterName,
              requesterRole: record.requesterPosition,
              programme: record.lines[0]?.division || "—",
              amount: record.totalAmount,
              submittedAt: record.claimDate,
              status: record.status,
              stage: "Pending Manager Approval",
              actionable: true,
              reviewed: false,
              details: [
                { label: "Claim type", value: record.claimType },
                { label: "Project", value: record.lines[0]?.division || "—" },
                {
                  label: "Purpose",
                  value: record.notes || record.lines[0]?.details || "—",
                },
                { label: "Entries", value: String(record.lines.length) },
              ],
              lines: record.lines.map((line) => ({
                label: line.supplier || `${line.from} to ${line.to}`,
                description: line.details,
                amount: line.amount,
              })),
              documents: record.lines.flatMap((line) =>
                claimReceiptLinks(line, account.id),
              ),
              href: `/beta/project-manager/payment-requests/claims/${encodeURIComponent(record.claimNumber)}`,
              claim: record,
            })),
        ];
        setRows(next);
      })
      .catch((caught) =>
        setError(
          caught instanceof Error
            ? caught.message
            : "Pending approvals could not be loaded.",
        ),
      )
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [account, hasManagerAccess]);

  const voucherRows = useMemo<ApprovalRow[]>(() => {
    if (!account) return [];
    return vouchers
      .filter(
        (voucher) =>
          voucher.projectManagerId === account.id &&
          voucher.status === "APPROVED_FOR_PAYMENT",
      )
      .map((voucher) => ({
        key: `PV:${voucher.id}`,
        id: voucher.id,
        type: "PV",
        reference: voucher.voucherNumber,
        requester: voucher.recipientName,
        programme: voucher.division,
        amount: voucher.amount,
        submittedAt: voucher.createdAt,
        status: voucher.status,
        stage: voucher.projectManagerViewedAt ? "Viewed" : "Preview",
        actionable: !voucher.projectManagerViewedAt,
        reviewed: Boolean(voucher.projectManagerViewedAt),
        details: [
          { label: "PV date", value: date(voucher.pvDate) },
          { label: "Division", value: voucher.division },
          { label: "Recipient email", value: voucher.recipientEmail },
          { label: "Recipient reference", value: voucher.recipientReference },
          { label: "Payment method", value: voucher.paymentMethod },
          { label: "Purpose", value: voucher.purpose },
        ],
        lines: voucher.lines.map((line) => ({
          label: line.accountCode,
          description: line.description,
          amount: line.quantity * line.unitAmount + line.taxAmount,
        })),
        documents: [],
        href: "/beta/project-manager/payment-vouchers",
        voucher,
      }));
  }, [account, vouchers]);

  const allRows = useMemo(
    () =>
      [...voucherRows, ...rows].filter(
        (row) => row.actionable && requiresManagerApproval(row),
      ),
    [rows, voucherRows],
  );
  useEffect(() => {
    const sessionRole = readBetaSession()?.role;
    if (!sessionRole || loading || vouchersLoading) return;
    publishPendingQueueCount(sessionRole, allRows.length);
  }, [allRows.length, loading, vouchersLoading]);

  useEffect(() => {
    if (deepLinkHandled || allRows.length === 0) return;
    const requestedRecord = new URLSearchParams(window.location.search).get(
      "request",
    );
    if (!requestedRecord) {
      setDeepLinkHandled(true);
      return;
    }
    const row = allRows.find(
      (item) =>
        item.id === requestedRecord || item.reference === requestedRecord,
    );
    if (!row) return;
    setActiveType(row.type);
    setStatusFilter(initialStatus());
    setStandaloneReview(row);
    setDeepLinkHandled(true);
  }, [allRows, deepLinkHandled]);
  const counts = useMemo(
    () =>
      Object.fromEntries(
        tabs.map((tab) => [
          tab.value,
          allRows.filter((row) => row.type === tab.value).length,
        ]),
      ),
    [allRows],
  );
  const approvalRows = allRows.filter(requiresManagerApproval);
  const detailFilter = `${claimTypeFilter}\u0000${projectFilter}`;
  const projectOptions = useMemo(
    () =>
      [
        ...new Set(
          [
            ...DIVISION_SELECT_OPTIONS.map((option) => option.value),
            ...allRows.map((row) => row.programme.trim()),
          ].filter(Boolean),
        ),
      ].sort(),
    [allRows],
  );
  const monthOptions = useMemo(
    () =>
      [...new Set(allRows.map((row) => row.submittedAt.slice(0, 7)))].sort(
        (left, right) => right.localeCompare(left),
      ),
    [allRows],
  );
  const visible = useMemo(() => {
    const [selectedClaimType, selectedProject] = detailFilter.split("\u0000");
    const query = search.trim().toLowerCase();
    const matchesStatus = (row: ApprovalRow) => {
      if (statusFilter === "ALL_PENDING") return true;
      return statusFilter === "APPROVAL_REQUIRED"
        ? requiresManagerApproval(row)
        : !requiresManagerApproval(row);
    };
    return allRows
      .filter(
        (row) =>
          (activeType === "ALL" || row.type === activeType) &&
          matchesStatus(row) &&
          (row.type !== "CL" ||
            selectedClaimType === "ALL" ||
            typeDetail(row) === selectedClaimType) &&
          (!month || row.submittedAt.startsWith(month)) &&
          (selectedProject === "ALL" || row.programme === selectedProject) &&
          (!query ||
            [
              row.reference,
              row.requester,
              row.programme,
              typeDetail(row),
              ...row.details.map((item) => item.value),
            ].some((value) => value.toLowerCase().includes(query))),
      )
      .sort((a, b) =>
        sort === "AMOUNT_DESC"
          ? b.amount - a.amount
          : sort === "NEWEST"
            ? b.submittedAt.localeCompare(a.submittedAt)
            : a.submittedAt.localeCompare(b.submittedAt),
      );
  }, [activeType, allRows, detailFilter, month, search, sort, statusFilter]);
  const pageCount = Math.max(1, Math.ceil(visible.length / rowsPerPage));
  const currentPage = Math.min(page, pageCount);
  const paginatedRows = visible.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage,
  );
  const selectableRows = paginatedRows.filter(
    (row) => row.type !== "PV" && row.actionable,
  );
  const allVisibleSelected =
    selectableRows.length > 0 &&
    selectableRows.every((row) => selectedKeys.includes(row.key));
  const selected = allRows.filter((row) => selectedKeys.includes(row.key));
  const reviewedCount = selected.filter((row) =>
    reviewedKeys.includes(row.key),
  ).length;
  const selectedRequiresSignature = selected.some((row) => row.type === "CA");
  const activeReview =
    standaloneReview ??
    (reviewIndex === null ? null : (selected[reviewIndex] ?? null));
  const standaloneIndex = standaloneReview
    ? visible.findIndex((row) => row.key === standaloneReview.key)
    : -1;
  const totalSelected = selected.reduce((sum, row) => sum + row.amount, 0);

  function toggle(row: ApprovalRow) {
    if (row.type === "PV") return;
    setSelectedKeys((current) =>
      current.includes(row.key)
        ? current.filter((key) => key !== row.key)
        : [...current, row.key],
    );
    setReviewedKeys((current) => current.filter((key) => key !== row.key));
    setConfirmed(false);
  }

  function toggleVisibleRows() {
    const pageKeys = selectableRows.map((row) => row.key);
    setSelectedKeys((current) =>
      allVisibleSelected
        ? current.filter((key) => !pageKeys.includes(key))
        : [...new Set([...current, ...pageKeys])],
    );
    setReviewedKeys((current) =>
      current.filter((key) => !pageKeys.includes(key)),
    );
    setConfirmed(false);
  }

  async function markReviewed() {
    if (!activeReview) return;
    setActionResult(null); setError("");
    if (activeReview.type === "PV") {
      if (!account) return;
      setSaving(true);
      try {
        await markPaymentVoucherManagerViewed(activeReview.id, account.id);
        await refreshVouchers();
        setActionResult({
          tone: "success",
          title: `${activeReview.reference} marked as reviewed`,
          detail: "Your action has been recorded.",
        });
        setStandaloneReview(null);
      } catch (caught) {
        setError(
          caught instanceof Error
            ? caught.message
            : "The Payment Voucher could not be marked as reviewed.",
        );
      } finally {
        setSaving(false);
      }
      return;
    }
    if (activeReview.type === "PC" && activeReview.pettyCash) {
      if (!account) return;
      setSaving(true);
      try {
        await approvePettyCashByManager(activeReview.id, account.id);
        setRows((current) =>
          current.map((row) =>
            row.key === activeReview.key
              ? { ...row, reviewed: true, actionable: false, stage: "Viewed" }
              : row,
          ),
        );
        setActionResult({
          tone: "success",
          title: `${activeReview.reference} marked as seen`,
          detail: "Your action has been recorded.",
        });
        setStandaloneReview(null);
      } catch (caught) {
        setError(
          caught instanceof Error
            ? caught.message
            : "The Petty Cash request could not be marked as seen.",
        );
      } finally {
        setSaving(false);
      }
      return;
    }
    if (standaloneReview) {
      setSelectedKeys([activeReview.key]);
      setReviewedKeys([activeReview.key]);
      setStandaloneReview(null);
      setShowConfirmation(true);
      return;
    }
    setReviewedKeys((current) =>
      current.includes(activeReview.key)
        ? current
        : [...current, activeReview.key],
    );
    if (reviewIndex !== null && reviewIndex < selected.length - 1)
      setReviewIndex(reviewIndex + 1);
    else setReviewIndex(null);
  }

  async function approveSelected() {
    if (
      !account ||
      reviewedCount !== selected.length ||
      !confirmed ||
      (selectedRequiresSignature && !signature)
    )
      return;
    setSaving(true);
    setError("");
    setActionResult(null);
    const succeeded: string[] = [];
    const failures: string[] = [];
    for (const row of selected) {
      try {
        if (row.type === "INV") {
          const updated = await reviewInvoicePaymentByManager(
            row.id,
            account.id,
          );
          notifyDirectorInvoicePaymentApprovedByManager(updated, account);
        }
        if (row.type === "CA") {
          if (!signature) throw new Error("An active signature is required.");
          await approveCashAdvanceByManager(row.id, account.id, signature.id);
        }
        if (row.type === "PC")
          await approvePettyCashByManager(row.id, account.id);
        if (row.type === "CL") {
          const updated = await approveClaimByManager(row.id, account.id);
          notifyClaimManagerApproved(updated, account);
        }
        succeeded.push(row.key);
      } catch (error) {
        failures.push(
          error instanceof Error
            ? `${row.reference}: ${error.message}`
            : `${row.reference}: could not be updated.`,
        );
      }
    }
    setRows((current) => current.filter((row) => !succeeded.includes(row.key)));
    setSelectedKeys((current) =>
      current.filter((key) => !succeeded.includes(key)),
    );
    setReviewedKeys((current) =>
      current.filter((key) => !succeeded.includes(key)),
    );
    setShowConfirmation(false);
    setConfirmed(false);
    setSaving(false);
    setActionResult({
      tone:
        failures.length === 0
          ? "success"
          : succeeded.length > 0
            ? "warning"
            : "error",
      title:
        failures.length === 0
          ? `${succeeded.length} ${succeeded.length === 1 ? "request" : "requests"} approved successfully`
          : `${succeeded.length} approved; ${failures.length} could not be processed`,
      detail:
        failures.length === 0
          ? "Completed requests were forwarded to their next workflow stage."
          : "Successful actions were saved. The remaining requests are still selected so you can retry.",
    });
    setError(failures.length > 0 ? failures.join(" ") : "");
  }

  async function actOnInvoice(action: "approve" | "reject") {
    if (!account || !activeReview?.invoice) return;
    setActionResult(null);
    if (action === "reject" && invoiceRejectReason.trim().length < 5) {
      setError("Enter a rejection reason of at least five characters.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      if (action === "approve") {
        const updated = await reviewInvoicePaymentByManager(
          activeReview.id,
          account.id,
        );
        notifyDirectorInvoicePaymentApprovedByManager(updated, account);
      } else
        await returnInvoicePaymentByManager(
          activeReview.id,
          account.id,
          invoiceRejectReason.trim(),
        );
      const completedKey = activeReview.key;
      setRows((current) => current.filter((row) => row.key !== completedKey));
      setSelectedKeys((current) =>
        current.filter((key) => key !== completedKey),
      );
      setStandaloneReview(null);
      setReviewIndex(null);
      setShowInvoiceReject(false);
      setInvoiceRejectReason("");
      setActionResult({
        tone: action === "approve" ? "success" : "error",
        title: `${activeReview.reference} ${action === "approve" ? "approved" : "rejected"} successfully`,
        detail: `${money(activeReview.amount)}. ${action === "approve" ? "The request was sent to the Director for approval." : "The request is closed. The requester must submit a new form."}`,
      });
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The Invoice Payment could not be updated.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function actOnCashAdvance(action: "approve" | "reject") {
    if (!account || !activeReview?.cashAdvance) return;
    setActionResult(null);
    if (action === "approve" && !signature) {
      setError("Upload your signature in Settings before approving.");
      return;
    }
    if (action === "reject" && !cashRejectReason.trim()) {
      setError("Enter a rejection reason; this request will be closed.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      if (action === "approve") {
        const updated = await approveCashAdvanceByManager(
          activeReview.id,
          account.id,
          signature!.id,
        );
        notifyCashAdvanceManagerApproved(updated, account);
      } else {
        const updated = await returnCashAdvanceByManager(
          activeReview.id,
          account.id,
          cashRejectReason.trim(),
        );
        notifyCashAdvanceReturned(updated, account, "Manager");
      }
      const completedKey = activeReview.key;
      setRows((current) => current.filter((row) => row.key !== completedKey));
      setSelectedKeys((current) =>
        current.filter((key) => key !== completedKey),
      );
      setStandaloneReview(null);
      setReviewIndex(null);
      setShowCashReject(false);
      setCashRejectReason("");
      setActionResult({
        tone: action === "approve" ? "success" : "error",
        title: `${activeReview.reference} ${action === "approve" ? "approved" : "rejected"} successfully`,
        detail: `${money(activeReview.amount)}. ${action === "approve" ? "The request was forwarded to the Director." : "The request is closed. The requester must submit a new form."}`,
      });
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The Cash Advance could not be updated.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function actOnClaim(action: "approve" | "reject") {
    if (!account || !activeReview?.claim) return;
    setActionResult(null);
    if (action === "reject" && !claimRejectReason.trim()) {
      setError("Enter a rejection reason; this request will be closed.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const updated =
        action === "approve"
          ? await approveClaimByManager(activeReview.id, account.id)
          : await returnClaimByManager(
            activeReview.id,
            account.id,
            claimRejectReason.trim(),
          );
      if (action === "approve") notifyClaimManagerApproved(updated, account);
      else notifyClaimReturned(updated, account, "Manager");
      const completedKey = activeReview.key;
      setRows((current) => current.filter((row) => row.key !== completedKey));
      setSelectedKeys((current) =>
        current.filter((key) => key !== completedKey),
      );
      setStandaloneReview(null);
      setReviewIndex(null);
      setShowClaimReject(false);
      setClaimRejectReason("");
      setActionResult({
        tone: action === "approve" ? "success" : "error",
        title: `${activeReview.reference} ${action === "approve" ? "approved" : "rejected"} successfully`,
        detail: `${money(activeReview.amount)}. ${action === "approve" ? "The request was sent to Finance and the Director was notified." : "The request is closed. The requester must submit a new form."}`,
      });
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The Claim could not be updated.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (!account || !hasManagerAccess)
    return (
      <main className={styles.state}>
        <h1>Manager access required</h1>
        <p>Sign in using a Manager account.</p>
      </main>
    );
  if (loading || vouchersLoading)
    return (
      <main className={styles.state}>
        <h1>Loading pending approvals</h1>
        <p>Combining your assigned payment requests…</p>
      </main>
    );

  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <div>
          <p>Manager · Pending approvals</p>
          <h1>Pending approvals</h1>
          <span>
            Requests that require your approval across all payment types.
          </span>
        </div>
        <section className={styles.queueStats} aria-label="Queue filters">
          <button
            aria-pressed={statusFilter === "APPROVAL_REQUIRED"}
            data-tone="approval"
            onClick={() => {
              setStatusFilter("APPROVAL_REQUIRED");
              setSelectedKeys([]);
              setReviewedKeys([]);
              setPage(1);
            }}
            type="button"
          >
            <span>
              <small>Needs your approval</small>
              <strong>{approvalRows.length}</strong>
              <em>
                {money(approvalRows.reduce((sum, row) => sum + row.amount, 0))}
                {approvalRows.length > 0
                  ? ` · ${paymentTypeSummary(approvalRows)}`
                  : " · No requests waiting"}
              </em>
            </span>
            <i aria-hidden="true" />
          </button>
        </section>
      </header>
      <section className={styles.queue}>
        <header>
          <div>
            <p>Approval queue</p>
            <h2>Requests waiting for your approval</h2>
            <small>
              Invoices, Claims and Cash Advances need your approval. Approved
              requests continue to their next workflow stage.
            </small>
          </div>
          <span>Oldest first</span>
        </header>
        <div className={filterStyles.compactPanel}>
          <div className={filterStyles.compactFields}>
            <label>
              <span className={filterStyles.srOnly}>Search</span>
              <input
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search reference, requester or purpose..."
                type="search"
                value={search}
              />
            </label>
            <label>
              <span className={filterStyles.srOnly}>Payment type</span>
              <select
                onChange={(event) =>
                  setActiveType(event.target.value as PaymentType | "ALL")
                }
                value={activeType}
              >
                <option value="ALL">All payment types</option>
                {tabs.map((tab) => (
                  <option key={tab.value} value={tab.value}>
                    {tab.label} ({counts[tab.value] ?? 0})
                  </option>
                ))}
              </select>
            </label>
            <button
              aria-expanded={showMoreFilters}
              className={filterStyles.moreButton}
              onClick={() => {
                if (showMoreFilters) {
                  setShowMoreFilters(false);
                  return;
                }
                setDraftMonth(month);
                setDraftSort(sort);
                setDraftProject(projectFilter);
                setShowMoreFilters(true);
              }}
              type="button"
            >
              <span aria-hidden="true">☷</span> More filters
            </button>
          </div>
          {showMoreFilters && (
            <div
              className={filterStyles.filterBackdrop}
              onMouseDown={(event) => {
                if (event.currentTarget === event.target)
                  setShowMoreFilters(false);
              }}
              role="presentation"
            >
              <section
                aria-labelledby="manager-more-filters-title"
                aria-modal="true"
                className={filterStyles.filterModal}
                role="dialog"
              >
                <h3 id="manager-more-filters-title">More filters</h3>
                <div className={filterStyles.modalFields}>
                  <label>
                    <span>Submitted month</span>
                    <select
                      onChange={(event) => setDraftMonth(event.target.value)}
                      value={draftMonth}
                    >
                      <option value="">Any month</option>
                      {monthOptions.map((option) => (
                        <option key={option} value={option}>
                          {monthLabel(option)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>Sort by</span>
                    <select
                      onChange={(event) =>
                        setDraftSort(event.target.value as typeof sort)
                      }
                      value={draftSort}
                    >
                      <option value="OLDEST">Oldest first</option>
                      <option value="NEWEST">Newest first</option>
                      <option value="AMOUNT_DESC">Highest amount</option>
                    </select>
                  </label>
                  <label className={filterStyles.projectField}>
                    <span>Project Name</span>
                    <select
                      onChange={(event) => setDraftProject(event.target.value)}
                      value={draftProject}
                    >
                      <option value="ALL">All projects</option>
                      {projectOptions.map((project) => (
                        <option key={project} value={project}>
                          {project}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <footer className={filterStyles.filterActions}>
                  <button
                    onClick={() => {
                      setDraftMonth("");
                      setDraftSort("OLDEST");
                      setDraftProject("ALL");
                    }}
                    type="button"
                  >
                    Clear filters
                  </button>
                  <button
                    onClick={() => {
                      setMonth(draftMonth);
                      setSort(draftSort);
                      setProjectFilter(draftProject);
                      setPage(1);
                      setShowMoreFilters(false);
                    }}
                    type="button"
                  >
                    Show results
                  </button>
                </footer>
              </section>
            </div>
          )}
        </div>
        {(actionResult || error) && (
          <div className={styles.actionFeedback}>
            <ApprovalResultBanner variant="inline"
              result={actionResult ? { ...actionResult, detail: [actionResult.detail, error].filter(Boolean).join(" ") }
                : { tone: "error", title: "Unable to update the queue.", detail: error }}
              onDismiss={() => { setActionResult(null); setError(""); }} />
          </div>
        )}
        <div className={styles.tableWrap}>
          <table>
            <thead>
              <tr>
                <th>
                  <input
                    aria-label="Select all eligible requests on this page"
                    checked={allVisibleSelected}
                    onChange={toggleVisibleRows}
                    type="checkbox"
                  />
                </th>
                <th>Reference</th>
                <th>Requester</th>
                <th>Amount</th>
                <th>Submitted</th>
                <th>Purpose</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {paginatedRows.map((row) => (
                <tr
                  data-selected={selectedKeys.includes(row.key)}
                  key={row.key}
                >
                  <td>
                    <input
                      aria-label={`Select ${row.reference}`}
                      checked={selectedKeys.includes(row.key)}
                      disabled={row.type === "PV" || !row.actionable}
                      onChange={() => toggle(row)}
                      type="checkbox"
                    />
                  </td>
                  <td>
                    <strong>{row.reference}</strong>
                    <small className={styles.referenceContext}>
                      {`You approve → ${approvalDestination(row)}`}
                    </small>
                  </td>
                  <td>{row.requester}</td>
                  <td className={styles.amount}>{money(row.amount)}</td>
                  <td>{date(row.submittedAt)}</td>
                  <td>
                    {row.details.find((item) => item.label === "Purpose")
                      ?.value ?? typeDetail(row)}
                  </td>
                  <td>
                    <button
                      onClick={() => setStandaloneReview(row)}
                      type="button"
                    >
                      Review
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {visible.length === 0 && (
          <div className={styles.empty}>
            No pending records match these filters.
          </div>
        )}
        {selected.length > 0 && (
          <footer className={filterStyles.selectionFooter}>
            <span>
              <b>{selected.length} selected</b> {money(totalSelected)}
            </span>
            <div>
              <button
                onClick={() => {
                  setSelectedKeys([]);
                  setReviewedKeys([]);
                }}
                type="button"
              >
                Clear
              </button>
              <button onClick={() => setShowConfirmation(true)} type="button">
                Review selected ({selected.length})
              </button>
            </div>
          </footer>
        )}
        <footer className={styles.pagination}>
          <span>
            Showing{" "}
            {visible.length === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1}–
            {Math.min(currentPage * rowsPerPage, visible.length)} of{" "}
            {visible.length} pending requests
          </span>
          <label>
            Rows per page
            <select
              onChange={(event) => setRowsPerPage(Number(event.target.value))}
              value={rowsPerPage}
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
            </select>
          </label>
          <nav aria-label="Pending approval pages">
            <button
              disabled={currentPage === 1}
              onClick={() => setPage(1)}
              type="button"
            >
              «
            </button>
            <button
              disabled={currentPage === 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              type="button"
            >
              ‹
            </button>
            <b>{currentPage}</b>
            <button
              disabled={currentPage === pageCount}
              onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
              type="button"
            >
              ›
            </button>
            <button
              disabled={currentPage === pageCount}
              onClick={() => setPage(pageCount)}
              type="button"
            >
              »
            </button>
          </nav>
        </footer>
      </section>

      {showConfirmation && (
        <div className={styles.backdrop} role="presentation">
          <section
            className={styles.confirmModal}
            role="dialog"
            aria-modal="true"
          >
            <header>
              <div>
                <p>Approval confirmation</p>
                <h2>Approve {selected.length} selected requests</h2>
                <span>
                  Review every selected request before forwarding it to the next
                  workflow stage.
                </span>
              </div>
              <button
                aria-label="Close"
                onClick={() => setShowConfirmation(false)}
                type="button"
              >
                ×
              </button>
            </header>
            <div className={styles.progress}>
              <span>
                Reviewed {reviewedCount} of {selected.length}
              </span>
              <i>
                <b
                  style={{
                    width: `${selected.length ? (reviewedCount / selected.length) * 100 : 0}%`,
                  }}
                />
              </i>
            </div>
            <ul>
              {selected.map((row, index) => (
                <li key={row.key}>
                  <div>
                    <strong>{row.reference}</strong>
                    <span>
                      {row.requester} ·{" "}
                      {tabs.find((tab) => tab.value === row.type)?.label}
                    </span>
                  </div>
                  <b>{money(row.amount)}</b>
                  <em>
                    {reviewedKeys.includes(row.key)
                      ? "Reviewed"
                      : "Not reviewed"}
                  </em>
                  {!reviewedKeys.includes(row.key) && (
                    <button
                      className={filterStyles.openButton}
                      onClick={() => setReviewIndex(index)}
                      type="button"
                    >
                      Open
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <div className={filterStyles.confirmTotal}>
              <span>Total selected amount</span>
              <strong>{money(totalSelected)}</strong>
            </div>
            {selectedRequiresSignature && !signature && (
              <section
                className={filterStyles.signatureRequiredCard}
                role="alert"
              >
                <p>
                  <i /> Action required
                </p>
                <h3>Upload your signature</h3>
                <span>
                  A Cash Advance approval needs your saved signature before it
                  can be forwarded to the Director.
                </span>
                <Link href="/beta/settings/signature">Go to Settings</Link>
              </section>
            )}
            <label className={styles.confirmCheck}>
              <input
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
                type="checkbox"
              />
              I confirm that I reviewed and approve the selected requests.
            </label>
            <footer>
              <button
                className={filterStyles.confirmButton}
                onClick={() => setShowConfirmation(false)}
                type="button"
              >
                Cancel
              </button>
              <button
                className={filterStyles.confirmButton}
                disabled={
                  !confirmed ||
                  reviewedCount !== selected.length ||
                  saving ||
                  (selectedRequiresSignature && !signature)
                }
                onClick={approveSelected}
                type="button"
              >
                {saving
                  ? "Approving…"
                  : `Approve and forward ${selected.length} selected`}
              </button>
            </footer>
          </section>
        </div>
      )}

      {activeReview?.voucher && (
        <PaymentVoucherReviewModal
          documents={activeReview.documents}
          error={error}
          mode="manager"
          nextDisabled={
            standaloneReview
              ? standaloneIndex >= visible.length - 1
              : reviewIndex === selected.length - 1
          }
          onClose={() => {
            setReviewIndex(null);
            setStandaloneReview(null);
          }}
          onMarkSeen={markReviewed}
          onNext={() =>
            standaloneReview
              ? setStandaloneReview(
                visible[Math.min(visible.length - 1, standaloneIndex + 1)] ??
                null,
              )
              : setReviewIndex((current) =>
                current === null
                  ? null
                  : Math.min(selected.length - 1, current + 1),
              )
          }
          onPrevious={() =>
            standaloneReview
              ? setStandaloneReview(
                visible[Math.max(0, standaloneIndex - 1)] ?? null,
              )
              : setReviewIndex((current) =>
                current === null ? null : Math.max(0, current - 1),
              )
          }
          position={`${standaloneReview ? standaloneIndex + 1 : (reviewIndex ?? 0) + 1
            } of ${standaloneReview ? visible.length : selected.length}`}
          previousDisabled={
            standaloneReview ? standaloneIndex <= 0 : reviewIndex === 0
          }
          saving={saving}
          voucher={activeReview.voucher}
        />
      )}

      {activeReview?.pettyCash && (
        <PettyCashReviewModal
          actorId={account?.id}
          onUpdated={(record) => {
            setRows((current) =>
              current.map((row) =>
                row.id === record.id
                  ? {
                    ...row,
                    pettyCash: record,
                    actionable: false,
                    reviewed: true,
                  }
                  : row,
              ),
            );
            setStandaloneReview((current) =>
              current?.id === record.id
                ? {
                  ...current,
                  pettyCash: record,
                  actionable: false,
                  reviewed: true,
                }
                : current,
            );
          }}
          error={error}
          mode="manager"
          nextDisabled={
            standaloneReview
              ? standaloneIndex >= visible.length - 1
              : reviewIndex === selected.length - 1
          }
          onClose={() => {
            setReviewIndex(null);
            setStandaloneReview(null);
          }}
          onMarkSeen={markReviewed}
          onNext={() =>
            standaloneReview
              ? setStandaloneReview(
                visible[Math.min(visible.length - 1, standaloneIndex + 1)] ??
                null,
              )
              : setReviewIndex((current) =>
                current === null
                  ? null
                  : Math.min(selected.length - 1, current + 1),
              )
          }
          onPrevious={() =>
            standaloneReview
              ? setStandaloneReview(
                visible[Math.max(0, standaloneIndex - 1)] ?? null,
              )
              : setReviewIndex((current) =>
                current === null ? null : Math.max(0, current - 1),
              )
          }
          position={`${standaloneReview ? standaloneIndex + 1 : (reviewIndex ?? 0) + 1} of ${standaloneReview ? visible.length : selected.length}`}
          previousDisabled={
            standaloneReview ? standaloneIndex <= 0 : reviewIndex === 0
          }
          record={activeReview.pettyCash}
          saving={saving}
        />
      )}

      {activeReview?.invoice && (
        <InvoicePaymentReviewModal
          error={error}
          mode="manager"
          nextDisabled={
            standaloneReview
              ? standaloneIndex >= visible.length - 1
              : reviewIndex === selected.length - 1
          }
          onApprove={() => actOnInvoice("approve")}
          onCancelReject={() => {
            setShowInvoiceReject(false);
            setInvoiceRejectReason("");
          }}
          onClose={() => {
            setReviewIndex(null);
            setStandaloneReview(null);
            setShowInvoiceReject(false);
            setInvoiceRejectReason("");
          }}
          onNext={() =>
            standaloneReview
              ? setStandaloneReview(
                visible[Math.min(visible.length - 1, standaloneIndex + 1)] ??
                null,
              )
              : setReviewIndex((current) =>
                current === null
                  ? null
                  : Math.min(selected.length - 1, current + 1),
              )
          }
          onOpenReject={() => setShowInvoiceReject(true)}
          onPrevious={() =>
            standaloneReview
              ? setStandaloneReview(
                visible[Math.max(0, standaloneIndex - 1)] ?? null,
              )
              : setReviewIndex((current) =>
                current === null ? null : Math.max(0, current - 1),
              )
          }
          onReject={() => actOnInvoice("reject")}
          onRejectReasonChange={setInvoiceRejectReason}
          position={`${standaloneReview ? standaloneIndex + 1 : (reviewIndex ?? 0) + 1} of ${standaloneReview ? visible.length : selected.length}`}
          previousDisabled={
            standaloneReview ? standaloneIndex <= 0 : reviewIndex === 0
          }
          record={activeReview.invoice}
          rejectOpen={showInvoiceReject}
          rejectReason={invoiceRejectReason}
          saving={saving}
        />
      )}

      {activeReview?.cashAdvance && (
        <CashAdvanceReviewModal
          error={error}
          mode="manager"
          nextDisabled={
            standaloneReview
              ? standaloneIndex >= visible.length - 1
              : reviewIndex === selected.length - 1
          }
          onApprove={() => actOnCashAdvance("approve")}
          onCancelReject={() => {
            setShowCashReject(false);
            setCashRejectReason("");
          }}
          onClose={() => {
            setReviewIndex(null);
            setStandaloneReview(null);
            setShowCashReject(false);
            setCashRejectReason("");
          }}
          onNext={() =>
            standaloneReview
              ? setStandaloneReview(
                visible[Math.min(visible.length - 1, standaloneIndex + 1)] ??
                null,
              )
              : setReviewIndex((current) =>
                current === null
                  ? null
                  : Math.min(selected.length - 1, current + 1),
              )
          }
          onOpenReject={() => setShowCashReject(true)}
          onPrevious={() =>
            standaloneReview
              ? setStandaloneReview(
                visible[Math.max(0, standaloneIndex - 1)] ?? null,
              )
              : setReviewIndex((current) =>
                current === null ? null : Math.max(0, current - 1),
              )
          }
          onReject={() => actOnCashAdvance("reject")}
          onRejectReasonChange={setCashRejectReason}
          position={`${standaloneReview ? standaloneIndex + 1 : (reviewIndex ?? 0) + 1} of ${standaloneReview ? visible.length : selected.length}`}
          previousDisabled={
            standaloneReview ? standaloneIndex <= 0 : reviewIndex === 0
          }
          record={activeReview.cashAdvance}
          rejectOpen={showCashReject}
          rejectReason={cashRejectReason}
          saving={saving}
          signatureUrl={signature?.imageUrl}
        />
      )}

      {activeReview?.claim && account && (
        <ClaimReviewModal
          error={error}
          mode="manager"
          nextDisabled={
            standaloneReview
              ? standaloneIndex >= visible.length - 1
              : reviewIndex === selected.length - 1
          }
          onApprove={() => actOnClaim("approve")}
          onCancelReject={() => {
            setShowClaimReject(false);
            setClaimRejectReason("");
          }}
          onClose={() => {
            setReviewIndex(null);
            setStandaloneReview(null);
            setShowClaimReject(false);
            setClaimRejectReason("");
          }}
          onNext={() =>
            standaloneReview
              ? setStandaloneReview(
                visible[Math.min(visible.length - 1, standaloneIndex + 1)] ??
                null,
              )
              : setReviewIndex((current) =>
                current === null
                  ? null
                  : Math.min(selected.length - 1, current + 1),
              )
          }
          onOpenReject={() => setShowClaimReject(true)}
          onPrevious={() =>
            standaloneReview
              ? setStandaloneReview(
                visible[Math.max(0, standaloneIndex - 1)] ?? null,
              )
              : setReviewIndex((current) =>
                current === null ? null : Math.max(0, current - 1),
              )
          }
          onReject={() => actOnClaim("reject")}
          onRejectReasonChange={setClaimRejectReason}
          position={`${standaloneReview ? standaloneIndex + 1 : (reviewIndex ?? 0) + 1} of ${standaloneReview ? visible.length : selected.length}`}
          previousDisabled={
            standaloneReview ? standaloneIndex <= 0 : reviewIndex === 0
          }
          record={activeReview.claim}
          rejectOpen={showClaimReject}
          rejectReason={claimRejectReason}
          saving={saving}
          userId={account.id}
        />
      )}

      {activeReview &&
        !activeReview.voucher &&
        !activeReview.pettyCash &&
        !activeReview.invoice &&
        !activeReview.cashAdvance &&
        !activeReview.claim && (
          <div className={styles.backdrop} role="presentation">
            <section
              className={`${styles.detailModal} ${activeReview.type === "CA"
                  ? filterStyles.cashAdvancePreviewModal
                  : ""
                }`}
              role="dialog"
              aria-modal="true"
            >
              <header>
                <div>
                  <p>
                    {activeReview.type === "PV"
                      ? "Review selected voucher"
                      : "Preview details"}
                  </p>
                  <h2>{activeReview.reference}</h2>
                </div>
                <span
                  className={
                    activeReview.type === "CA"
                      ? filterStyles.cashAdvanceType
                      : undefined
                  }
                >
                  {tabs.find((tab) => tab.value === activeReview.type)?.label}
                </span>
                <button
                  aria-label="Close"
                  onClick={() => {
                    setReviewIndex(null);
                    setStandaloneReview(null);
                  }}
                  type="button"
                >
                  ×
                </button>
              </header>
              <div
                className={`${filterStyles.directorReviewLayout} ${activeReview.type === "CA"
                    ? filterStyles.cashAdvancePreviewLayout
                    : ""
                  }`}
              >
                <div
                  className={`${styles.detailBody} ${activeReview.type === "CA"
                      ? filterStyles.cashAdvancePreviewBody
                      : ""
                    }`}
                >
                  {activeReview.type === "CA" ? (
                    <section className={filterStyles.cashAdvanceUnifiedCard}>
                      <div className={filterStyles.cashAdvanceOverview}>
                        <h3>Request overview</h3>
                        <dl>
                          <div>
                            <dt>Requester</dt>
                            <dd>{activeReview.requester}</dd>
                          </div>
                          <div>
                            <dt>Position</dt>
                            <dd>{activeReview.requesterRole ?? "—"}</dd>
                          </div>
                          <div>
                            <dt>Date</dt>
                            <dd>{date(activeReview.submittedAt)}</dd>
                          </div>
                          <div>
                            <dt>Programme / project</dt>
                            <dd>{activeReview.programme}</dd>
                          </div>
                          <div>
                            <dt>Entries</dt>
                            <dd>{activeReview.lines.length}</dd>
                          </div>
                          <div>
                            <dt>Total</dt>
                            <dd>{money(activeReview.amount)}</dd>
                          </div>
                        </dl>
                      </div>
                      <div className={filterStyles.cashAdvancePurpose}>
                        <h3>Purpose</h3>
                        <p>
                          {activeReview.details.find(
                            (item) => item.label === "Purpose",
                          )?.value ?? "—"}
                        </p>
                      </div>
                      <div className={filterStyles.cashAdvanceBreakdown}>
                        <div className={filterStyles.cashAdvanceSectionTitle}>
                          <h3>Request breakdown</h3>
                          <span>
                            {activeReview.lines.length}{" "}
                            {activeReview.lines.length === 1
                              ? "entry"
                              : "entries"}
                          </span>
                        </div>
                        <table>
                          <thead>
                            <tr>
                              <th>#</th>
                              <th>Item</th>
                              <th>Details</th>
                              <th>Amount</th>
                            </tr>
                          </thead>
                          <tbody>
                            {activeReview.lines.map((line, index) => (
                              <tr key={`${line.label}-${index}`}>
                                <td>{index + 1}</td>
                                <td>{line.label}</td>
                                <td>{line.description}</td>
                                <td>
                                  {line.amount === undefined
                                    ? "—"
                                    : money(line.amount)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  ) : (
                    <>
                      <section>
                        <h3>Request overview</h3>
                        <dl>
                          <div>
                            <dt>Requester</dt>
                            <dd>{activeReview.requester}</dd>
                          </div>
                          <div>
                            <dt>Position</dt>
                            <dd>{activeReview.requesterRole ?? "—"}</dd>
                          </div>
                          <div>
                            <dt>Date</dt>
                            <dd>{date(activeReview.submittedAt)}</dd>
                          </div>
                          <div>
                            <dt>Programme</dt>
                            <dd>{activeReview.programme}</dd>
                          </div>
                          <div>
                            <dt>Entries</dt>
                            <dd>{activeReview.lines.length}</dd>
                          </div>
                          <div>
                            <dt>Total</dt>
                            <dd>{money(activeReview.amount)}</dd>
                          </div>
                          {activeReview.details.map((item) => (
                            <div key={item.label}>
                              <dt>{item.label}</dt>
                              <dd>{item.value}</dd>
                            </div>
                          ))}
                        </dl>
                      </section>
                      <section>
                        <h3>Request breakdown ({activeReview.lines.length})</h3>
                        <table>
                          <thead>
                            <tr>
                              <th>#</th>
                              <th>Item</th>
                              <th>Details</th>
                              <th>Amount</th>
                            </tr>
                          </thead>
                          <tbody>
                            {activeReview.lines.map((line, index) => (
                              <tr key={`${line.label}-${index}`}>
                                <td>{index + 1}</td>
                                <td>{line.label}</td>
                                <td>{line.description}</td>
                                <td>
                                  {line.amount === undefined
                                    ? "—"
                                    : money(line.amount)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </section>
                    </>
                  )}
                  {activeReview.documents.length > 0 && (
                    <section>
                      <h3>Supporting documents</h3>
                      <div className={filterStyles.documentList}>
                        {activeReview.documents.map((document, index) => (
                          <a
                            download={document.download}
                            href={document.href}
                            key={`${document.href}-${index}`}
                            rel="noreferrer"
                            target="_blank"
                          >
                            <span>{document.name}</span>
                            <b>Preview / download</b>
                          </a>
                        ))}
                      </div>
                    </section>
                  )}
                </div>
                <aside className={filterStyles.directorActionRail}>
                  {activeReview.type === "CA" && !signature && (
                    <section
                      className={filterStyles.signatureRequiredCard}
                      role="alert"
                    >
                      <p>
                        <i /> Action required
                      </p>
                      <h3>Upload your signature</h3>
                      <span>
                        Your signature is not set yet. Add it in Settings before
                        approving this Cash Advance.
                      </span>
                      <Link href="/beta/settings/signature">
                        Go to Settings
                      </Link>
                    </section>
                  )}
                  <section className={filterStyles.directorActionCard}>
                    <p>Manager action</p>
                    <h3>
                      {activeReview.type === "PC" &&
                        activeReview.status === "PENDING_MANAGER_APPROVAL"
                        ? "Approve and forward"
                        : activeReview.type === "INV"
                          ? "Review and forward"
                          : activeReview.type === "CA"
                            ? "Sign and forward"
                            : "Optional preview"}
                    </h3>
                    <span>
                      {activeReview.type === "PC" &&
                        activeReview.status === "PENDING_MANAGER_APPROVAL"
                        ? "This Staff Petty Cash request requires your approval before it can move to the Director."
                        : activeReview.type === "INV"
                          ? "Review the request details and supporting documents before forwarding it to the next stage."
                          : activeReview.type === "CA"
                            ? "Review the request and attach your saved signature before forwarding it to the Director."
                            : "This preview is informational. The request can continue through its workflow even if it is not opened here."}
                    </span>
                    <button
                      className={filterStyles.approveButton}
                      disabled={
                        saving ||
                        activeReview.reviewed ||
                        !activeReview.actionable ||
                        (activeReview.type === "CA" && !signature)
                      }
                      onClick={markReviewed}
                      type="button"
                    >
                      {saving
                        ? "Saving…"
                        : activeReview.reviewed || !activeReview.actionable
                          ? "Reviewed"
                          : activeReview.type === "PC" &&
                            activeReview.status === "PENDING_MANAGER_APPROVAL"
                            ? "Approve and forward"
                            : activeReview.type === "INV"
                              ? "Review and continue"
                              : activeReview.type === "CA"
                                ? "Sign and forward"
                                : "Mark as previewed"}
                    </button>
                  </section>
                </aside>
              </div>
              <footer>
                <button
                  disabled={
                    standaloneReview ? standaloneIndex <= 0 : reviewIndex === 0
                  }
                  onClick={() =>
                    standaloneReview
                      ? setStandaloneReview(
                        visible[Math.max(0, standaloneIndex - 1)] ?? null,
                      )
                      : setReviewIndex((current) =>
                        current === null ? null : Math.max(0, current - 1),
                      )
                  }
                  type="button"
                >
                  Previous
                </button>
                <button
                  disabled={
                    standaloneReview
                      ? standaloneIndex >= visible.length - 1
                      : reviewIndex === selected.length - 1
                  }
                  onClick={() =>
                    standaloneReview
                      ? setStandaloneReview(
                        visible[
                        Math.min(visible.length - 1, standaloneIndex + 1)
                        ] ?? null,
                      )
                      : setReviewIndex((current) =>
                        current === null
                          ? null
                          : Math.min(selected.length - 1, current + 1),
                      )
                  }
                  type="button"
                >
                  Next
                </button>
                <span />
                <button
                  onClick={() => {
                    setReviewIndex(null);
                    setStandaloneReview(null);
                  }}
                  type="button"
                >
                  Close
                </button>
              </footer>
            </section>
          </div>
        )}
    </main>
  );
}
