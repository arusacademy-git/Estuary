"use client";
import { ApprovalResultBanner, useFinanceActionFeedback } from "@/features/payment-request/components/shared/approval-result-banner";
import { invoiceCanProcess } from "@/domain/payment-requests/invoice-payment/workflow";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  populateMaybankTemplate,
  printBankChecklist,
} from "@/features/payment-request/components/finance-pending-processing/finance-payment-method-dialog";
import {
  fetchFinanceDashboard,
  fetchFinanceBankGroups,
  type FinanceBankGroup,
  financeCompletedStatuses,
  financeNeedsProcessing,
  financeOverviewGroup,
  financeOverviewAction,
  type FinanceOverviewGroup,
} from "@/data/dashboard/finance-dashboard-api";
import {
  managerTypeCodes,
  managerTypeLabels,
  type ManagerDashboardRecord,
} from "@/data/dashboard/manager-dashboard-api";
import { directorAttention } from "@/data/dashboard/director-dashboard-api";
import type { BetaAccount } from "@/lib/auth/beta-accounts";
import type { CashAdvanceRecord } from "@/domain/payment-requests/cash-advance/types";
import { cashAdvanceReconciliationDueAt } from "@/domain/payment-requests/cash-advance/policy";
import { fetchSqlEntryTracking } from "@/data/sql-entry-tracker/api";
import {
  FinancePendingProcessing,
  openFinanceProcessingReview,
} from "@/features/payment-request/components/finance-pending-processing/finance-pending-processing";
import { MyRequestAction } from "@/features/payment-records/components/shared/my-request-action";
import { DirectorDashboardOrgOverview } from "../director/director-dashboard-org-overview";
import { FinanceProgrammeBudgets } from "./finance-programme-budgets";
import styles from "./finance-dashboard.module.css";
const money = (n: number) =>
  new Intl.NumberFormat("en-MY", { style: "currency", currency: "MYR" }).format(
    n,
  );
const date = (value?: string) =>
  value && Number.isFinite(Date.parse(value))
    ? new Date(value).toLocaleDateString("en-MY", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "Not recorded";
const monthKey = (value: string | Date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kuala_Lumpur",
    year: "numeric",
    month: "2-digit",
  })
    .format(new Date(value))
    .slice(0, 7);
const cards: {
  key: FinanceOverviewGroup;
  title: string;
  copy: string;
  icon: string;
  color: string;
}[] = [
  {
    key: "PENDING",
    title: "Pending processing",
    copy: "Waiting for a Finance action",
    icon: "in-progress-clock-icon.png",
    color: "#bd6500",
  },
  {
    key: "SENT",
    title: "Sent to Director",
    copy: "Processed · awaiting bank approval via Slack",
    icon: "send-to-director-tile@4x.png",
    color: "#7739e8",
  },
  {
    key: "REJECTED",
    title: "Rejected",
    copy: "Requester submits a new form",
    icon: "rejected-inactive-shield-white.png",
    color: "#e01b42",
  },
  {
    key: "UNRECONCILED",
    title: "Unreconciled",
    copy: "CA / PC receipts outstanding",
    icon: "reconciliation-sync-white.png",
    color: "#2458ff",
  },
  {
    key: "COMPLETED",
    title: "Completed",
    copy: "Paid or fully closed",
    icon: "completed-check-icon.png",
    color: "#008552",
  },
];
const actionLabels: Record<string, string> = {
  PROCESS: "Process",
  RECONCILE: "Review",
  GENERATE_PV: "Generate PV",
  UPLOAD_PROOF: "Upload proof",
  REVIEW_PROOF: "Review proof",
  VERIFY_SIGNED_PV: "Verify PV",
  VERIFY_REQUEST: "Verify",
  VIEW: "View",
};
function Icon({ file }: { file: string }) {
  return file.endsWith("-white.png") ? (
    <i
      aria-hidden="true"
      className={styles.publicIcon}
      style={{ "--icon": `url("/assets/icons/${file}")` } as CSSProperties}
    />
  ) : (
    <img
      alt=""
      aria-hidden="true"
      className={styles.publicImage}
      width={32}
      height={32}
      src={`/assets/icons/${file}`}
    />
  );
}
export function financeReconciliationDeadline(record: CashAdvanceRecord) {
  const paidAt =
    record.paymentMadeAt ?? record.bankApprovedAt ?? record.financePaidAt;
  try {
    const value =
      record.reconciliationDueAt ??
      (paidAt ? cashAdvanceReconciliationDueAt(paidAt) : undefined);
    const due = value ? new Date(value) : null;
    return due && Number.isFinite(due.getTime()) ? due : null;
  } catch {
    return null;
  }
}

