"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { fetchCashAdvances } from "@/data/payment-requests/cash-advance/cash-advance-api";
import type { CashAdvanceRecord } from "@/domain/payment-requests/cash-advance/types";
import { cashAdvanceReconciliationDueAt } from "@/domain/payment-requests/cash-advance/policy";
import {
  FinancePendingProcessing,
  openFinanceProcessingReview,
} from "@/features/payment-request/components/finance-pending-processing/finance-pending-processing";
import { MyRequestAction } from "@/features/payment-records/components/shared/my-request-action";

import {
  fetchFinanceDashboard,
  financeCompletedStatuses,
  financeNeedsProcessing,
} from "@/data/dashboard/finance-dashboard-api";
import { createLocalNotification } from "@/data/notifications/local-notification-store";
import { type ManagerDashboardRecord } from "@/data/dashboard/manager-dashboard-api";
import type { BetaAccount } from "@/lib/auth/beta-accounts";

import { DirectorDashboardOrgOverview } from "../director/director-dashboard-org-overview";
import styles from "./finance-dashboard.module.css";
import { FinanceProgrammeBudgets } from "./finance-programme-budgets";

type FinanceTab = "QUEUE" | "ORG";
const money = (value: number) =>
  new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
    minimumFractionDigits: 2,
  }).format(value);
const axisMoney = (value: number) =>
  value >= 1000 ? `RM ${Math.round(value / 1000)}k` : `RM ${Math.round(value)}`;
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

