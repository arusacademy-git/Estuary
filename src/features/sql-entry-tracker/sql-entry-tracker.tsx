"use client";

import Image from "next/image";
import { ListPagination } from "@/components/ui/list-pagination/list-pagination";
import { useListPagination } from "@/components/ui/list-pagination/use-list-pagination";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import type {
  SqlEntryPaymentType,
  SqlEntryRecord,
  SqlEntryTrackingEntry,
} from "@/domain/sql-entry-tracker/types";
import {
  fetchSqlEntryTracking,
  saveSqlEntryTracking,
} from "@/data/sql-entry-tracker/api";
import { fetchInvoicePayments } from "@/data/payment-requests/invoice-payment/api";
import { fetchTravelAllowances } from "@/data/payment-requests/travel-allowance/api";
import { fetchCashAdvances } from "@/data/payment-requests/cash-advance/cash-advance-api";
import { fetchClaimRequests } from "@/data/payment-requests/claims/api";
import { fetchPettyCashRequests } from "@/data/payment-requests/petty-cash/api";
import { usePaymentVouchers } from "@/features/payment-voucher/hooks/use-payment-vouchers";
import {
  betaAccounts,
  readBetaSession,
  type BetaAccount,
} from "@/lib/auth/beta-accounts";

import styles from "./sql-entry-tracker.module.css";

const paymentTypes: Array<{
  value: SqlEntryPaymentType;
  label: string;
  short: string;
  colour: string;
}> = [
    {
      value: "PAYMENT_VOUCHER",
      label: "Payment Vouchers",
      short: "PV",
      colour: "#07456b",
    },
    {
      value: "INVOICE_PAYMENT",
      label: "Invoice Payments",
      short: "INV",
      colour: "#0c6f50",
    },
    {
      value: "TRAVEL_ALLOWANCE",
      label: "Travel Allowances",
      short: "TA",
      colour: "#f29221",
    },
    {
      value: "CASH_ADVANCE",
      label: "Cash Advances",
      short: "CA",
      colour: "#db224a",
    },
    { value: "PETTY_CASH", label: "Petty Cash", short: "PC", colour: "#ffffff" },
    { value: "CLAIM", label: "Claims", short: "CL", colour: "#000000" },
  ];

type TrackerRecord = SqlEntryRecord & { purpose?: string };

function currency(amount: number) {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(amount);
}

function displayDate(value: string) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-MY", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}

function accountName(accountId: string) {
  return (
    betaAccounts.find((account) => account.id === accountId)?.name ?? accountId
  );
}

function dateOnly(value?: string) {
  return value?.slice(0, 10) ?? "";
}

function applyTrackingEntries(
  records: TrackerRecord[],
  entries: SqlEntryTrackingEntry[],
) {
  const bySubmission = new Map(
    entries.map((entry) => [entry.submissionId, entry]),
  );
  return records.map((record) => ({
    ...record,
    ...bySubmission.get(record.submissionId),
  }));
}