function financeCanAct(record: ManagerDashboardRecord, actorId: string) {
  return record.type === "INVOICE_PAYMENT"
    ? invoiceCanProcess(
        { staffId: record.requesterId, status: record.status },
        actorId,
      )
    : financeNeedsProcessing(record);
}
export function FinanceDashboard({ account }: { account: BetaAccount }) {
  const feedback = useFinanceActionFeedback();
  const [records, setRecords] = useState<ManagerDashboardRecord[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [sqlCount, setSqlCount] = useState<number | null>(null);
  const [now, setNow] = useState(() => new Date()),
    [insights, setInsights] = useState(false),
    [revision, setRevision] = useState(0);
  const [filter, setFilter] = useState<FinanceOverviewGroup | null>(null),
    [type, setType] = useState("ALL"),
    [action, setAction] = useState("ALL"),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(1),
    [pageSize, setPageSize] = useState(10);
  const [selection, setSelection] = useState<{ scope: string; keys: string[] }>(
    { scope: "", keys: [] },
  );
  const tableRef = useRef<HTMLElement>(null);
  const [recordView, setRecordView] = useState<"payment" | "batch">("payment");
  const [bankGroups, setBankGroups] = useState<FinanceBankGroup[]>([]);
  const [batchError, setBatchError] = useState("");
  useEffect(() => {
    let active = true;
    const load = () =>
      fetchFinanceBankGroups()
        .then((groups) => {
          if (active) {
            setBankGroups(groups);
            setBatchError("");
          }
        })
        .catch((e) => {
          if (active)
            setBatchError(
              e instanceof Error ? e.message : "Could not load bank groups.",
            );
        });
    void load();
    const timer = window.setInterval(load, 30000);
    window.addEventListener("estuary:finance-queue-changed", load);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("estuary:finance-queue-changed", load);
    };
  }, [account.id]);
  useEffect(() => {
    let active = true,
      busy = false;
    async function load() {
      if (busy) return;
      busy = true;
      try {
        const data = await fetchFinanceDashboard(account);
        if (active) {
          setRecords(data);
          setError("");
        }
      } catch (e) {
        if (active)
          setError(
            e instanceof Error
              ? e.message
              : "Finance overview could not be loaded.",
          );
      } finally {
        busy = false;
        if (active) setLoading(false);
      }
    }
    void load();
    const timer = window.setInterval(load, 30000);
    const refresh = () => void load();
    window.addEventListener("focus", refresh);
    window.addEventListener("estuary:finance-queue-changed", refresh);
    window.addEventListener("estuary:action-counts-changed", refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("estuary:finance-queue-changed", refresh);
      window.removeEventListener("estuary:action-counts-changed", refresh);
    };
  }, [account, revision]);
  useEffect(() => {
    let active = true;
    fetchSqlEntryTracking(account.id)
      .then((entries) => {
        if (active)
          setSqlCount(
            entries.filter((e) =>
              ["PENDING_ENTRY", "NEEDS_CORRECTION"].includes(e.status),
            ).length,
          );
      })
      .catch(() => {
        if (active) setSqlCount(null);
      });
    return () => {
      active = false;
    };
  }, [account.id, revision]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  const counts = Object.fromEntries(
    cards.map((card) => [
      card.key,
      records.filter((r) => financeOverviewGroup(r) === card.key).length,
    ]),
  ) as Record<FinanceOverviewGroup, number>;
  const bulkKeys = useMemo(
    () => financeBulkPaymentKeys(bankGroups),
    [bankGroups],
  );
  const oneByOneCount = records.filter(
    (record) =>
      financeOverviewGroup(record) === "SENT" &&
      !bulkKeys.has(`${managerTypeCodes[record.type]}:${record.id}`),
  ).length;
  const batchCount = bankGroups.filter(
    (group) =>
      group.method === "bulk" &&
      group.status !== "CANCELLED" &&
      (group.status === "RESERVED" ||
        group.items.some(
          (item) =>
            financeOverviewGroup({
              type: (
                {
                  PV: "PAYMENT_VOUCHER",
                  INV: "INVOICE_PAYMENT",
                  TA: "TRAVEL_ALLOWANCE",
                  CA: "CASH_ADVANCE",
                  PC: "PETTY_CASH",
                  CL: "EXPENSE_CLAIM",
                } as const
              )[item.type],
              status: item.status,
            }) === "SENT",
        )),
  ).length;
  const filtered = useMemo(
    () =>
      records
        .filter(
          (r) =>
            (!filter || financeOverviewGroup(r) === filter) &&
            (filter !== "SENT" ||
              !bulkKeys.has(`${managerTypeCodes[r.type]}:${r.id}`)) &&
            (type === "ALL" || r.type === type) &&
            (action === "ALL" || financeOverviewAction(r) === action) &&
            `${r.reference} ${r.requesterName} ${r.purpose}`
              .toLowerCase()
              .includes(search.trim().toLowerCase()),
        )
        .sort((a, b) => {
          const ap = financeCanAct(a, account.id),
            bp = financeCanAct(b, account.id);
          return (
            Number(bp) - Number(ap) ||
            (ap
              ? (a.submittedAt || a.updatedAt).localeCompare(
                  b.submittedAt || b.updatedAt,
                )
              : b.updatedAt.localeCompare(a.updatedAt))
          );
        }),
    [records, filter, type, action, search, account.id, bulkKeys],
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize)),
    currentPage = Math.min(page, pageCount),
    rows = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const scope = JSON.stringify([
    filter,
    type,
    action,
    search,
    records.map((r) => [r.type, r.id, r.status, r.updatedAt]),
  ]);
  const selectedKeys = selection.scope === scope ? selection.keys : [];
  const key = (r: ManagerDashboardRecord) =>
    `${managerTypeCodes[r.type]}:${r.id}`;
  const selected = filtered.filter(
    (r) => financeCanAct(r, account.id) && selectedKeys.includes(key(r)),
  );
  const selectable = rows.filter((r) => financeCanAct(r, account.id)),
    allChecked =
      selectable.length > 0 &&
      selectable.every((r) => selectedKeys.includes(key(r)));
  function select(keys: string[]) {
    setSelection({ scope, keys });
  }
  function changeFilter(value: FinanceOverviewGroup | null) {
    setFilter(value);
    setPage(1);
    setSelection({ scope: "", keys: [] });
  }
  function reviewSelected() {
    if (!selected.length) return;
    window.dispatchEvent(
      new CustomEvent("estuary:finance-review-request", {
        detail: { keys: selected.map(key) },
      }),
    );
  }
  const monthly = Array.from({ length: 6 }, (_, index) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
    const total = records
      .filter(
        (r) =>
          financeCompletedStatuses.has(r.status) &&
          monthKey(r.updatedAt) === monthKey(d),
      )
      .reduce((sum, r) => sum + r.amount, 0);
    return { label: d.toLocaleDateString("en-MY", { month: "short" }), total };
  });
  const max = Math.max(1, ...monthly.map((m) => m.total));
  const attentionCounts = records.reduce(
    (sum, record) => {
      const flags = directorAttention(record, now);
      for (const key of [
        "APPROVAL",
        "FINANCE",
        "RECONCILIATION",
        "REJECTED",
      ] as const)
        if (flags[key]) sum[key] += 1;
      return sum;
    },
    { APPROVAL: 0, FINANCE: 0, RECONCILIATION: 0, REJECTED: 0 },
  );
  const attentionChips = [
    {
      key: "APPROVAL" as const,
      label: "Delayed approvals",
      note: "No recorded update for 7 days or more",
    },
    {
      key: "FINANCE" as const,
      label: "Finance too long",
      note: "No recorded update for 5 days or more",
    },
    {
      key: "RECONCILIATION" as const,
      label: "Reconciliation 30+ days",
      note: "No recorded update for 30 days or more",
    },
    {
      key: "REJECTED" as const,
      label: "Rejected this month",
      note: "Rejected records updated this month",
    },
  ];
  const title = filter
    ? filter === "SENT"
      ? "Payments waiting for Director approval"
      : cards.find((c) => c.key === filter)!.title
    : "All payment requests";
  if (loading)
    return (
      <main className={styles.loading} role="status">
        Loading Finance workspace…
      </main>
    );
  return (
    <main className={styles.dashboard}>
      <section className={styles.hero}>
        <div>
          <p>
            {now.getHours() < 12
              ? "Good morning"
              : now.getHours() < 18
                ? "Good afternoon"
                : "Good evening"}
            , {account.name.split(" ")[0]} · {date(now.toISOString())}
          </p>
          <h1>{insights ? "Organisation insights" : "Finance workspace"}</h1>
          <span>
            Verify, process and record payments across Estuary, all from this
            page.
          </span>
        </div>
        <div className={styles.heroActions}>
          {insights ? (
            <button type="button" onClick={() => setInsights(false)}>
              ← Back to overview
            </button>
          ) : (
            <button type="button" className={styles.guide} disabled>
              How it works · step-by-step guide
            </button>
          )}
        </div>
      </section>
      {insights && error && (
        <p className={styles.error} role="alert">
          {error}{" "}
          <button type="button" onClick={() => setRevision((v) => v + 1)}>
            Retry
          </button>
        </p>
      )}
      {insights ? (
        <>
          <DirectorDashboardOrgOverview
            account={account}
            now={now}
            records={records}
          />
          <FinanceProgrammeBudgets accountId={account.id} />
        </>
      ) : (
        <>
          <section className={styles.insightCard}>
            <div>
              <h2 className={styles.insightHeading}>
                <Icon file="accounting-codes-tile.png" />
                Organisation insights
              </h2>
              <p>
                Spending by project, payment types and what is stuck across
                every team.
              </p>
              <div className={styles.insightChips}>
                {attentionChips.map((chip) => (
                  <span key={chip.key} data-tone={chip.key} title={chip.note}>
                    <strong>{attentionCounts[chip.key]}</strong>
                    {chip.label}
                  </span>
                ))}
              </div>
            </div>
            <button type="button" onClick={() => setInsights(true)}>
              View org insights →
            </button>
          </section>
          <div className={styles.statGrid}>
            {cards.map((card) => (
              <button
                key={card.key}
                type="button"
                aria-pressed={filter === card.key}
                className={styles.statCard}
                style={{ "--tone": card.color } as CSSProperties}
                onClick={() =>
                  changeFilter(filter === card.key ? null : card.key)
                }
              >
                <span>
                  {card.title}
                  <Icon file={card.icon} />
                </span>
                <strong>{counts[card.key]}</strong>
                <small>{card.copy}</small>
                {filter === card.key && <em>Showing below ↓</em>}
              </button>
            ))}
          </div>
          <section
            ref={tableRef}
            className={styles.queueCard}
            aria-label="Finance payment requests"
          >
            <header className={styles.tableHeader}>
              <div>
                <h2>{title}</h2>
                <p>
                  {filter === "PENDING"
                    ? "Oldest submitted first. Tick requests to review their Finance actions together."
                    : filter === "SENT"
                      ? recordView === "batch"
                        ? "One row per Maybank upload. Resume a batch, confirm the bank outcome or review its Slack send."
                        : "Payments you paid one at a time in Maybank2u Biz."
                      : "Select a stat to filter, or show all request statuses."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  changeFilter(null);
                  setType("ALL");
                  setAction("ALL");
                  setSearch("");
                }}
              >
                Show all statuses
              </button>
            </header>
            <div
              className={styles.recordTabs}
              role="tablist"
              aria-label="Finance records view"
            >
              <button
                type="button"
                role="tab"
                aria-selected={recordView === "payment"}
                onClick={() => setRecordView("payment")}
              >
                {filter === "SENT" ? (
                  <>
                    One-by-one <small>{oneByOneCount}</small>
                  </>
                ) : (
                  "By payment"
                )}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={recordView === "batch"}
                onClick={() => setRecordView("batch")}
              >
                By batch {filter === "SENT" && <small>{batchCount}</small>}
              </button>
            </div>
            {error && (
              <p className={styles.error} role="alert">
                {error}{" "}
                <button type="button" onClick={() => setRevision((v) => v + 1)}>
                  Retry
                </button>
              </p>
            )}
            {feedback.result && (
              <div className={styles.actionFeedback}>
                <ApprovalResultBanner result={feedback.result} variant="inline" onDismiss={feedback.dismiss} />
              </div>
            )}
            {recordView === "batch" ? (
              <FinanceBankGroups
                groups={bankGroups}
                error={batchError}
                filter={filter}
              />
            ) : (
              <>
                <div className={styles.filters}>
                  <label>
                    Search
                    <input
                      value={search}
                      placeholder="Search reference or name"
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setSelection({ scope: "", keys: [] });
                        setPage(1);
                      }}
                    />
                  </label>
                  <label>
                    Payment type
                    <select
                      value={type}
                      onChange={(e) => {
                        setType(e.target.value);
                        setSelection({ scope: "", keys: [] });
                        setPage(1);
                      }}
                    >
                      <option value="ALL">All payment types</option>
                      {Object.entries(managerTypeLabels).map(
                        ([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                  <label>
                    Finance action
                    <select
                      value={action}
                      onChange={(e) => {
                        setAction(e.target.value);
                        setSelection({ scope: "", keys: [] });
                        setPage(1);
                      }}
                    >
                      <option value="ALL">All Finance actions</option>
                      {Object.entries(actionLabels).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {(!filter || filter === "SENT") && bankGroups.filter(group => group.method === "individual" && ["RESERVED", "SEND_UNCERTAIN"].includes(group.status)).map(group => (
                  <div className={styles.info} key={group.id}>
                    <span>One-by-one preparation · {group.status === "RESERVED" ? "bank not confirmed" : "check Slack delivery before any retry"} · {group.items.map(item => item.reference).join(", ")}</span>
                    {(!group.requiresAnotherFinance && (group.status === "RESERVED" || group.items.some((item) => !item.released && !item.slackSent && item.slackDeliveryState === "PENDING" && item.status === "PAYMENT_PROCESSED"))) && <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("estuary:finance-resume-bank-group", { detail: group }))}>Resume one-by-one →</button>}
                  </div>
                ))}
                {filter === "SENT" && (
                  <div className={styles.info}>
                    Awaiting assigned Director bank approval via Slack. Sending
                    a list does not approve a payment.
                    <button
                      type="button"
                      onClick={() =>
                        window.dispatchEvent(
                          new Event("estuary:finance-open-slack"),
                        )
                      }
                    >
                      Prepare Slack payment list
                    </button>
                  </div>
                )}
                {filter === "REJECTED" && (
                  <p className={styles.rejected}>
                    Rejected requests can’t be amended. To continue, the
                    requester submits a new form with the corrected details.
                  </p>
                )}
                {selected.length > 0 && (
                  <div className={styles.selection}>
                    <strong>
                      {selected.length} selected ·{" "}
                      {money(selected.reduce((sum, r) => sum + r.amount, 0))}
                    </strong>
                    <span>Review each request before saving its action.</span>
                    <button type="button" onClick={() => select([])}>
                      Clear
                    </button>
                    <button type="button" onClick={reviewSelected}>
                      Process {selected.length} selected
                    </button>
                  </div>
                )}
                <div className={styles.tableScroll}>
                  <table>
                    <thead>
                      <tr>
                        <th>
                          <input
                            type="checkbox"
                            aria-label="Select Finance actions on this page"
                            checked={allChecked}
                            disabled={!selectable.length}
                            onChange={() =>
                              select(
                                allChecked
                                  ? selectedKeys.filter(
                                      (k) =>
                                        !selectable.some((r) => key(r) === k),
                                    )
                                  : [
                                      ...new Set([
                                        ...selectedKeys,
                                        ...selectable.map(key),
                                      ]),
                                    ],
                              )
                            }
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
                      {rows.map((r) => (
                        <tr
                          key={`${r.type}:${r.id}`}
                          data-selected={selectedKeys.includes(key(r))}
                        >
                          <td>
                            <input
                              type="checkbox"
                              aria-label={`Select ${r.reference}`}
                              disabled={!financeCanAct(r, account.id)}
                              checked={
                                selectedKeys.includes(key(r)) &&
                                financeCanAct(r, account.id)
                              }
                              onChange={() =>
                                select(
                                  selectedKeys.includes(key(r))
                                    ? selectedKeys.filter((k) => k !== key(r))
                                    : [...selectedKeys, key(r)],
                                )
                              }
                            />
                          </td>
                          <td>
                            <strong>{r.reference}</strong>
                            <small>{r.typeLabel}</small>
                          </td>
                          <td>{r.requesterName}</td>
                          <td>
                            <strong>{money(r.amount)}</strong>
                          </td>
                          <td>{date(r.submittedAt)}</td>
                          <td className={styles.purpose} title={r.purpose}>
                            {r.purpose}
                          </td>
                          <td>
                            <span
                              className={styles.badge}
                              data-awaiting={
                                r.status === "PAYMENT_PROCESSED" ||
                                r.status.startsWith("AWAITING_")
                              }
                              data-pending={
                                r.status.startsWith("PENDING_") ||
                                financeOverviewGroup(r) === "PENDING"
                              }
                              data-group={financeOverviewGroup(r)}
                            >
                              {r.status === "PAYMENT_PROCESSED"
                                ? "Awaiting bank approval via Slack"
                                : r.statusLabel}
                            </span>
                            <small>Updated {date(r.updatedAt)}</small>
                          </td>
                          <td>
                            {financeCanAct(r, account.id) ? (
                              <button
                                type="button"
                                onClick={() =>
                                  openFinanceProcessingReview(key(r))
                                }
                              >
                                {actionLabels[financeOverviewAction(r)]}
                              </button>
                            ) : (
                              <MyRequestAction
                                record={{
                                  ...r,
                                  type:
                                    r.type === "EXPENSE_CLAIM"
                                      ? "CLAIM"
                                      : r.type,
                                  draft: false,
                                }}
                                label="View"
                                organizationId=""
                                requesterId={account.id}
                                onDraftDeleted={() => {}}
                              />
                            )}
                          </td>
                        </tr>
                      ))}
                      {!rows.length && (
                        <tr>
                          <td colSpan={8}>No requests match these filters.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <footer className={styles.pagination}>
                  <span>
                    Showing{" "}
                    {filtered.length ? (currentPage - 1) * pageSize + 1 : 0}–
                    {Math.min(currentPage * pageSize, filtered.length)} of{" "}
                    {filtered.length}
                  </span>
                  <label>
                    Rows per page{" "}
                    <select
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setPage(1);
                      }}
                    >
                      {[5, 10, 20].map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                  </label>
                  <nav aria-label="Finance request pages">
                    <button
                      type="button"
                      aria-label="Previous page"
                      disabled={currentPage === 1}
                      onClick={() => setPage(currentPage - 1)}
                    >
                      ‹
                    </button>
                    <span>
                      Page {currentPage} of {pageCount}
                    </span>
                    <button
                      type="button"
                      aria-label="Next page"
                      disabled={currentPage === pageCount}
                      onClick={() => setPage(currentPage + 1)}
                    >
                      ›
                    </button>
                  </nav>
                </footer>
              </>
            )}
          </section>
          <section className={styles.releaseCard}>
            <header>
              <div>
                <h2>Completed payment totals</h2>
                <p>
                  Completed requests grouped by last update month, last six
                  months. Payment dates are unavailable in this summary.
                </p>
              </div>
              <div>
                <small>This month so far</small>
                <strong>{money(monthly[5].total)}</strong>
                <small>
                  Monthly average{" "}
                  {money(monthly.reduce((sum, m) => sum + m.total, 0) / 6)}
                </small>
              </div>
            </header>
            <div className={styles.chart}>
              {monthly.map((m, index) => (
                <div key={m.label}>
                  <strong>{money(m.total)}</strong>
                  <i
                    data-current={index === 5}
                    style={{ height: `${(m.total / max) * 150}px` }}
                  />
                  <span>
                    {m.label}
                    {index === 5 ? " (so far)" : ""}
                  </span>
                </div>
              ))}
            </div>
          </section>
          <section className={styles.accountingCard}>
            <h2>Accounting and reconciliation</h2>
            <p>Records to keep up to date after payment.</p>
            <div>
              <Link href="/beta/finance/sql-entry-tracker">
                <Icon file="sql-entry-tracker-tile.png" />
                <span>
                  <strong>SQL Entry Tracker</strong>
                  <small>Saved entries pending or needing correction</small>
                </span>
                <b>{sqlCount ?? "Unavailable"}</b>
                <span>→</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  changeFilter("UNRECONCILED");
                  tableRef.current?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                <Icon file="unreconciled-advances-tile.png" />
                <span>
                  <strong>Reconciliation</strong>
                  <small>
                    Outstanding Cash Advance and Petty Cash receipts
                  </small>
                </span>
                <b>{counts.UNRECONCILED}</b>
                <span>→</span>
              </button>
            </div>
          </section>
        </>
      )}
      <FinancePendingProcessing overview actionsOnly />
    </main>
  );
}