export function FinanceDashboard({ account }: { account: BetaAccount }) {
  const [tab, setTab] = useState<FinanceTab>("QUEUE");
  const [records, setRecords] = useState<ManagerDashboardRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => new Date());
  const [reconciliationOpen, setReconciliationOpen] = useState(false);
  const [cashAdvances, setCashAdvances] = useState<CashAdvanceRecord[]>([]);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [reminderError, setReminderError] = useState("");
  const reconciliationDialog = useRef<HTMLElement>(null);
  const [reminded, setReminded] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchFinanceDashboard(account),
      fetchCashAdvances({
        role: "finance",
        userId: account.id,
        includeAll: true,
      }),
    ])
      .then(([items, advances]) => {
        if (active) {
          setRecords(items);
          setCashAdvances(advances);
          setLoadError("");
        }
      })
      .catch((error: unknown) => {
        if (active)
          setLoadError(
            error instanceof Error
              ? error.message
              : "Finance overview could not be loaded.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [account, refreshVersion]);

  useEffect(() => {
    const refresh = () => setRefreshVersion((value) => value + 1);
    window.addEventListener("estuary:finance-queue-changed", refresh);
    window.addEventListener("estuary:action-counts-changed", refresh);
    return () => {
      window.removeEventListener("estuary:finance-queue-changed", refresh);
      window.removeEventListener("estuary:action-counts-changed", refresh);
    };
  }, []);
  useEffect(() => {
    if (!reconciliationOpen) return;
    const previous = document.body.style.overflow;
    const trigger = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    reconciliationDialog.current
      ?.querySelector<HTMLButtonElement>("button")
      ?.focus();
    const keyboard = (event: KeyboardEvent) => {
      if (
        event.target instanceof Element &&
        event.target.closest('[role="dialog"]') !== reconciliationDialog.current
      )
        return;
      if (event.key === "Escape") setReconciliationOpen(false);
      if (event.key !== "Tab") return;
      const nodes = Array.from(
        reconciliationDialog.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled),a[href],[tabindex="0"]',
        ) ?? [],
      );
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
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", keyboard);
      trigger?.focus();
    };
  }, [reconciliationOpen]);

  const queue = records.filter(financeNeedsProcessing);
  const completed = records.filter((record) =>
    financeCompletedStatuses.has(record.status),
  );
  const released = records.filter(
    (record) =>
      financeCompletedStatuses.has(record.status) ||
      [
        "PAYMENT_PROCESSED",
        "FINANCE_VERIFIED",
        "TRANSACTION_PROOF_UPLOADED",
      ].includes(record.status),
  );
  const unreconciled = cashAdvances.filter(
    (record) =>
      record.status.includes("RECONCILIATION") ||
      (record.status === "RETURNED_TO_STAFF" &&
        record.returnedStage === "RECONCILIATION"),
  );
  const reconciliationRows = unreconciled.map((cash) => {
    const due = financeReconciliationDeadline(cash);
    const days = due
      ? due.getTime() < now.getTime()
        ? -Math.max(1, Math.ceil((now.getTime() - due.getTime()) / 86_400_000))
        : Math.ceil((due.getTime() - now.getTime()) / 86_400_000)
      : null;
    return {
      id: cash.id,
      reference: cash.requestNumber,
      requesterId: cash.requesterId,
      requesterName: cash.requesterName,
      amount: cash.totalAmount,
      status: cash.status,
      href: `/beta/payment-records/cash-advance/${cash.id}`,
      cash,
      due,
      days,
    };
  });
  const overdueRows = reconciliationRows.filter(
    (record) => record.days !== null && record.days < 0,
  );
  const reminderRows = overdueRows.filter(
    (record) =>
      record.status !== "PENDING_FINANCE_RECONCILIATION" &&
      !reminded.has(record.id),
  );
  const releasedByMonth = Array.from({ length: 6 }, (_, offset) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + offset, 1);
    const total = released
      .filter((record) => {
        const value = new Date(record.updatedAt);
        return (
          value.getFullYear() === date.getFullYear() &&
          value.getMonth() === date.getMonth()
        );
      })
      .reduce((sum, record) => sum + record.amount, 0);
    return {
      key: `${date.getFullYear()}-${date.getMonth()}`,
      label: new Intl.DateTimeFormat("en-MY", { month: "short" }).format(date),
      total,
    };
  });
  const chartMaximum = Math.max(
    1,
    ...releasedByMonth.map((month) => month.total),
  );
  const releasedTotal = releasedByMonth.reduce(
    (sum, month) => sum + month.total,
    0,
  );
  const monthlyAverage = releasedTotal / releasedByMonth.length;
  const greeting =
    now.getHours() < 12
      ? "Good morning"
      : now.getHours() < 18
        ? "Good afternoon"
        : "Good evening";
  const remindRequester = async (
    record: Pick<
      ManagerDashboardRecord,
      "id" | "reference" | "href" | "requesterId"
    >,
  ) => {
    try {
      await createLocalNotification({
        actorId: account.id,
        entityId: record.id,
        entityType: "CASH_ADVANCE",
        href: record.href,
        message: `${account.name} sent a reminder for ${record.reference}. Upload the outstanding receipts to complete reconciliation.`,
        recipientId: record.requesterId,
        referenceNumber: record.reference,
        title: `Reconciliation reminder from ${account.name}`,
        type: "GENERAL",
      });
      setReminded((current) => new Set(current).add(record.id));
    } catch (error) {
      setReminderError(
        error instanceof Error ? error.message : "Reminder could not be sent.",
      );
    }
  };

  if (loading)
    return <div className={styles.loading}>Loading Finance workspace…</div>;

  return (
    <main className={styles.dashboard}>
      <section className={styles.hero}>
        <div>
          <p>
            {greeting}, {account.name.split(" ")[0]} ·{" "}
            {new Intl.DateTimeFormat("en-MY", { dateStyle: "medium" }).format(
              now,
            )}
          </p>
          <h1>Finance workspace</h1>
          <span>Verify, process and record payments across Estuary.</span>
        </div>
        <div>
          <Link href="/beta/finance/pending-processing">
            Open processing queue →
          </Link>
          <span>{queue.length} to process</span>
        </div>
      </section>

      {loadError && (
        <div className={styles.overviewError} role="alert">
          {loadError}{" "}
          <button
            type="button"
            onClick={() => setRefreshVersion((value) => value + 1)}
          >
            Retry
          </button>
        </div>
      )}
      <nav className={styles.tabs} aria-label="Finance dashboard view">
        <button
          aria-pressed={tab === "QUEUE"}
          onClick={() => setTab("QUEUE")}
          type="button"
        >
          Finance queue <span>{queue.length}</span>
        </button>
        <button
          aria-pressed={tab === "ORG"}
          onClick={() => setTab("ORG")}
          type="button"
        >
          Org overview
        </button>
      </nav>

      {tab === "QUEUE" ? (
        <>
          <section className={styles.kpis}>
            {[
              [
                "Pending processing",
                queue.length,
                "Waiting for a Finance action",
                "pending",
                "/assets/icons/pending-processing-tile.png",
              ],
              [
                "Received by Finance",
                records.length,
                "Across all payment types",
                "received",
                "/assets/icons/received-by-finance-tile.png",
              ],
              [
                "Payments completed",
                completed.length,
                "Paid and closed",
                "completed",
                "/assets/icons/payments-completed-tile.png",
              ],
              [
                "Unreconciled advances",
                unreconciled.length,
                "Staff receipts or Finance verification due",
                "reconciliation",
                "/assets/icons/unreconciled-advances-tile.png",
              ],
            ].map(([label, value, note, tone, icon]) => (
              <article
                data-clickable={tone === "reconciliation"}
                data-tone={tone}
                key={label}
                onClick={() => {
                  if (tone === "reconciliation") setReconciliationOpen(true);
                }}
                onKeyDown={(event) => {
                  if (
                    tone === "reconciliation" &&
                    (event.key === "Enter" || event.key === " ")
                  )
                    setReconciliationOpen(true);
                }}
                role={tone === "reconciliation" ? "button" : undefined}
                tabIndex={tone === "reconciliation" ? 0 : undefined}
              >
                <span>{label}</span>
                <strong>{value}</strong>
                <small>{note}</small>
                <i>
                  <Image alt="" height={22} src={String(icon)} width={22} />
                </i>
              </article>
            ))}
          </section>

          <FinancePendingProcessing overview />

          <section className={styles.chartCard}>
            <header>
              <div>
                <h2>Payments released</h2>
                <p>Money paid out by Finance each month, last 6 months.</p>
              </div>
              <div className={styles.chartSummary}>
                <span>
                  This month so far
                  <strong>{money(releasedByMonth.at(-1)?.total ?? 0)}</strong>
                </span>
                <span>
                  Monthly average
                  <strong>{money(monthlyAverage)}</strong>
                </span>
              </div>
            </header>
            <div className={styles.chart}>
              <div className={styles.chartAxis} aria-hidden="true">
                <span>{axisMoney(chartMaximum)}</span>
                <span>{axisMoney(chartMaximum * 0.66)}</span>
                <span>{axisMoney(chartMaximum * 0.33)}</span>
                <span>RM 0</span>
              </div>
              {releasedByMonth.map((month, index) => (
                <div key={month.key}>
                  <strong>{money(month.total)}</strong>
                  <i
                    data-current={index === releasedByMonth.length - 1}
                    style={{
                      height: `${Math.max(3, (month.total / chartMaximum) * 100)}%`,
                    }}
                  />
                  <span>
                    {month.label}
                    {index === releasedByMonth.length - 1 ? " (so far)" : ""}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className={styles.accountingCard}>
            <h2>Accounting and reconciliation</h2>
            <div>
              <Link href="/beta/finance/sql-entry-tracker">
                <i>
                  <Image
                    alt=""
                    height={38}
                    src="/assets/icons/sql-entry-tracker-tile.png"
                    width={38}
                  />
                </i>
                <span>
                  <strong>SQL Entry Tracker</strong>
                  <small>Paid transactions not yet recorded in SQL</small>
                </span>
                <b>{completed.length}</b>
              </Link>
              <Link href="/beta/team-records?group=RECONCILED">
                <i>
                  <Image
                    alt=""
                    height={38}
                    src="/assets/icons/unreconciled-advances-tile.png"
                    width={38}
                  />
                </i>
                <span>
                  <strong>Reconciliation</strong>
                  <small>Outstanding cash advances and petty cash</small>
                </span>
                <b>{unreconciled.length}</b>
              </Link>
            </div>
          </section>
        </>
      ) : (
        <div className={styles.orgOverview}>
          <DirectorDashboardOrgOverview account={account} now={now} records={records} />
          <FinanceProgrammeBudgets accountId={account.id} />
        </div>
      )}
      {reconciliationOpen &&
        createPortal(
          <div
            className={styles.modalBackdrop}
            onMouseDown={(event) => {
              if (event.currentTarget === event.target)
                setReconciliationOpen(false);
            }}
            role="presentation"
          >
            <section
              ref={reconciliationDialog}
              aria-labelledby="reconciliation-title"
              aria-modal="true"
              className={styles.reconciliationModal}
              role="dialog"
            >
              <header>
                <Image
                  alt=""
                  height={42}
                  src="/assets/icons/unreconciled-advances-tile.png"
                  width={42}
                />
                <div>
                  <h2 id="reconciliation-title">Unreconciled advances</h2>
                  <p>
                    Cash advances that were paid out but do not have all their
                    receipts verified yet. Staff reconciliation and Finance
                    verification are due within 30 days of payment.
                  </p>
                </div>
                <button
                  aria-label="Close"
                  onClick={() => setReconciliationOpen(false)}
                  type="button"
                >
                  ×
                </button>
              </header>
              {(loadError || reminderError) && (
                <p className={styles.overviewError} role="alert">
                  {loadError || reminderError}
                </p>
              )}
              <div className={styles.reconciliationSummary}>
                <article data-tone="danger">
                  <span>Outstanding</span>
                  <strong>
                    {money(
                      reconciliationRows.reduce(
                        (sum, record) => sum + record.amount,
                        0,
                      ),
                    )}
                  </strong>
                </article>
                <article>
                  <span>Overdue</span>
                  <strong>
                    {overdueRows.length} advance
                    {overdueRows.length === 1 ? "" : "s"}
                  </strong>
                </article>
                <article>
                  <span>Receipts status</span>
                  <strong>
                    {reconciliationRows.length
                      ? `${reconciliationRows.length} awaiting completion`
                      : loadError
                        ? "Unavailable"
                        : "All reconciled"}
                  </strong>
                </article>
              </div>
              <div className={styles.reconciliationTable}>
                <div>
                  <b>Reference</b>
                  <b>Requester</b>
                  <b>Advanced</b>
                  <b>Receipts</b>
                  <b>Due</b>
                  <b>Action</b>
                </div>
                {reconciliationRows.map((record) => (
                  <div key={record.id}>
                    <strong>{record.reference}</strong>
                    <span>{record.requesterName}</span>
                    <strong>{money(record.amount)}</strong>
                    <span className={styles.receiptProgress}>
                      <small>
                        {record.status === "PENDING_FINANCE_RECONCILIATION"
                          ? "Submitted · Finance review"
                          : "Awaiting receipts"}
                      </small>
                      <i />
                    </span>
                    <em data-overdue={record.days !== null && record.days < 0}>
                      {record.days === null
                        ? "Deadline unavailable"
                        : record.days < 0
                          ? `${Math.abs(record.days)} day${Math.abs(record.days) === 1 ? "" : "s"} overdue`
                          : `Due in ${record.days} day${record.days === 1 ? "" : "s"}`}
                    </em>
                    <div className={styles.reconciliationActions}>
                      {record.status === "PENDING_FINANCE_RECONCILIATION" ? (
                        <button
                          type="button"
                          onClick={() => {
                            setReconciliationOpen(false);
                            openFinanceProcessingReview(`CA:${record.id}`);
                          }}
                        >
                          Reconcile
                        </button>
                      ) : (
                        <>
                          <MyRequestAction
                            label="View"
                            record={{
                              id: record.id,
                              type: "CASH_ADVANCE",
                              reference: record.reference,
                              purpose: record.cash.purpose,
                              amount: record.amount,
                              href: record.href,
                              draft: false,
                            }}
                            organizationId="beta-arus-org"
                            requesterId={account.id}
                            onDraftDeleted={() => undefined}
                          />
                          {record.days !== null && record.days < 0 && (
                            <button
                              type="button"
                              disabled={reminded.has(record.id)}
                              onClick={() => void remindRequester(record)}
                            >
                              {reminded.has(record.id) ? "Reminded" : "Remind"}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ))}
                {!reconciliationRows.length && (
                  <p>
                    {loadError
                      ? "Advance information is unavailable. Please retry."
                      : "There are no unreconciled advances right now."}
                  </p>
                )}
              </div>
              <footer>
                <small>
                  Reminders go to the requester through the Estuary notification
                  bell.
                </small>
                <button
                  onClick={() => setReconciliationOpen(false)}
                  type="button"
                >
                  Close
                </button>
                <button
                  disabled={!reminderRows.length}
                  onClick={() =>
                    void Promise.all(reminderRows.map(remindRequester))
                  }
                  type="button"
                >
                  Remind all overdue ({reminderRows.length})
                </button>
              </footer>
            </section>
          </div>,
          document.body,
        )}
    </main>
  );
}
