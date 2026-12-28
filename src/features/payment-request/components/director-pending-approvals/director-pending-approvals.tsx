"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  notifyFinanceInvoicePaymentApprovedByDirector,
  notifyStaffInvoicePaymentReturned,
} from "@/features/payment-request/notifications/invoice-payment-notifications";
import {
  notifyCashAdvanceDirectorApproved,
  notifyCashAdvanceReturned,
} from "@/features/payment-request/notifications/cash-advance-notifications";
import {
  notifyClaimDirectorForwarded,
  notifyClaimReturned,
} from "@/features/payment-request/notifications/claim-notifications";

import {
  fetchInvoicePayments,
  reviewInvoicePaymentByDirector,
  returnInvoicePaymentByDirector,
} from "@/data/payment-requests/invoice-payment/api";
import {
  fetchTravelAllowances,
  approveTravelAllowanceByDirector,
  returnTravelAllowanceByDirector,
} from "@/data/payment-requests/travel-allowance/api";
import {
  fetchCashAdvances,
  approveCashAdvanceByDirector,
  returnCashAdvanceByDirector,
} from "@/data/payment-requests/cash-advance/cash-advance-api";
import {
  fetchPettyCashRequests,
  approvePettyCashByDirector,
  returnPettyCashByDirector,
} from "@/data/payment-requests/petty-cash/api";
import {
  fetchClaimRequests,
  forwardClaimByDirector,
  returnClaimByDirector,
} from "@/data/payment-requests/claims/api";
import {
  approvePaymentVoucher,
  rejectPaymentVoucher,
} from "@/data/payment-vouchers/payment-voucher-api";
import type { PaymentVoucherRecord } from "@/domain/payment-vouchers/types";
import type { PettyCashRecord } from "@/domain/payment-requests/petty-cash/types";
import type { InvoicePaymentRequestRecord } from "@/domain/payment-requests/invoice-payment/types";
import type { CashAdvanceRecord } from "@/domain/payment-requests/cash-advance/types";
import type { TravelAllowanceRecord } from "@/domain/payment-requests/travel-allowance/types";
import { usePaymentVouchers } from "@/features/payment-voucher/hooks/use-payment-vouchers";
import { useUserSignature } from "@/features/signatures/hooks/use-user-signature";
import { readBetaSession, type BetaAccount } from "@/lib/auth/beta-accounts";
import { publishPendingQueueCount } from "@/app/beta/sidebar-action-counts";
import { DIVISION_SELECT_OPTIONS } from "@/shared/constants/payment-options";
import { PaymentVoucherReviewModal } from "@/features/payment-voucher/components/shared/payment-voucher-review-modal";
import { PettyCashReviewModal } from "@/features/payment-request/components/petty-cash/shared/petty-cash-review-modal";
import { InvoicePaymentReviewModal } from "@/features/payment-request/components/invoice-payment/shared/invoice-payment-review-modal";
import { CashAdvanceReviewModal } from "@/features/payment-request/components/cash-advance/shared/cash-advance-review-modal";
import { TravelAllowanceReviewModal } from "@/features/payment-request/components/travel-allowance/director/travel-allowance-director-review";
import {
  ApprovalResultBanner,
  type ApprovalResult,
} from "@/features/payment-request/components/shared/approval-result-banner";

import styles from "../manager-pending-approvals/manager-pending-approvals.module.css";
import filterStyles from "../manager-pending-approvals/manager-pending-approvals-filter.module.css";

type PaymentType = "PV" | "PC" | "INV" | "TA" | "CA" | "CL";
type Row = {
  key: string;
  id: string;
  type: PaymentType;
  reference: string;
  requester: string;
  programme: string;
  amount: number;
  submittedAt: string;
  status: string;
  details: Array<{ label: string; value: string }>;
  lines: Array<{ label: string; description: string; amount?: number }>;
  documents: Array<{ name: string; href: string; download?: string }>;
  claimType?: string;
  voucher?: PaymentVoucherRecord;
  pettyCash?: PettyCashRecord;
  travelAllowance?: TravelAllowanceRecord;
  invoice?: InvoicePaymentRequestRecord;
  cashAdvance?: CashAdvanceRecord;
};

const tabs: Array<{ value: PaymentType; label: string; colour: string }> = [
  { value: "PV", label: "Payment Voucher", colour: "#2563eb" },
  { value: "PC", label: "Petty Cash", colour: "#ffffff" },
  { value: "INV", label: "Invoice Payment", colour: "#10b981" },
  { value: "TA", label: "Travel Allowance", colour: "#f59e0b" },
  { value: "CA", label: "Cash Advance", colour: "#e11d48" },
  { value: "CL", label: "Claims", colour: "#111827" },
];
const money = (value: number) =>
  new Intl.NumberFormat("en-MY", { style: "currency", currency: "MYR" }).format(
    value,
  );