export function financeBulkPaymentKeys(groups: FinanceBankGroup[]) {
  return new Set(
    groups
      .filter(
        (group) => group.method === "bulk" && group.status !== "CANCELLED",
      )
      .flatMap((group) =>
        group.items.filter((item) => !item.released).map((item) => item.key),
      ),
  );
}
export function FinanceBankGroups({
  groups,
  error,
  filter,
}: {
  groups: FinanceBankGroup[];
  error: string;
  filter: FinanceOverviewGroup | null;
}) {
  const [query, setQuery] = useState(""),
    [expanded, setExpanded] = useState<string[]>([]),
    [downloadError, setDownloadError] = useState(""),
    [busy, setBusy] = useState("");
  const types = {
    PV: "PAYMENT_VOUCHER",
    INV: "INVOICE_PAYMENT",
    TA: "TRAVEL_ALLOWANCE",
    CA: "CASH_ADVANCE",
    PC: "PETTY_CASH",
    CL: "EXPENSE_CLAIM",
  } as const;
  const visible = groups.filter(
    (group) =>
      group.method === "bulk" &&
      group.status !== "CANCELLED" &&
      (!filter ||
        (filter === "SENT" && group.status === "RESERVED") ||
        group.items.some(
          (item) =>
            !item.released &&
            financeOverviewGroup({
              type: types[item.type],
              status: item.status,
            }) === filter,
        )) &&
      `${group.id} ${group.items.map((item) => `${item.reference} ${item.beneficiaryName || ""}`).join(" ")}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  async function download(group: FinanceBankGroup) {
    setBusy(group.id);
    setDownloadError("");
    try {
      if (group.requiresAnotherFinance) throw new Error("Another Finance user must prepare/export this group because it includes your own request.");
      let response = await fetch(
        "/assets/templates/maybank/Payment_Template.xlsx",
        { cache: "no-store" },
      );
      if (response.status === 404)
        response = await fetch("/templates/maybank/Payment_Template.xlsx", {
          cache: "no-store",
        });
      if (!response.ok)
        throw new Error("The Maybank template could not be loaded.");
      const blob = await populateMaybankTemplate(
          await response.arrayBuffer(),
          group.items,
        ),
        url = URL.createObjectURL(blob),
        link = document.createElement("a");
      link.href = url;
      link.download = "Maybank-prepared-payments.xlsx";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) {
      setDownloadError(
        error instanceof Error ? error.message : "Download failed.",
      );
    } finally {
      setBusy("");
    }
  }
  return (
    <div className={styles.bankBatchView}>
      {(error || downloadError) && (
        <p role="alert" className={styles.rejected}>
          {error || downloadError}
        </p>
      )}
      <label className={styles.batchSearch}>
        Search batch or reference
        <input
          placeholder="Search batch or reference"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <div className={styles.bankBatchTable}>
        <table>
          <thead>
            <tr>
              <th aria-label="Expand batch" />
              <th>Batch</th>
              <th>Payments</th>
              <th>Total</th>
              <th>Director</th>
              <th>Sent</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((group) => {
              const accepted = group.items.filter((item) => item.bankAccepted),
                waiting = accepted.filter(
                  (item) =>
                    !item.released && !item.slackSent && item.status === "PAYMENT_PROCESSED" &&
                    item.slackDeliveryState !== "UNCERTAIN" && item.slackDeliveryState !== "SENDING" &&
                    (group.status !== "SEND_UNCERTAIN" || item.slackDeliveryState === "PENDING"),
                ),
                isOpen = expanded.includes(group.id);
              const status =
                group.status === "RESERVED"
                  ? group.requiresAnotherFinance ? "Another Finance required" : "Bank not confirmed"
                  : group.status === "SEND_UNCERTAIN"
                    ? waiting.length ? "Some lists need checking · remaining ready" : "Check Slack delivery"
                    : waiting.length
                      ? "Ready to send"
                      : group.status === "SENDING"
                        ? "Sending to Slack"
                        : accepted.some(
                              (item) => item.status === "PAYMENT_PROCESSED",
                            )
                          ? "Waiting for Director"
                          : "Bank stage finished";
              const resumable =
                (group.status === "RESERVED" && !group.requiresAnotherFinance) ||
                (["PROCESSED", "PARTIALLY_PROCESSED", "SEND_UNCERTAIN"].includes(group.status) &&
                  waiting.length > 0);
              return (
                <Fragment key={group.id}>
                  <tr>
                    <td>
                      <button
                        type="button"
                        aria-label={`Details for batch ${group.id}`}
                        aria-expanded={isOpen}
                        onClick={() =>
                          setExpanded((current) =>
                            isOpen
                              ? current.filter((id) => id !== group.id)
                              : [...current, group.id],
                          )
                        }
                      >
                        {isOpen ? "⌄" : "›"}
                      </button>
                    </td>
                    <td>
                      <strong title={group.id}>{group.id}</strong>
                      <small>{date(group.createdAt)}</small>
                    </td>
                    <td>
                      {group.items.length}{" "}
                      {group.items.length === 1 ? "payment" : "payments"}
                      {group.items.some((i) => i.bankRejected) && (
                        <small>
                          {group.items.filter((i) => i.bankRejected).length}{" "}
                          bank rejected
                        </small>
                      )}
                    </td>
                    <td>
                      {money(group.items.reduce((n, i) => n + i.amount, 0))}
                      {accepted.length > 0 &&
                        accepted.length !== group.items.length && (
                          <small>
                            Accepted{" "}
                            {money(accepted.reduce((n, i) => n + i.amount, 0))}
                          </small>
                        )}
                    </td>
                    <td>
                      {[
                        ...new Set(
                          group.items
                            .map((item) => item.directorName)
                            .filter(Boolean),
                        ),
                      ].join(", ") || "Review Director assignment"}
                    </td>
                    <td>
                      {group.items.find((item) => item.slackSentAt)?.slackSentAt
                        ? date(
                            group.items.find((item) => item.slackSentAt)!
                              .slackSentAt!,
                          )
                        : "—"}
                    </td>
                    <td>
                      <span
                        className={styles.batchBadge}
                        data-status={group.status}
                      >
                        {status}
                      </span>
                    </td>
                    <td>
                      {resumable ? (
                        <button
                          type="button"
                          className={styles.batchPrimary}
                          onClick={() =>
                            window.dispatchEvent(
                              new CustomEvent(
                                "estuary:finance-resume-bank-group",
                                { detail: group },
                              ),
                            )
                          }
                        >
                          {group.status === "RESERVED"
                            ? "Confirm with bank →"
                            : group.items.some((item) => item.slackSent || item.slackDeliveryState === "UNCERTAIN")
                              ? "Send remaining lists →" : "Send to Director →"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setExpanded((current) =>
                              isOpen
                                ? current.filter((id) => id !== group.id)
                                : [...current, group.id],
                            )
                          }
                        >
                          {isOpen ? "Hide payments" : "View payments"}
                        </button>
                      )}
                    </td>
                  </tr>
                  {isOpen && (
                    <tr className={styles.batchExpanded}>
                      <td colSpan={8}>
                        <div>
                          <table aria-label={`Payments in batch ${group.id}`}>
                            <tbody>
                              {group.items.map((item) => (
                                <tr key={item.key}>
                                  <td>{item.reference}</td>
                                  <td>
                                    {item.beneficiaryName || item.requester}
                                    <small>
                                      {item.bankName || "Bank not recorded"} ·{" "}
                                      {item.bankAccountNumber ||
                                        "Account not recorded"}
                                    </small>
                                  </td>
                                  <td>
                                    {item.bankRejected
                                      ? `Bank rejected${item.bankRejectionReason ? `: ${item.bankRejectionReason}` : ""}`
                                      : item.status.replaceAll("_", " ")}
                                  </td>
                                  <td>{money(item.amount)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          <div className={styles.batchDownloads}>
                            <button
                              type="button"
                              disabled={busy === group.id}
                              onClick={() => void download(group)}
                            >
                              ↓ Maybank file
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                try {
                                  printBankChecklist(group.items, group.id);
                                } catch (error) {
                                  setDownloadError((error as Error).message);
                                }
                              }}
                            >
                              ↓ Checklist / Print PDF
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {!visible.length && (
              <tr>
                <td colSpan={8}>No bulk batches match these filters.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className={styles.batchFootnote}>
        Payments paid one at a time are in One-by-one. Bank approval is recorded
        by the assigned Director through Slack; sending does not approve a
        payment.
      </p>
    </div>
  );
}
