"use client";

import Link from "next/link";
import { isProjectManagerAccount } from "@/features/administration/admin-settings";
import { useEffect, useRef, useState } from "react";
import { PersonalPaymentTracker } from "../shared/personal-payment-tracker";
import { MyRequestAction } from "@/features/payment-records/components/shared/my-request-action";
import type { BetaAccount } from "@/lib/auth/beta-accounts";
import {
  fetchStaffDashboardRecords,
  staffCompletedStatuses,
  staffTypeOrder,
  staffTypeLabels,
  type StaffDashboardRecord,
  type StaffDashboardType,
} from "@/data/dashboard/staff-dashboard-api";
import {
  staffOverviewBucket,
  staffOverviewMessage,
  staffOverviewNeedsAction,
  type StaffOverviewBucket,
} from "./staff-overview-status";
import styles from "./staff-dashboard.module.css";

const allCreateOptions = [
  {
    type: "PAYMENT_VOUCHER",
    label: "Payment Voucher",
    description: "Pay a person or vendor",
    href: "/beta/payment-vouchers/new",
  },
  {
    type: "INVOICE_PAYMENT",
    label: "Invoice Payment",
    description: "Pay against a supplier invoice",
    href: "/beta/payment-requests/invoice-payment/new",
  },
  {
    type: "TRAVEL_ALLOWANCE",
    label: "Travel Allowance",
    description: "Get approval and allowance for travel",
    href: "/beta/payment-requests/travel-allowance/new",
  },
  {
    type: "CASH_ADVANCE",
    label: "Cash Advance",
    description: "Get money before an activity",
    href: "/beta/payment-requests/cash-advance/new",
  },
  {
    type: "PETTY_CASH",
    label: "Petty Cash",
    description: "Small day-to-day spending",
    href: "/beta/payment-requests/petty-cash/new",
  },
  {
    type: "EXPENSE_CLAIM",
    label: "Claim",
    description: "Get reimbursed for an expense",
    href: "/beta/payment-requests/claims/new",
  },
] as const;
const bucketInfo = {
  COMPLETED: [
    "Completed",
    "Payments and requests completed",
    "Completed requests",
    "Your completed payments and reconciled requests.",
  ],
  PENDING: [
    "Pending",
    "Waiting for approval or payment",
    "Pending requests",
    "Requests waiting for approval, payment or your follow-up.",
  ],
  REJECTED: [
    "Rejected",
    "Review the reason and next steps",
    "Rejected requests",
    "Open the request to read the rejection reason and available next steps.",
  ],
  RECONCILIATION: [
    "Reconciliation",
    "Cash Advance / Petty Cash to reconcile",
    "Reconciliation",
    "Upload receipts and record any unused balance. Submitted reconciliations await Finance review.",
  ],
} as const;
const money = (value: number) =>
  new Intl.NumberFormat("en-MY", { style: "currency", currency: "MYR" }).format(
    value,
  );
function date(value?: string) {
  const parsed = value ? new Date(value) : null;
  return parsed && Number.isFinite(parsed.getTime())
    ? new Intl.DateTimeFormat("en-MY", { dateStyle: "medium" }).format(parsed)
    : "Not available";
}