function displayDate(value: string) {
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

function requiresDirectorApproval(row: Row) {
  return ["PV", "PC", "INV", "TA", "CA"].includes(row.type);
}

function paymentTypeSummary(rows: Row[]) {
  const labels: Record<PaymentType, string> = {
    PV: "PV",
    PC: "PC",
    INV: "INV",
    TA: "TA",
    CA: "CA",
    CL: "Claims",
  };
  return [...new Set(rows.map((row) => labels[row.type]))].join(", ");
}

export function DirectorPendingApprovals() {
  const [account] = useState<BetaAccount | null>(() => readBetaSession());
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeType, setActiveType] = useState<PaymentType | "ALL">("ALL");
  const [statusFilter, setStatusFilter] = useState<
    "APPROVAL_REQUIRED" | "NOTIFICATIONS" | "ALL_PENDING"
  >("APPROVAL_REQUIRED");
  const [search, setSearch] = useState("");
  const [month, setMonth] = useState("");
  const [sort, setSort] = useState<"OLDEST" | "NEWEST" | "AMOUNT_DESC">(
    "OLDEST",
  );
  const [claimType, setClaimType] = useState("ALL");
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [projectFilter, setProjectFilter] = useState("ALL");
  const [draftMonth, setDraftMonth] = useState("");
  const [draftSort, setDraftSort] = useState<typeof sort>("OLDEST");
  const [draftProject, setDraftProject] = useState("ALL");
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [reviewedKeys, setReviewedKeys] = useState<string[]>([]);
  const [rejectedKeys, setRejectedKeys] = useState<string[]>([]);
  const [rejectionRemarks, setRejectionRemarks] = useState<
    Record<string, string>
  >({});
  const [reviewIndex, setReviewIndex] = useState<number | null>(null);
  const [standalone, setStandalone] = useState<Row | null>(null);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showReject, setShowReject] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [actionResult, setActionResult] = useState<ApprovalResult | null>(null);
  const [deepLinkHandled, setDeepLinkHandled] = useState(false);
  const {
    records: vouchers,
    isLoading: vouchersLoading,
    refresh: refreshVouchers,
  } = usePaymentVouchers();
  const { signature } = useUserSignature(account?.id);

  useEffect(() => {
    const requestedType = new URLSearchParams(window.location.search).get(
      "type",
    ) as PaymentType | null;
    if (!requestedType || !tabs.some((tab) => tab.value === requestedType))
      return;
    setActiveType(requestedType);
    setStatusFilter("ALL_PENDING");
    setClaimType("ALL");
  }, []);

  useEffect(() => {
    const refresh = () => setRefreshVersion((current) => current + 1);
    window.addEventListener("estuary:director-queue-changed", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("estuary:director-queue-changed", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  useEffect(() => {
    if (!account || account.role !== "director") return;
    let cancelled = false;
    Promise.all([
      fetchInvoicePayments({
        role: "director",
        userId: account.id,
      }),
      fetchTravelAllowances({
        role: "director",
        userId: account.id,
      }),
      fetchCashAdvances({
        role: "director",
        userId: account.id,
      }),
      fetchPettyCashRequests({
        role: "director",
        userId: account.id,
      }),
      fetchClaimRequests({ role: "director", userId: account.id }),
    ])
      .then(([invoices, travel, cash, petty, claims]) => {
        if (cancelled) return;
        setRows([
          ...invoices
            .filter(
              (r) =>
                ["PENDING_DIRECTOR_REVIEW"].includes(r.status) &&
                r.directorApproverId === account.id &&
                !r.directorReviewedAt,
            )
            .map(
              (r): Row => ({
                key: `INV:${r.id}`,
                id: r.id,
                type: "INV",
                reference: r.requestNumber,
                requester: r.staffName,
                programme: r.projectName,
                amount: r.totalAmount,
                submittedAt: r.requestDate,
                status: r.status,
                details: [
                  { label: "Request title", value: r.title },
                  { label: "Vendor", value: r.vendorName },
                  { label: "Purpose", value: r.purpose },
                  { label: "Transfer type", value: r.transferType },
                  { label: "Invoice total", value: money(r.invoiceTotal) },
                  { label: "Tax / SST", value: money(r.taxAmount) },
                  {
                    label: "Supporting documents",
                    value: String(r.supportingDocuments.length),
                  },
                ],
                lines: [
                  {
                    label: r.vendorName,
                    description: r.purpose,
                    amount: r.totalAmount,
                  },
                ],
                documents: r.supportingDocuments.map((document) => ({
                  name: document.fileName,
                  href: document.dataUrl,
                  download: document.fileName,
                })),
                invoice: r,
              }),
            ),
          ...travel
            .filter(
              (r) =>
                r.status === "PENDING_DIRECTOR_APPROVAL" &&
                r.projectDirectorId === account.id,
            )
            .map(
              (r): Row => ({
                key: `TA:${r.id}`,
                id: r.id,
                type: "TA",
                reference: r.requestNumber,
                requester: r.requesterName,
                programme: r.lines[0]?.projectName ?? "—",
                amount: r.totalAmount,
                submittedAt: r.requestDate,
                status: r.status,
                details: [
                  { label: "Requester role", value: r.requesterPosition },
                  { label: "Contact", value: r.contact },
                  { label: "Entries", value: String(r.lines.length) },
                  {
                    label: "Payment target",
                    value: displayDate(r.paymentDueDate),
                  },
                  {
                    label: "Supporting documents",
                    value: String(r.supportingDocuments.length),
                  },
                  { label: "Remarks", value: r.remarks || "—" },
                ],
                lines: r.lines.map((line) => ({
                  label: line.employeeName,
                  description: line.reason,
                  amount: line.specialAllowance,
                })),
                travelAllowance: r,
                documents: r.supportingDocuments.map((document) => ({
                  name: document.fileName,
                  href: document.dataUrl,
                  download: document.fileName,
                })),
              }),
            ),
          ...cash
            .filter(
              (r) =>
                r.status === "PENDING_DIRECTOR_APPROVAL" &&
                r.directorApproverId === account.id,
            )
            .map(
              (r): Row => ({
                key: `CA:${r.id}`,
                id: r.id,
                type: "CA",
                reference: r.requestNumber,
                requester: r.requesterName,
                programme: r.projectName,
                amount: r.totalAmount,
                submittedAt: r.requestDate,
                status: r.status,
                details: [
                  { label: "Position", value: r.requesterPosition },
                  { label: "Department", value: r.requesterDepartment },
                  { label: "Contact", value: r.requesterContact },
                  { label: "Purpose", value: r.purpose },
                  { label: "Account holder", value: r.accountHolderName },
                  { label: "Bank", value: r.bankName },
                  { label: "Bank account", value: r.bankAccountNumber },
                ],
                lines: r.lines.map((line) => ({
                  label: line.description,
                  description: line.purpose,
                  amount: line.amount,
                })),
                documents: r.supportingDocuments.map((document) => ({
                  name: document.fileName,
                  href: document.dataUrl,
                  download: document.fileName,
                })),
                cashAdvance: r,
              }),
            ),
          ...petty
            .filter(
              (r) =>
                r.directorApproverId === account.id &&
                !r.directorApprovedAt &&
                !["RETURNED_TO_STAFF", "PAID"].includes(r.status),
            )
            .map(
              (r): Row => ({
                key: `PC:${r.id}`,
                id: r.id,
                type: "PC",
                reference: r.requestNumber,
                requester: r.requesterName,
                programme: r.location === "PENANG" ? "Penang" : "Kuala Lumpur",
                amount: r.totalAmount,
                submittedAt: r.requestDate,
                status: r.status,
                details: [
                  { label: "Requester role", value: r.requesterRole },
                  { label: "Position", value: r.requesterPosition },
                  { label: "Contact", value: r.requesterContact },
                  { label: "Location", value: r.location },
                  { label: "Notes", value: r.notes || "—" },
                ],
                lines: r.lines.map((line) => ({
                  label: line.supplier,
                  description: line.details,
                  amount: line.amount,
                })),
                documents: r.lines
                  .filter((line) => line.proofLink?.trim())
                  .map((line, index) => ({
                    name: `${line.supplier || `Expense ${index + 1}`} proof`,
                    href: line.proofLink,
                  })),
                pettyCash: r,
              }),
            ),
          ...claims
            .filter(
              () => false, // Claims use bank payment approval via the existing Slack flow.
            )
            .map(
              (r): Row => ({
                key: `CL:${r.id}`,
                id: r.id,
                type: "CL",
                reference: r.claimNumber,
                requester: r.requesterName,
                programme: r.lines[0]?.division ?? "—",
                amount: r.totalAmount,
                submittedAt: r.claimDate,
                status: r.status,
                claimType: r.claimType,
                details: [
                  { label: "Claim type", value: r.claimType },
                  { label: "Entries", value: String(r.lines.length) },
                  { label: "Position", value: r.requesterPosition },
                  { label: "Requester role", value: r.requesterRole },
                  { label: "Contact", value: r.requesterContact },
                  { label: "Notes", value: r.notes || "—" },
                ],
                lines: r.lines.map((line) => ({
                  label: line.supplier || line.from || "Claim item",
                  description: line.details,
                  amount: line.amount,
                })),
                documents: r.lines.flatMap((line, index) => {
                  if (line.receiptDocumentId)
                    return [
                      {
                        name:
                          line.receiptFileName || `Claim receipt ${index + 1}`,
                        href: `/api/v1/payment-requests/claims/documents/${encodeURIComponent(line.receiptDocumentId)}?userId=${encodeURIComponent(account.id)}`,
                      },
                    ];
                  if (line.receiptLink?.trim())
                    return [
                      {
                        name:
                          line.receiptFileName || `Claim receipt ${index + 1}`,
                        href: line.receiptLink!,
                      },
                    ];
                  return [];
                }),
              }),
            ),
        ]);
      })
      .catch((caught) =>
        setError(
          caught instanceof Error
            ? caught.message
            : "Director approvals could not be loaded.",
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
      !account
        ? []
        : vouchers
            .filter(
              (v) =>
                v.directorId === account.id &&
                v.status === "PENDING_DIRECTOR_APPROVAL",
            )
            .map((v) => ({
              key: `PV:${v.id}`,
              id: v.id,
              type: "PV",
              reference: v.voucherNumber,
              requester: v.recipientName,
              programme: v.division,
              amount: v.amount,
              submittedAt: v.createdAt,
              status: v.status,
              details: [
                { label: "PV date", value: displayDate(v.pvDate) },
                { label: "Purpose", value: v.purpose },
                { label: "Recipient email", value: v.recipientEmail },
                { label: "Payment method", value: v.paymentMethod },
              ],
              lines: v.lines.map((line) => ({
                label: line.accountCode,
                description: line.description,
                amount: line.quantity * line.unitAmount + line.taxAmount,
              })),
              documents: [],
              voucher: v,
            })),
    [account, vouchers],
  );
  const allRows = useMemo(
    () => [...voucherRows, ...rows].filter(requiresDirectorApproval),
    [rows, voucherRows],
  );
  useEffect(() => {
    if (loading || vouchersLoading) return;
    publishPendingQueueCount("director", allRows.length);
  }, [allRows.length, loading, vouchersLoading]);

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
    setStatusFilter("ALL_PENDING");
    setClaimType("ALL");
    setStandalone(row);
    setDeepLinkHandled(true);
  }, [allRows, deepLinkHandled]);
  const queueFilter = `${activeType}:${statusFilter}`;
  const detailFilter = `${claimType}\u0000${projectFilter}`;
  const visible = useMemo(() => {
    const [selectedType, selectedStatus] = queueFilter.split(":") as [
      PaymentType | "ALL",
      "APPROVAL_REQUIRED" | "NOTIFICATIONS" | "ALL_PENDING",
    ];
    const [selectedClaimType, selectedProject] = detailFilter.split("\u0000");
    const query = search.trim().toLowerCase();
    return allRows
      .filter(
        (row) =>
          (selectedType === "ALL" || row.type === selectedType) &&
          (selectedStatus === "ALL_PENDING" ||
            (selectedStatus === "APPROVAL_REQUIRED"
              ? requiresDirectorApproval(row)
              : !requiresDirectorApproval(row))) &&
          (row.type !== "CL" ||
            selectedClaimType === "ALL" ||
            row.claimType === selectedClaimType) &&
          (!month || row.submittedAt.startsWith(month)) &&
          (selectedProject === "ALL" || row.programme === selectedProject) &&
          (!query ||
            [
              row.reference,
              row.requester,
              row.programme,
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
  }, [allRows, detailFilter, month, queueFilter, search, sort]);
  const approvalRows = allRows.filter(requiresDirectorApproval);
  const pageCount = Math.max(1, Math.ceil(visible.length / rowsPerPage));
  const currentPage = Math.min(page, pageCount);
  const paginatedRows = visible.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage,
  );
  const allVisibleSelected =
    paginatedRows.length > 0 &&
    paginatedRows.every((row) => selectedKeys.includes(row.key));
  const selected = allRows.filter((row) => selectedKeys.includes(row.key));
  const reviewedCount = selected.filter((row) =>
    reviewedKeys.includes(row.key),
  ).length;
  const activeReview =
    standalone ??
    (reviewIndex === null ? null : (selected[reviewIndex] ?? null));
  const total = selected.reduce((sum, row) => sum + row.amount, 0);
  const selectedRequiresSignature = selected.some(
    (row) =>
      !rejectedKeys.includes(row.key) &&
      (row.type === "PV" || row.type === "CA"),
  );
  const standaloneIndex = standalone
    ? visible.findIndex((row) => row.key === standalone.key)
    : -1;
  function toggleVisibleRows() {
    const pageKeys = paginatedRows.map((row) => row.key);
    setSelectedKeys((current) =>
      allVisibleSelected
        ? current.filter((key) => !pageKeys.includes(key))
        : [...new Set([...current, ...pageKeys])],
    );
    setReviewedKeys((current) =>
      current.filter((key) => !pageKeys.includes(key)),
    );
    setRejectedKeys((current) =>
      current.filter((key) => !pageKeys.includes(key)),
    );
    setConfirmed(false);
  }
  function toggle(row: Row) {
    setSelectedKeys((current) =>
      current.includes(row.key)
        ? current.filter((key) => key !== row.key)
        : [...current, row.key],
    );
    setReviewedKeys((current) => current.filter((key) => key !== row.key));
    setRejectedKeys((current) => current.filter((key) => key !== row.key));
    setRejectionRemarks((current) => {
      const next = { ...current };
      delete next[row.key];
      return next;
    });
    setConfirmed(false);
  }
  function recordDecision(decision: "approve" | "reject") {
    if (!activeReview || standalone) return;
    if (decision === "reject" && !rejectReason.trim()) return;
    setReviewedKeys((current) =>
      current.includes(activeReview.key)
        ? current
        : [...current, activeReview.key],
    );
    setRejectedKeys((current) =>
      decision === "reject"
        ? current.includes(activeReview.key)
          ? current
          : [...current, activeReview.key]
        : current.filter((key) => key !== activeReview.key),
    );
    if (decision === "reject")
      setRejectionRemarks((current) => ({
        ...current,
        [activeReview.key]: rejectReason.trim(),
      }));
    else
      setRejectionRemarks((current) => {
        const next = { ...current };
        delete next[activeReview.key];
        return next;
      });
    setShowReject(false);
    setRejectReason("");
    if (reviewIndex !== null && reviewIndex < selected.length - 1)
      setReviewIndex(reviewIndex + 1);
    else setReviewIndex(null);
  }
  async function approveInvoice(id: string) {
    if (!account) throw new Error("Director access required.");
    const updated = await reviewInvoicePaymentByDirector(id, account.id);
    notifyFinanceInvoicePaymentApprovedByDirector(updated, account);
    return updated;
  }
  async function approveAdvance(id: string) {
    if (!account || !signature) throw new Error("Director signature required.");
    const updated = await approveCashAdvanceByDirector(
      id,
      account.id,
      signature.id,
    );
    notifyCashAdvanceDirectorApproved(updated, account);
    return updated;
  }
  async function approveClaim(id: string) {
    if (!account) throw new Error("Director access required.");
    const updated = await forwardClaimByDirector(id, account.id);
    notifyClaimDirectorForwarded(updated, account);
    return updated;
  }
  async function returnInvoice(id: string, reason: string) {
    if (!account) throw new Error("Director access required.");
    const updated = await returnInvoicePaymentByDirector(
      id,
      account.id,
      reason,
    );
    notifyStaffInvoicePaymentReturned(updated, account, "Director");
    return updated;
  }
  async function returnAdvance(id: string, reason: string) {
    if (!account) throw new Error("Director access required.");
    const updated = await returnCashAdvanceByDirector(id, account.id, reason);
    notifyCashAdvanceReturned(updated, account, "Director");
    return updated;
  }
  async function returnClaim(id: string, reason: string) {
    if (!account) throw new Error("Director access required.");
    const updated = await returnClaimByDirector(id, account.id, reason);
    notifyClaimReturned(updated, account, "Director");
    return updated;
  }
  async function approveSelected() {
    if (
      !account ||
      (selectedRequiresSignature && !signature) ||
      reviewedCount !== selected.length ||
      !confirmed
    )
      return;
    setSaving(true);
    setActionResult(null);
    setError("");
    const succeeded: string[] = [];
    let approvedCount = 0;
    let rejectedCount = 0;
    let failedCount = 0;
    for (const row of selected) {
      try {
        if (rejectedKeys.includes(row.key)) {
          const remarks = rejectionRemarks[row.key];
          if (row.type === "PV")
            await rejectPaymentVoucher(row.id, account.id, remarks);
          if (row.type === "INV") await returnInvoice(row.id, remarks);
          if (row.type === "TA")
            await returnTravelAllowanceByDirector(row.id, account.id, remarks);
          if (row.type === "CA") await returnAdvance(row.id, remarks);
          if (row.type === "PC")
            await returnPettyCashByDirector(row.id, account.id, remarks);
          if (row.type === "CL") await returnClaim(row.id, remarks);
          rejectedCount += 1;
        } else {
          if (row.type === "PV")
            await approvePaymentVoucher(row.id, account.id, signature!.id);
          if (row.type === "INV") await approveInvoice(row.id);
          if (row.type === "TA")
            await approveTravelAllowanceByDirector(row.id, account.id);
          if (row.type === "CA") await approveAdvance(row.id);
          if (row.type === "PC")
            await approvePettyCashByDirector(row.id, account.id);
          if (row.type === "CL") await approveClaim(row.id);
          approvedCount += 1;
        }
        succeeded.push(row.key);
      } catch {
        failedCount += 1;
        /* Keep failed rows selected. */
      }
    }
    setRows((current) => current.filter((row) => !succeeded.includes(row.key)));
    await refreshVouchers();
    setSelectedKeys((current) =>
      current.filter((key) => !succeeded.includes(key)),
    );
    setReviewedKeys((current) =>
      current.filter((key) => !succeeded.includes(key)),
    );
    setRejectedKeys((current) =>
      current.filter((key) => !succeeded.includes(key)),
    );
    setRejectionRemarks((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([key]) => !succeeded.includes(key)),
      ),
    );
    setShowConfirmation(false);
    setConfirmed(false);
    setSaving(false);
    setActionResult({
      tone:
        failedCount === 0
          ? approvedCount === 0 && rejectedCount > 0 ? "error" : "success"
          : succeeded.length > 0
            ? "warning"
            : "error",
      title:
        failedCount === 0
          ? [
              approvedCount > 0 ? `${approvedCount} approved` : "",
              rejectedCount > 0 ? `${rejectedCount} rejected` : "",
            ]
              .filter(Boolean)
              .join("; ")
          : [
              approvedCount > 0 ? `${approvedCount} approved` : "",
              rejectedCount > 0 ? `${rejectedCount} rejected` : "",
              `${failedCount} failed`,
            ]
              .filter(Boolean)
              .join("; "),
      detail:
        failedCount === 0
          ? "All selected decisions were recorded successfully."
          : "Successful decisions were saved. Failed requests remain selected so you can retry.",
    });
    if (failedCount > 0)
      setError(
        "Some decisions could not be submitted. The remaining selections are ready to retry.",
      );
  }
  async function actOnActive(action: "approve" | "reject") {
    if (!account || !activeReview) return;
    setActionResult(null);
    if (action === "reject" && !rejectReason.trim()) {
      setError("Enter rejection remarks so the requester knows why a new request is needed.");
      return;
    }
    if (
      action === "approve" &&
      ["PV", "CA"].includes(activeReview.type) &&
      !signature
    ) {
      setError(
        "Upload your signature in Settings before approving this request.",
      );
      return;
    }
    setSaving(true);
    setActionResult(null);
    setError("");
    try {
      if (action === "approve") {
        if (activeReview.type === "PV")
          await approvePaymentVoucher(
            activeReview.id,
            account.id,
            signature!.id,
          );
        if (activeReview.type === "INV") await approveInvoice(activeReview.id);
        if (activeReview.type === "TA")
          await approveTravelAllowanceByDirector(activeReview.id, account.id);
        if (activeReview.type === "CA") await approveAdvance(activeReview.id);
        if (activeReview.type === "PC")
          await approvePettyCashByDirector(activeReview.id, account.id);
        if (activeReview.type === "CL") await approveClaim(activeReview.id);
      } else {
        const remarks = rejectReason.trim();
        if (activeReview.type === "PV")
          await rejectPaymentVoucher(activeReview.id, account.id, remarks);
        if (activeReview.type === "INV")
          await returnInvoice(activeReview.id, remarks);
        if (activeReview.type === "TA")
          await returnTravelAllowanceByDirector(
            activeReview.id,
            account.id,
            remarks,
          );
        if (activeReview.type === "CA")
          await returnAdvance(activeReview.id, remarks);
        if (activeReview.type === "PC")
          await returnPettyCashByDirector(activeReview.id, account.id, remarks);
        if (activeReview.type === "CL")
          await returnClaim(activeReview.id, remarks);
      }
      const completedKey = activeReview.key;
      if (activeReview.type === "PV") await refreshVouchers();
      else
        setRows((current) => current.filter((row) => row.key !== completedKey));
      setSelectedKeys((current) =>
        current.filter((key) => key !== completedKey),
      );
      setReviewedKeys((current) =>
        current.filter((key) => key !== completedKey),
      );
      setStandalone(null);
      setReviewIndex(null);
      setShowReject(false);
      setRejectReason("");
      setActionResult({
        tone: action === "approve" ? "success" : "error",
        title: `${activeReview.reference} ${action === "approve" ? "approved" : "rejected"} successfully`,
        detail: `RM ${activeReview.amount.toFixed(2)}. ` + (
          action === "approve"
            ? "The request was forwarded to its next workflow stage."
            : "The request is closed. The requester must submit a new form if payment is still needed."),
      });
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : `The request could not be ${action === "approve" ? "approved" : "returned"}.`,
      );
    } finally {
      setSaving(false);
    }
  }

  if (!account || account.role !== "director")
    return (
      <main className={styles.state}>
        <h1>Director access required</h1>
        <p>Sign in using a Director account.</p>
      </main>
    );
  if (loading || vouchersLoading)
    return (
      <main className={styles.state}>
        <h1>Loading pending approvals</h1>
        <p>Combining assigned Director requests…</p>
      </main>
    );
  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <div>
          <p>Director · Pending approvals</p>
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
              Payment Vouchers, Petty Cash, Travel Allowances and Cash Advances
              need your approval before continuing to Finance.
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
                aria-labelledby="director-more-filters-title"
                aria-modal="true"
                className={filterStyles.filterModal}
                role="dialog"
              >
                <h3 id="director-more-filters-title">More filters</h3>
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
              result={actionResult ? { ...actionResult,
                detail: [actionResult.detail, error].filter(Boolean).join(" ")
              } : { tone: "error", title: "Action could not be completed.", detail: error }}
              onDismiss={() => { setActionResult(null); setError(""); }}
            />
          </div>
        )}
        <div className={styles.tableWrap}>
          <table>
            <thead>
              <tr>
                <th>
                  <input
                    aria-label="Select all requests on this page"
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
                      onChange={() => toggle(row)}
                      type="checkbox"
                    />
                  </td>
                  <td>
                    <strong>{row.reference}</strong>
                    <small className={styles.referenceContext}>
                      {row.type === "CA"
                        ? "Manager signed · You sign"
                        : "You approve → Finance"}
                    </small>
                  </td>
                  <td>{row.requester}</td>
                  <td className={styles.amount}>{money(row.amount)}</td>
                  <td>{displayDate(row.submittedAt)}</td>
                  <td>
                    {row.details.find((item) => item.label === "Purpose")
                      ?.value ??
                      row.lines[0]?.description ??
                      row.programme}
                  </td>
                  <td>
                    <button onClick={() => setStandalone(row)} type="button">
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
            No pending Director approvals match these filters.
          </div>
        )}
        {selected.length > 0 && (
          <footer className={filterStyles.selectionFooter}>
            <span>
              <b>{selected.length} selected</b> {money(total)}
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
        <div className={styles.backdrop}>
          <section
            className={styles.confirmModal}
            role="dialog"
            aria-modal="true"
          >
            <header>
              <div>
                <p>Approval confirmation</p>
                <h2>Review {selected.length} selected requests</h2>
                <span>
                  Open each request and complete the available Director action.
                </span>
              </div>
              <button onClick={() => setShowConfirmation(false)} type="button">
                ×
              </button>
            </header>
            <div className={styles.progress}>
              <span>
                Decided {reviewedCount} of {selected.length}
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
              {selected.map((row, index) => {
                const decision = !reviewedKeys.includes(row.key)
                  ? "Not reviewed"
                  : rejectedKeys.includes(row.key)
                    ? "Rejected"
                    : !requiresDirectorApproval(row)
                      ? "Seen"
                      : row.type === "PC"
                        ? "Previewed"
                        : "Approved";
                return (
                  <li key={row.key}>
                    <div>
                      <strong>{row.reference}</strong>
                      <span>
                        {row.requester} ·{" "}
                        {tabs.find((tab) => tab.value === row.type)?.label}
                      </span>
                    </div>
                    <b>{money(row.amount)}</b>
                    <em
                      className={filterStyles.decisionBadge}
                      data-decision={decision.toLowerCase().replace(" ", "-")}
                    >
                      {decision}
                    </em>
                    <button
                      className={filterStyles.openButton}
                      onClick={() => {
                        setRejectReason(rejectionRemarks[row.key] ?? "");
                        setReviewIndex(index);
                      }}
                      type="button"
                    >
                      Open
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className={filterStyles.confirmTotal}>
              <span>Total selected amount</span>
              <strong>{money(total)}</strong>
            </div>
            {selectedRequiresSignature && !signature && (
              <div className={styles.error}>
                Upload your signature in Settings before approving Payment
                Voucher or Cash Advance requests.
              </div>
            )}
            <label className={styles.confirmCheck}>
              <input
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
                type="checkbox"
              />
              I confirm the approval and rejection decisions above.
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
                  (selectedRequiresSignature && !signature) ||
                  !confirmed ||
                  reviewedCount !== selected.length ||
                  saving
                }
                onClick={approveSelected}
                type="button"
              >
                {saving ? "Submitting…" : `Submit ${selected.length} decisions`}
              </button>
            </footer>
          </section>
        </div>
      )}
      {activeReview?.voucher && (
        <PaymentVoucherReviewModal
          documents={activeReview.documents}
          error={error}
          mode="director"
          nextDisabled={
            standalone
              ? standaloneIndex >= visible.length - 1
              : reviewIndex === selected.length - 1
          }
          onApprove={() =>
            standalone ? actOnActive("approve") : recordDecision("approve")
          }
          onCancelReject={() => {
            setShowReject(false);
            setRejectReason("");
          }}
          onClose={() => {
            setReviewIndex(null);
            setStandalone(null);
            setShowReject(false);
            setRejectReason("");
          }}
          onNext={() => {
            setShowReject(false);
            setRejectReason("");
            if (standalone)
              setStandalone(
                visible[Math.min(visible.length - 1, standaloneIndex + 1)] ??
                  null,
              );
            else
              setReviewIndex((value) =>
                value === null
                  ? null
                  : Math.min(selected.length - 1, value + 1),
              );
          }}
          onOpenReject={() => setShowReject(true)}
          onPrevious={() => {
            setShowReject(false);
            setRejectReason("");
            if (standalone)
              setStandalone(visible[Math.max(0, standaloneIndex - 1)] ?? null);
            else
              setReviewIndex((value) =>
                value === null ? null : Math.max(0, value - 1),
              );
          }}
          onReject={() =>
            standalone ? actOnActive("reject") : recordDecision("reject")
          }
          onRejectReasonChange={setRejectReason}
          position={`${standalone ? standaloneIndex + 1 : (reviewIndex ?? 0) + 1} of ${standalone ? visible.length : selected.length}`}
          previousDisabled={
            standalone ? standaloneIndex <= 0 : reviewIndex === 0
          }
          rejectOpen={showReject}
          rejectReason={rejectReason}
          saving={saving}
          signatureUrl={signature?.imageUrl}
          voucher={activeReview.voucher}
        />
      )}

      {activeReview?.pettyCash && (
        <PettyCashReviewModal
          error={error}
          mode="director"
          nextDisabled={
            standalone
              ? standaloneIndex >= visible.length - 1
              : reviewIndex === selected.length - 1
          }
          onApprove={() =>
            standalone ? actOnActive("approve") : recordDecision("approve")
          }
          onCancelReject={() => {
            setShowReject(false);
            setRejectReason("");
          }}
          onClose={() => {
            setReviewIndex(null);
            setStandalone(null);
            setShowReject(false);
            setRejectReason("");
          }}
          onNext={() => {
            setShowReject(false);
            setRejectReason("");
            if (standalone)
              setStandalone(
                visible[Math.min(visible.length - 1, standaloneIndex + 1)] ??
                  null,
              );
            else
              setReviewIndex((value) =>
                value === null
                  ? null
                  : Math.min(selected.length - 1, value + 1),
              );
          }}
          onOpenReject={() => setShowReject(true)}
          onPrevious={() => {
            setShowReject(false);
            setRejectReason("");
            if (standalone)
              setStandalone(visible[Math.max(0, standaloneIndex - 1)] ?? null);
            else
              setReviewIndex((value) =>
                value === null ? null : Math.max(0, value - 1),
              );
          }}
          onReject={() =>
            standalone ? actOnActive("reject") : recordDecision("reject")
          }
          onRejectReasonChange={setRejectReason}
          position={`${standalone ? standaloneIndex + 1 : (reviewIndex ?? 0) + 1} of ${standalone ? visible.length : selected.length}`}
          previousDisabled={
            standalone ? standaloneIndex <= 0 : reviewIndex === 0
          }
          record={activeReview.pettyCash}
          rejectOpen={showReject}
          rejectReason={rejectReason}
          saving={saving}
        />
      )}

      {activeReview?.invoice && (
        <InvoicePaymentReviewModal
          error={error}
          mode="director"
          nextDisabled={
            standalone
              ? standaloneIndex >= visible.length - 1
              : reviewIndex === selected.length - 1
          }
          onClose={() => {
            setReviewIndex(null);
            setStandalone(null);
          }}
          onMarkSeen={() =>
            standalone ? actOnActive("approve") : recordDecision("approve")
          }
          onNext={() =>
            standalone
              ? setStandalone(
                  visible[Math.min(visible.length - 1, standaloneIndex + 1)] ??
                    null,
                )
              : setReviewIndex((value) =>
                  value === null
                    ? null
                    : Math.min(selected.length - 1, value + 1),
                )
          }
          onPrevious={() =>
            standalone
              ? setStandalone(visible[Math.max(0, standaloneIndex - 1)] ?? null)
              : setReviewIndex((value) =>
                  value === null ? null : Math.max(0, value - 1),
                )
          }
          position={`${standalone ? standaloneIndex + 1 : (reviewIndex ?? 0) + 1} of ${standalone ? visible.length : selected.length}`}
          previousDisabled={
            standalone ? standaloneIndex <= 0 : reviewIndex === 0
          }
          record={activeReview.invoice}
          saving={saving}
        />
      )}

      {activeReview?.cashAdvance && (
        <CashAdvanceReviewModal
          error={error}
          mode="director"
          nextDisabled={
            standalone
              ? standaloneIndex >= visible.length - 1
              : reviewIndex === selected.length - 1
          }
          onApprove={() =>
            standalone ? actOnActive("approve") : recordDecision("approve")
          }
          onCancelReject={() => {
            setShowReject(false);
            setRejectReason("");
          }}
          onClose={() => {
            setReviewIndex(null);
            setStandalone(null);
            setShowReject(false);
            setRejectReason("");
          }}
          onNext={() => {
            setShowReject(false);
            setRejectReason("");
            if (standalone)
              setStandalone(
                visible[Math.min(visible.length - 1, standaloneIndex + 1)] ??
                  null,
              );
            else
              setReviewIndex((value) =>
                value === null
                  ? null
                  : Math.min(selected.length - 1, value + 1),
              );
          }}
          onOpenReject={() => setShowReject(true)}
          onPrevious={() => {
            setShowReject(false);
            setRejectReason("");
            if (standalone)
              setStandalone(visible[Math.max(0, standaloneIndex - 1)] ?? null);
            else
              setReviewIndex((value) =>
                value === null ? null : Math.max(0, value - 1),
              );
          }}
          onReject={() =>
            standalone ? actOnActive("reject") : recordDecision("reject")
          }
          onRejectReasonChange={setRejectReason}
          position={`${standalone ? standaloneIndex + 1 : (reviewIndex ?? 0) + 1} of ${standalone ? visible.length : selected.length}`}
          previousDisabled={
            standalone ? standaloneIndex <= 0 : reviewIndex === 0
          }
          record={activeReview.cashAdvance}
          rejectOpen={showReject}
          rejectReason={rejectReason}
          saving={saving}
          signatureUrl={signature?.imageUrl}
        />
      )}

      {activeReview?.travelAllowance && (
        <TravelAllowanceReviewModal
          error={error}
          nextDisabled={
            standalone
              ? standaloneIndex >= visible.length - 1
              : reviewIndex === selected.length - 1
          }
          onApprove={() =>
            standalone ? actOnActive("approve") : recordDecision("approve")
          }
          onCancelReject={() => {
            setShowReject(false);
            setRejectReason("");
          }}
          onClose={() => {
            setReviewIndex(null);
            setStandalone(null);
            setShowReject(false);
            setRejectReason("");
          }}
          onNext={() => {
            setShowReject(false);
            setRejectReason("");
            if (standalone)
              setStandalone(
                visible[Math.min(visible.length - 1, standaloneIndex + 1)] ??
                  null,
              );
            else
              setReviewIndex((value) =>
                value === null
                  ? null
                  : Math.min(selected.length - 1, value + 1),
              );
          }}
          onOpenReject={() => setShowReject(true)}
          onPrevious={() => {
            setShowReject(false);
            setRejectReason("");
            if (standalone)
              setStandalone(visible[Math.max(0, standaloneIndex - 1)] ?? null);
            else
              setReviewIndex((value) =>
                value === null ? null : Math.max(0, value - 1),
              );
          }}
          onReject={() =>
            standalone ? actOnActive("reject") : recordDecision("reject")
          }
          onRejectReasonChange={setRejectReason}
          position={`${standalone ? standaloneIndex + 1 : (reviewIndex ?? 0) + 1} of ${standalone ? visible.length : selected.length}`}
          previousDisabled={
            standalone ? standaloneIndex <= 0 : reviewIndex === 0
          }
          record={activeReview.travelAllowance}
          rejectOpen={showReject}
          rejectReason={rejectReason}
          saving={saving}
        />
      )}

      {activeReview &&
        !activeReview.voucher &&
        !activeReview.pettyCash &&
        !activeReview.invoice &&
        !activeReview.cashAdvance &&
        !activeReview.travelAllowance && (
          <div className={styles.backdrop}>
            <section
              className={styles.detailModal}
              role="dialog"
              aria-modal="true"
            >
              <header>
                <div>
                  <p>Review details</p>
                  <h2>{activeReview.reference}</h2>
                </div>
                <span className={filterStyles.modalPaymentType}>
                  <b className={styles.typeBadge} data-type={activeReview.type}>
                    {activeReview.type}
                  </b>
                  {tabs.find((tab) => tab.value === activeReview.type)?.label}
                </span>
                <button
                  onClick={() => {
                    setReviewIndex(null);
                    setStandalone(null);
                    setShowReject(false);
                    setRejectReason("");
                  }}
                  type="button"
                >
                  ×
                </button>
              </header>
              <div className={filterStyles.directorReviewLayout}>
                <div className={styles.detailBody}>
                  <>
                    <section>
                      <h3>Request overview</h3>
                      <dl>
                        <div>
                          <dt>Requester</dt>
                          <dd>{activeReview.requester}</dd>
                        </div>
                        <div>
                          <dt>Date</dt>
                          <dd>{displayDate(activeReview.submittedAt)}</dd>
                        </div>
                        <div>
                          <dt>Programme</dt>
                          <dd>{activeReview.programme}</dd>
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
                  {activeReview.documents.length > 0 && (
                    <section>
                      <h3>Supporting documents</h3>
                      <div className={filterStyles.documentList}>
                        {activeReview.documents.map((document, index) => (
                          <a
                            download={document.download}
                            href={document.href}
                            key={`${document.name}-${index}`}
                            rel="noreferrer"
                            target="_blank"
                          >
                            <span>{document.name}</span>
                            <b>
                              {document.download ? "Download" : "Preview"} ↗
                            </b>
                          </a>
                        ))}
                      </div>
                    </section>
                  )}
                </div>
                <aside className={filterStyles.directorActionRail}>
                  {["PV", "CA"].includes(activeReview.type) && !signature && (
                    <section
                      aria-labelledby="signature-required-title"
                      className={filterStyles.signatureRequiredCard}
                      role="alert"
                    >
                      <p>
                        <i aria-hidden="true" /> Action required
                      </p>
                      <h3 id="signature-required-title">
                        Upload your signature
                      </h3>
                      <span>
                        Your signature is not set yet. Add it in Settings before
                        you can approve this{" "}
                        {activeReview.type === "PV" ? "voucher" : "request"}.
                      </span>
                      <Link href="/beta/settings/signature">
                        Go to Settings
                      </Link>
                    </section>
                  )}
                  <section className={filterStyles.directorActionCard}>
                    <p>Director action</p>
                    <h3>Approve or reject</h3>
                    <span>
                      Review the complete request details before approving it or
                      returning it with correction remarks.
                    </span>
                    <button
                      className={filterStyles.rejectButton}
                      disabled={saving}
                      onClick={() => setShowReject(true)}
                      type="button"
                    >
                      Reject
                    </button>
                    <button
                      className={filterStyles.approveButton}
                      disabled={
                        saving ||
                        (["PV", "CA"].includes(activeReview.type) && !signature)
                      }
                      onClick={() =>
                        standalone
                          ? actOnActive("approve")
                          : recordDecision("approve")
                      }
                      type="button"
                    >
                      {saving ? "Saving…" : "Approve and forward"}
                    </button>
                  </section>
                  {showReject && (
                    <section className={filterStyles.rejectPanel}>
                      <label>
                        <span>Rejection remarks *</span>
                        <textarea
                          autoFocus
                          onChange={(event) =>
                            setRejectReason(event.target.value)
                          }
                          placeholder="Explain what the requester needs to amend"
                          rows={4}
                          value={rejectReason}
                        />
                      </label>
                      <div>
                        <button
                          onClick={() => {
                            setShowReject(false);
                            setRejectReason("");
                          }}
                          type="button"
                        >
                          Cancel
                        </button>
                        <button
                          className={filterStyles.rejectButton}
                          disabled={!rejectReason.trim() || saving}
                          onClick={() =>
                            standalone
                              ? actOnActive("reject")
                              : recordDecision("reject")
                          }
                          type="button"
                        >
                          {saving
                            ? "Returning…"
                            : standalone
                              ? "Reject and return"
                              : "Confirm rejection"}
                        </button>
                      </div>
                    </section>
                  )}
                </aside>
              </div>
              <footer>
                <button
                  disabled={
                    standalone ? standaloneIndex <= 0 : reviewIndex === 0
                  }
                  onClick={() => {
                    setShowReject(false);
                    setRejectReason("");
                    if (standalone)
                      setStandalone(
                        visible[Math.max(0, standaloneIndex - 1)] ?? null,
                      );
                    else
                      setReviewIndex((value) =>
                        value === null ? null : Math.max(0, value - 1),
                      );
                  }}
                  type="button"
                >
                  Previous
                </button>
                <button
                  disabled={
                    standalone
                      ? standaloneIndex >= visible.length - 1
                      : reviewIndex === selected.length - 1
                  }
                  onClick={() => {
                    setShowReject(false);
                    setRejectReason("");
                    if (standalone)
                      setStandalone(
                        visible[
                          Math.min(visible.length - 1, standaloneIndex + 1)
                        ] ?? null,
                      );
                    else
                      setReviewIndex((value) =>
                        value === null
                          ? null
                          : Math.min(selected.length - 1, value + 1),
                      );
                  }}
                  type="button"
                >
                  Next
                </button>
                <span />
                <button
                  onClick={() => {
                    setReviewIndex(null);
                    setStandalone(null);
                    setShowReject(false);
                    setRejectReason("");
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