export function SqlEntryTracker() {
  const router = useRouter();
  const [account] = useState<BetaAccount | null>(() => readBetaSession());
  const { records: paymentVouchers, isLoading: vouchersLoading } =
    usePaymentVouchers();
  const [records, setRecords] = useState<TrackerRecord[]>([]);
  const [trackingEntries, setTrackingEntries] = useState<
    SqlEntryTrackingEntry[]
  >([]);
  const [activeType, setActiveType] = useState<"ALL" | SqlEntryPaymentType>(
    "ALL",
  );
  const [search, setSearch] = useState("");
  const [paidMonth, setPaidMonth] = useState("ALL");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{
    saved: number;
    failed: number;
  } | null>(null);

  useEffect(() => {
    if (!account) {
      router.replace("/beta");
      return;
    }
    if (account.role !== "finance") {
      router.replace("/beta/dashboard");
      return;
    }

    let active = true;
    Promise.all([
      fetchInvoicePayments({
        role: "finance",
        userId: account.id,
        includeAll: true,
      }),
      fetchTravelAllowances({
        role: "finance",
        userId: account.id,
        includeAll: true,
      }),
      fetchCashAdvances({
        role: "finance",
        userId: account.id,
        includeAll: true,
      }),
      fetchPettyCashRequests({
        role: "finance",
        userId: account.id,
        includeAll: true,
      }),
      fetchClaimRequests({ role: "finance", userId: account.id }),
      fetchSqlEntryTracking(account.id),
    ])
      .then(
        ([invoices, travel, cashAdvances, pettyCash, claims, savedEntries]) => {
          if (!active) return;
          setTrackingEntries(savedEntries);
          const items: TrackerRecord[] = [
            ...invoices
              .filter((record) => record.status === "COMPLETED")
              .map((record) => ({
                submissionId: record.id,
                referenceNumber: record.requestNumber,
                paymentType: "INVOICE_PAYMENT" as const,
                requesterName: record.staffName,
                programme: record.projectName,
                purpose: record.purpose,
                amount: record.totalAmount,
                paymentDate: dateOnly(
                  record.financePaymentDate ||
                  record.financeVerifiedAt ||
                  record.updatedAt,
                ),
                status: "PENDING_ENTRY" as const,
                sqlReference: "",
                recordedAt: "",
                notes: "",
                updatedByName: "",
                updatedAt: "",
                detailHref: `/beta/payment-records/invoice-payments/${encodeURIComponent(record.id)}`,
              })),
            ...travel
              .filter((record) => record.status === "COMPLETED")
              .map((record) => ({
                submissionId: record.id,
                referenceNumber: record.requestNumber,
                paymentType: "TRAVEL_ALLOWANCE" as const,
                requesterName: record.requesterName,
                programme: record.lines[0]?.projectName ?? "Unassigned",
                purpose: [
                  ...new Set(
                    record.lines.map((line) => line.reason).filter(Boolean),
                  ),
                ].join("; "),
                amount: record.totalAmount,
                paymentDate: dateOnly(
                  record.financePaymentDate ||
                  record.financeVerifiedAt ||
                  record.updatedAt,
                ),
                status: "PENDING_ENTRY" as const,
                sqlReference: "",
                recordedAt: "",
                notes: "",
                updatedByName: "",
                updatedAt: "",
                detailHref: `/beta/payment-records/travel-allowances/${encodeURIComponent(record.id)}`,
              })),
            ...cashAdvances
              .filter((record) => record.status === "COMPLETED")
              .map((record) => ({
                submissionId: record.id,
                referenceNumber: record.requestNumber,
                paymentType: "CASH_ADVANCE" as const,
                requesterName: record.requesterName,
                programme: record.projectName,
                purpose: record.purpose,
                amount: record.totalAmount,
                paymentDate: dateOnly(record.financePaidAt),
                status: "PENDING_ENTRY" as const,
                sqlReference: "",
                recordedAt: "",
                notes: "",
                updatedByName: "",
                updatedAt: "",
                detailHref: `/beta/payment-records/cash-advances/${encodeURIComponent(record.id)}`,
              })),
            ...pettyCash
              .filter((record) =>
                ["PAID", "RECONCILED"].includes(record.status),
              )
              .map((record) => ({
                submissionId: record.id,
                referenceNumber: record.requestNumber,
                paymentType: "PETTY_CASH" as const,
                requesterName: record.requesterName,
                programme: record.lines[0]?.division ?? record.location,
                purpose: record.lines
                  .map((line) => line.details)
                  .filter(Boolean)
                  .join("; "),
                amount: record.totalAmount,
                paymentDate: dateOnly(record.paymentDate || record.paidAt),
                status: "PENDING_ENTRY" as const,
                sqlReference: "",
                recordedAt: "",
                notes: "",
                updatedByName: "",
                updatedAt: "",
                detailHref: `/beta/payment-records/petty-cash/${encodeURIComponent(record.id)}`,
              })),
            ...claims
              .filter((record) => record.status === "COMPLETED")
              .map((record) => ({
                submissionId: record.id,
                referenceNumber: record.claimNumber,
                paymentType: "CLAIM" as const,
                requesterName: record.requesterName,
                programme: record.lines[0]?.division ?? "Unassigned",
                purpose: record.lines
                  .map((line) => line.details)
                  .filter(Boolean)
                  .join("; "),
                amount: record.totalAmount,
                paymentDate: dateOnly(
                  record.paymentDate ||
                  record.financeProcessedAt ||
                  record.updatedAt,
                ),
                status: "PENDING_ENTRY" as const,
                sqlReference: "",
                recordedAt: "",
                notes: "",
                updatedByName: "",
                updatedAt: "",
                detailHref: `/beta/payment-records/claims/${encodeURIComponent(record.id)}`,
              })),
          ];
          setRecords((current) =>
            applyTrackingEntries(
              [
                ...current.filter(
                  (record) => record.paymentType === "PAYMENT_VOUCHER",
                ),
                ...items,
              ],
              savedEntries,
            ),
          );
        },
      )
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "The SQL Entry Tracker could not be loaded.",
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [account, router]);

  useEffect(() => {
    if (!account || account.role !== "finance" || vouchersLoading) return;
    let cancelled = false;
    const voucherRecords: TrackerRecord[] = paymentVouchers
      .filter((record) => record.status === "COMPLETED")
      .map((record) => ({
        submissionId: record.id,
        referenceNumber: record.voucherNumber,
        paymentType: "PAYMENT_VOUCHER",
        requesterName: accountName(record.submitterId),
        programme: record.division || "Unassigned",
        purpose: record.purpose,
        amount: record.amount,
        paymentDate: dateOnly(record.paymentDate),
        status: "PENDING_ENTRY",
        sqlReference: "",
        recordedAt: "",
        notes: "",
        updatedByName: "",
        updatedAt: "",
        detailHref: `/beta/payment-vouchers/${encodeURIComponent(record.id)}`,
      }));
    Promise.resolve().then(() => {
      if (cancelled) return;
      setRecords((current) =>
        applyTrackingEntries(
          [
            ...current.filter(
              (record) => record.paymentType !== "PAYMENT_VOUCHER",
            ),
            ...voucherRecords,
          ],
          trackingEntries,
        ),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [account, paymentVouchers, trackingEntries, vouchersLoading]);

  const queue = useMemo(
    () =>
      records.filter((record) =>
        ["PENDING_ENTRY", "NEEDS_CORRECTION"].includes(record.status),
      ),
    [records],
  );
  const visibleRecords = useMemo(() => {
    const query = search.trim().toLowerCase();
    return queue
      .filter(
        (record) =>
          (activeType === "ALL" || record.paymentType === activeType) &&
          (paidMonth === "ALL" || record.paymentDate.startsWith(paidMonth)) &&
          (!query ||
            [
              record.referenceNumber,
              record.requesterName,
              record.purpose || "",
              record.programme,
            ].some((value) => value.toLowerCase().includes(query))),
      )
      .sort(
        (a, b) =>
          (a.paymentDate || "9999").localeCompare(b.paymentDate || "9999") ||
          a.referenceNumber.localeCompare(b.referenceNumber),
      );
  }, [queue, activeType, paidMonth, search]);
  const pagination = useListPagination(visibleRecords, 10);
  const selectedRecords = visibleRecords.filter((record) =>
    selectedIds.includes(record.submissionId),
  );
  const pageIds = pagination.pageRecords.map((record) => record.submissionId);
  const allVisibleSelected =
    pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
  const months = [
    ...new Set(
      queue.map((record) => record.paymentDate.slice(0, 7)).filter(Boolean),
    ),
  ]
    .sort()
    .reverse();
  const today = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Kuala_Lumpur",
  }).format(new Date());
  const recordedThisMonth = records.filter(
    (record) =>
      record.status === "RECORDED_IN_SQL_SYSTEM" &&
      record.recordedAt.startsWith(today.slice(0, 7)),
  ).length;
  function toggleRecord(id: string) {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  }
  function toggleVisibleRecords() {
    setSelectedIds((current) =>
      allVisibleSelected
        ? current.filter((id) => !pageIds.includes(id))
        : [...new Set([...current, ...pageIds])],
    );
  }
  function changeFilters(update: () => void) {
    update();
    setSelectedIds([]);
    setNotice(null);
  }
  async function markDone(items: TrackerRecord[]) {
    if (!account || saving || !items.length) return;
    setSaving(true);
    setError("");
    setNotice(null);
    const results = await Promise.allSettled(
      items.map((record) =>
        saveSqlEntryTracking({
          userId: account.id,
          submissionId: record.submissionId,
          status: "RECORDED_IN_SQL_SYSTEM",
          sqlReference: record.sqlReference,
          recordedAt: today,
          notes: record.notes,
        }),
      ),
    );
    const saved = results.flatMap((result) =>
      result.status === "fulfilled" ? [result.value] : [],
    );
    const savedIds = new Set(saved.map((item) => item.submissionId));
    if (saved.length) {
      setRecords((current) => applyTrackingEntries(current, saved));
      setTrackingEntries((current) => [
        ...current.filter((item) => !savedIds.has(item.submissionId)),
        ...saved,
      ]);
      setSelectedIds((current) => current.filter((id) => !savedIds.has(id)));
    }
    const failed = results.length - saved.length;
    setNotice({ saved: saved.length, failed });
    if (failed) {
      const first = results.find((result) => result.status === "rejected");
      setError(
        first?.status === "rejected" && first.reason instanceof Error
          ? first.reason.message
          : "Some payments could not be saved. Please try again.",
      );
    }
    setSaving(false);
  }
  if (!account || account.role !== "finance") return null;
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>FINANCE · SQL ENTRY TRACKER</p>
          <h1>SQL Entry Tracker</h1>
          <p className={styles.description}>
            Completed payments that still need to be keyed into the SQL System.
            Mark them done once they are recorded.
          </p>
        </div>
        <div className={styles.waitingCard}>
          <Image
            src="/assets/icons/sql-tile.png"
            width={36}
            height={36}
            alt=""
          />
          <span>Waiting for SQL entry</span>
          <strong>{queue.length}</strong>
          <small>
            {currency(queue.reduce((sum, record) => sum + record.amount, 0))} ·{" "}
            {recordedThisMonth} recorded this month
          </small>
        </div>
      </header>
      <section className={styles.recordsPanel}>
        <div className={styles.panelHeading}>
          <div>
            <p className={styles.eyebrow}>SQL QUEUE</p>
            <h2>Payments to record</h2>
            <p>
              Tick several to mark them done together, or mark one at a time.
            </p>
          </div>
          <span>Oldest payment first</span>
        </div>
        <div className={styles.filters}>
          <input
            aria-label="Search payments"
            placeholder="Search reference, requester or purpose…"
            value={search}
            onChange={(event) =>
              changeFilters(() => setSearch(event.target.value))
            }
          />
          <select
            aria-label="Payment type"
            value={activeType}
            onChange={(event) =>
              changeFilters(() =>
                setActiveType(
                  event.target.value as "ALL" | SqlEntryPaymentType,
                ),
              )
            }
          >
            <option value="ALL">All payment types</option>
            {paymentTypes.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Paid month"
            value={paidMonth}
            onChange={(event) =>
              changeFilters(() => setPaidMonth(event.target.value))
            }
          >
            <option value="ALL">Any paid month</option>
            {months.map((month) => (
              <option key={month} value={month}>
                {new Date(`${month}-01T12:00:00`).toLocaleDateString("en-MY", {
                  month: "long",
                  year: "numeric",
                })}
              </option>
            ))}
          </select>
        </div>
        {notice && (
          <div
            className={`${styles.notice} ${notice.failed ? styles.partialNotice : ""}`}
            role="status"
          >
            <span aria-hidden="true">{notice.failed ? "!" : "✓"}</span>
            <p>
              {notice.saved > 0 && (
                <>
                  <strong>
                    {notice.saved} {notice.saved === 1 ? "payment" : "payments"}{" "}
                    marked as recorded
                  </strong>{" "}
                  in the SQL System.
                </>
              )}
              {notice.failed > 0 && (
                <>
                  {" "}
                  {notice.failed}{" "}
                  {notice.failed === 1 ? "payment was" : "payments were"} not
                  saved. Please retry.
                </>
              )}
            </p>
            <button
              type="button"
              onClick={() => {
                setNotice(null);
                setError("");
              }}
            >
              Dismiss
            </button>
          </div>
        )}
        {error && (
          <p className={styles.errorMessage} role="alert">
            {error}
          </p>
        )}
        {isLoading || vouchersLoading ? (
          <div className={styles.emptyState} role="status">
            <span className={styles.spinner} />
            <strong>Loading payments</strong>
            <span>Reading the SQL entry queue…</span>
          </div>
        ) : (
          <>
            <div className={styles.tableWrap}>
              <table>
                <thead>
                  <tr>
                    <th className={styles.checkboxCell}>
                      <input
                        aria-label="Select all payments on this page"
                        checked={allVisibleSelected}
                        disabled={saving || !pageIds.length}
                        type="checkbox"
                        onChange={toggleVisibleRecords}
                      />
                    </th>
                    <th>Reference</th>
                    <th>Requester</th>
                    <th>Amount</th>
                    <th>Paid on</th>
                    <th>Purpose</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pagination.pageRecords.map((record) => (
                    <tr
                      key={record.submissionId}
                      data-selected={selectedIds.includes(record.submissionId)}
                    >
                      <td className={styles.checkboxCell}>
                        <input
                          aria-label={`Select ${record.referenceNumber}`}
                          checked={selectedIds.includes(record.submissionId)}
                          disabled={saving}
                          type="checkbox"
                          onChange={() => toggleRecord(record.submissionId)}
                        />
                      </td>
                      <td className={styles.reference}>
                        {record.referenceNumber}
                      </td>
                      <td>{record.requesterName}</td>
                      <td className={styles.amount}>
                        {currency(record.amount)}
                      </td>
                      <td className={styles.paidDate}>
                        {displayDate(record.paymentDate)}
                        <small>{paymentAge(record.paymentDate, today)}</small>
                      </td>
                      <td className={styles.purpose}>
                        {record.purpose || "Not recorded"}
                      </td>
                      <td>
                        <button
                          className={styles.doneButton}
                          type="button"
                          disabled={saving}
                          onClick={() => void markDone([record])}
                        >
                          ✓ Done
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!visibleRecords.length && (
                <div className={styles.emptyState}>
                  <strong>
                    {queue.length
                      ? "No matching payments"
                      : "All payments are recorded"}
                  </strong>
                  <span>
                    {queue.length
                      ? "Try another payment type, paid month or search."
                      : "New completed payments will appear here."}
                  </span>
                </div>
              )}
            </div>
            {selectedRecords.length > 0 && (
              <div className={styles.bulkBar}>
                <div>
                  <strong>{selectedRecords.length} selected</strong>
                  <span>
                    {currency(
                      selectedRecords.reduce(
                        (sum, record) => sum + record.amount,
                        0,
                      ),
                    )}
                  </span>
                </div>
                <div>
                  <button
                    className={styles.clearButton}
                    type="button"
                    disabled={saving}
                    onClick={() => setSelectedIds([])}
                  >
                    Clear
                  </button>
                  <button
                    className={styles.bulkButton}
                    type="button"
                    disabled={saving}
                    onClick={() => void markDone(selectedRecords)}
                  >
                    {saving
                      ? "Saving…"
                      : `Mark ${selectedRecords.length} as done`}
                  </button>
                </div>
              </div>
            )}
            {pagination.totalRecords > 0 ? (
              <ListPagination
                currentPage={pagination.currentPage}
                firstRecord={pagination.firstRecord}
                lastRecord={pagination.lastRecord}
                pageCount={pagination.pageCount}
                pageSize={pagination.pageSize}
                totalRecords={pagination.totalRecords}
                onPageChange={pagination.setPage}
                onPageSizeChange={pagination.setPageSize}
              />
            ) : (
              <p className={styles.emptyFooter}>
                Showing 0 of 0 payments to record
              </p>
            )}
            {pagination.wasLimited && (
              <p className={styles.limitNote}>
                Showing the first 1,000 matching payments. Narrow the filters to
                find other payments.
              </p>
            )}
          </>
        )}
      </section>
    </div>
  );
}
export function paymentAge(paidDate: string, today: string) {
  if (!paidDate) return "Date not recorded";
  const days = Math.floor(
    (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${paidDate}T00:00:00Z`)) /
    86400000,
  );
  return !Number.isFinite(days)
    ? "Date not recorded"
    : days < 0
      ? "Future payment date"
      : days === 0
        ? "Today"
        : days === 1
          ? "1 day ago"
          : `${days} days ago`;
}