export function StaffDashboard({
  account,
  embedded = false,
  suppliedRecords,
}: {
  account: BetaAccount;
  embedded?: boolean;
  suppliedRecords?: StaffDashboardRecord[];
}) {
  const createOptions = allCreateOptions.filter(
    (option) =>
      option.type !== "TRAVEL_ALLOWANCE" || isProjectManagerAccount(account),
  );
  const [records, setRecords] = useState<StaffDashboardRecord[]>([]);
  const [loadedAccount, setLoadedAccount] = useState("");
  const [warning, setWarning] = useState("");
  const [now, setNow] = useState(() => new Date());
  const [bucket, setBucket] = useState<StaffOverviewBucket | null>(null);
  const [typeFilter, setTypeFilter] = useState<"ALL" | StaffDashboardType>(
    "ALL",
  );
  const [sort, setSort] = useState({ key: "updatedAt", asc: false });
  const [paymentMenuOpen, setPaymentMenuOpen] = useState(false);
  const paymentMenuRef = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const listRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (suppliedRecords) return;
    let active = true;
    let inFlight = false;
    let hasLoaded = false;
    async function refresh() {
      if (inFlight) return;
      inFlight = true;
      try {
        const items = await fetchStaffDashboardRecords(account);
        if (active) {
          hasLoaded = true;
          setRecords(items);
          setWarning("");
        }
      } catch {
        if (active) {
          if (!hasLoaded) setRecords([]);
          setWarning(
            "Records could not be refreshed. Showing the last loaded data; counts may be out of date.",
          );
        }
      } finally {
        inFlight = false;
        if (active) setLoadedAccount(account.id);
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 30_000);
    const clock = window.setInterval(() => setNow(new Date()), 60_000);
    window.addEventListener("focus", refresh);
    window.addEventListener("estuary:finance-queue-changed", refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.clearInterval(clock);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("estuary:finance-queue-changed", refresh);
    };
  }, [account, suppliedRecords]);
  useEffect(() => {
    if (!paymentMenuOpen) return;
    const outside = (event: PointerEvent) => {
      if (!paymentMenuRef.current?.contains(event.target as Node))
        setPaymentMenuOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPaymentMenuOpen(false);
        paymentMenuRef.current
          ?.querySelector<HTMLButtonElement>("button")
          ?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [paymentMenuOpen]);
  // Never display the previous persona's records while a new persona loads.
  const visible = suppliedRecords
    ? suppliedRecords.filter((record) => record.status !== "DRAFT")
    : loadedAccount === account.id
      ? records.filter((record) => record.status !== "DRAFT")
      : [];
  const lastUsedType = [...visible].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  )[0]?.type;
  const recentOption = createOptions.find(
    (option) => option.type === lastUsedType,
  );
  const counts = { PENDING: 0, REJECTED: 0, RECONCILIATION: 0, COMPLETED: 0 };
  for (const record of visible) {
    const group = staffOverviewBucket(record);
    if (group) counts[group]++;
  }
  const actions = visible.filter(staffOverviewNeedsAction);
  const filtered = visible.filter(
    (record) =>
      (!bucket || staffOverviewBucket(record) === bucket) &&
      (typeFilter === "ALL" || record.type === typeFilter),
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageStart = (currentPage - 1) * pageSize;
  function sorted(items: StaffDashboardRecord[]) {
    return [...items].sort((a, b) => {
      const diff =
        sort.key === "amount"
          ? a.amount - b.amount
          : sort.key === "updatedAt" || sort.key === "submittedAt"
            ? new Date(a[sort.key] || a.updatedAt).getTime() -
              new Date(b[sort.key] || b.updatedAt).getTime()
            : (sort.key === "message"
                ? staffOverviewMessage(a)
                : a[sort.key as "reference" | "purpose" | "statusLabel"]
              ).localeCompare(
                sort.key === "message"
                  ? staffOverviewMessage(b)
                  : b[sort.key as "reference" | "purpose" | "statusLabel"],
                "en-MY",
                { numeric: true },
              );
      return diff * (sort.asc ? 1 : -1);
    });
  }
  function header(key: string, label: string) {
    return (
      <th
        aria-sort={
          sort.key === key ? (sort.asc ? "ascending" : "descending") : "none"
        }
      >
        <button
          type="button"
          className={styles.sortHeader}
          onClick={() =>
            setSort({
              key,
              asc:
                sort.key === key
                  ? !sort.asc
                  : key !== "updatedAt" && key !== "submittedAt",
            })
          }
        >
          {label}{" "}
          <span aria-hidden="true">
            {sort.key === key ? (sort.asc ? "↑" : "↓") : "↕"}
          </span>
        </button>
      </th>
    );
  }
  function open(record: StaffDashboardRecord, label = "View") {
    return (
      <span className={styles.requestAction}>
        <MyRequestAction
          label={label}
          requesterId={account.id}
          organizationId="beta-arus-org"
          onDraftDeleted={(id) =>
            setRecords((items) => items.filter((item) => item.id !== id))
          }
          record={{
            ...record,
            type: record.type === "EXPENSE_CLAIM" ? "CLAIM" : record.type,
            draft: false,
          }}
        />
      </span>
    );
  }
  function status(record: StaffDashboardRecord) {
    const group = staffOverviewBucket(record);
    return (
      <span
        className={styles.status}
        data-tone={
          group === "REJECTED"
            ? "red"
            : group === "RECONCILIATION"
              ? "blue"
              : staffCompletedStatuses.has(record.status)
                ? "green"
                : "amber"
        }
      >
        {record.statusLabel}
      </span>
    );
  }
  function table(items: StaffDashboardRecord[], activity: boolean) {
    return (
      <div className={styles.tableWrap}>
        <table>
          <thead>
            <tr>
              {header("reference", "Reference")}
              {header(
                activity ? "message" : "purpose",
                activity ? "Latest update" : "Purpose",
              )}
              {header("amount", "Amount")}
              {header(
                activity ? "updatedAt" : "submittedAt",
                activity ? "When" : "Submitted",
              )}
              {header("statusLabel", "Status")}
              <th aria-label="Action" />
            </tr>
          </thead>
          <tbody>
            {sorted(items).map((record) => (
              <tr key={`${record.type}-${record.id}`}>
                <td>
                  <strong>{record.reference}</strong>
                  <small>{record.typeLabel}</small>
                </td>
                <td>
                  {activity
                    ? staffOverviewMessage(record)
                    : record.purpose || "No purpose recorded"}
                </td>
                <td className={styles.amount}>{money(record.amount)}</td>
                <td>
                  {date(activity ? record.updatedAt : record.submittedAt)}
                </td>
                <td>
                  {status(record)}
                  {!activity && <small>{staffOverviewMessage(record)}</small>}
                </td>
                <td>
                  {open(
                    record,
                    activity
                      ? "Open"
                      : staffOverviewBucket(record) === "RECONCILIATION" &&
                          staffOverviewNeedsAction(record)
                        ? "Reconcile"
                        : "View",
                  )}
                </td>
              </tr>
            ))}
            {!items.length && (
              <tr>
                <td colSpan={6} className={styles.empty}>
                  No requests match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    );
  }
  if (!suppliedRecords && loadedAccount !== account.id)
    return (
      <div className={styles.loading}>Loading your Estuary workspace…</div>
    );
  return (
    <div className={embedded ? styles.embedded : styles.dashboard}>
      {!embedded && (
        <section className={styles.hero}>
          <div>
            <p className={styles.eyebrow}>
              {now.getHours() < 12
                ? "Good morning"
                : now.getHours() < 18
                  ? "Good afternoon"
                  : "Good evening"}
              , {account.name.split(" ")[0]} · {date(now.toISOString())}
            </p>
            <h1>My payment workspace</h1>
            <p>
              Request payments, see their progress, and keep track of everything
              you have submitted.
            </p>
          </div>
          <div className={styles.heroActions} ref={paymentMenuRef}>
            <button
              className={styles.primary}
              type="button"
              aria-expanded={paymentMenuOpen}
              aria-controls="staff-payment-menu"
              onClick={() => setPaymentMenuOpen((open) => !open)}
            >
              + Request a payment
            </button>
            <button
              className={styles.guide}
              type="button"
              disabled
              title="Guide coming soon"
            >
              How it works · step-by-step guide
            </button>
            {paymentMenuOpen && (
              <div
                id="staff-payment-menu"
                className={styles.paymentMenu}
                aria-label="Payment types"
              >
                {recentOption && (
                  <div className={styles.paymentMenuGroup}>
                    <span>Recent</span>
                    <Link
                      data-type={recentOption.type}
                      href={recentOption.href}
                      onClick={() => setPaymentMenuOpen(false)}
                    >
                      <i aria-hidden="true" />
                      <b>{recentOption.label}</b>
                      <small>{recentOption.description}</small>
                      <em>Last used</em>
                    </Link>
                  </div>
                )}
                <div className={styles.paymentMenuGroup}>
                  <span>All payment types</span>
                  {createOptions.map((option) => (
                    <Link
                      data-type={option.type}
                      href={option.href}
                      key={option.type}
                      onClick={() => setPaymentMenuOpen(false)}
                    >
                      <i aria-hidden="true" />
                      <b>{option.label}</b>
                      <small>{option.description}</small>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}
      {warning && (
        <p role="alert" className={styles.warning}>
          {warning}
        </p>
      )}
      {actions.length > 0 && (
        <section className={styles.actionNotice} aria-label="Needs your action">
          <strong>
            {actions.length} request{actions.length === 1 ? " needs" : "s need"}{" "}
            your action
          </strong>
          <p>
            Open a request below to complete corrections, signatures or
            reconciliation.
          </p>
          <div>
            {actions.map((record) => (
              <div key={`${record.type}-${record.id}`}>
                <span>
                  <strong>{record.reference}</strong> ·{" "}
                  {staffOverviewMessage(record)}
                </span>
                {open(record, "Take action")}
              </div>
            ))}
          </div>
        </section>
      )}
      <PersonalPaymentTracker accountId={account.id} records={visible} />
      <section className={styles.stats} aria-label="Request status filters">
        {(
          [
            "PENDING",
            "REJECTED",
            "RECONCILIATION",
            "COMPLETED",
          ] as StaffOverviewBucket[]
        ).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={bucket === key}
            data-tone={key}
            onClick={() => {
              setBucket((current) => (current === key ? null : key));
              setPage(1);
              listRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "nearest",
              });
            }}
          >
            <span>
              {bucketInfo[key][0]}
              <i aria-hidden="true">
                <span
                  className={styles.statIcon}
                  style={{
                    maskImage: `url(/assets/icons/${key === "PENDING" ? "in-progress-clock-icon.png" : key === "REJECTED" ? "rejected-inactive-shield-white.png" : key === "COMPLETED" ? "completed-check-icon.png" : "reconciliation-sync-icon.png"})`,
                    WebkitMaskImage: `url(/assets/icons/${key === "PENDING" ? "in-progress-clock-icon.png" : key === "REJECTED" ? "rejected-inactive-shield-white.png" : key === "COMPLETED" ? "completed-check-icon.png" : "reconciliation-sync-icon.png"})`,
                  }}
                />
              </i>
            </span>
            <strong>{counts[key]}</strong>
            <small>{bucketInfo[key][1]}</small>
            {bucket === key && <em>Showing below ↓</em>}
          </button>
        ))}
      </section>
      <section ref={listRef} className={styles.section}>
        <div className={styles.heading}>
          <div>
            <h2>{bucket ? bucketInfo[bucket][2] : "All requests"}</h2>
            <p>
              {bucket
                ? bucketInfo[bucket][3]
                : "Your submitted requests across every payment type. Choose a status above to filter."}
            </p>
          </div>
          <span
            className={styles.status}
            data-tone={
              bucket === "COMPLETED"
                ? "green"
                : bucket === "REJECTED"
                  ? "red"
                  : bucket === "RECONCILIATION"
                    ? "blue"
                    : "amber"
            }
          >
            {filtered.length} request{filtered.length === 1 ? "" : "s"}
          </span>
        </div>
        <div className={styles.filters}>
          <div>
            {bucket && (
              <button
                className={styles.clearFilter}
                type="button"
                onClick={() => {
                  setBucket(null);
                  setPage(1);
                }}
              >
                Show all statuses
              </button>
            )}
          </div>
          <label>
            Payment type{" "}
            <select
              value={typeFilter}
              onChange={(event) => {
                setTypeFilter(event.target.value as typeof typeFilter);
                setPage(1);
              }}
            >
              <option value="ALL">All types</option>
              {staffTypeOrder.map((type) => (
                <option key={type} value={type}>
                  {staffTypeLabels[type]}
                </option>
              ))}
            </select>
          </label>
        </div>
        {bucket === "REJECTED" && (
          <p className={styles.rejectedNotice}>
            <strong>Rejected requests can’t be edited.</strong> Use “Request
            again” to start a new request with the same details filled in.
          </p>
        )}
        {table(sorted(filtered).slice(pageStart, pageStart + pageSize), false)}
        <footer className={styles.pagination}>
          <span aria-live="polite">
            Showing {filtered.length ? pageStart + 1 : 0}–
            {Math.min(pageStart + pageSize, filtered.length)} of{" "}
            {filtered.length} requests
          </span>
          <label>
            Rows per page{" "}
            <select
              value={pageSize}
              onChange={(event) => {
                setPageSize(Number(event.target.value));
                setPage(1);
              }}
            >
              {[5, 10, 20].map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
          <nav aria-label="Request table pagination">
            <button
              type="button"
              aria-label="Previous page"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m14 6-6 6 6 6" />
              </svg>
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
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m10 6 6 6-6 6" />
              </svg>
            </button>
          </nav>
        </footer>
      </section>
    </div>
  );
}
