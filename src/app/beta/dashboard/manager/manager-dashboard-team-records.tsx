"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";

import {
  managerCompletedStatuses,
  managerIsNotified,
  managerNeedsApproval,
  type ManagerDashboardRecord,
} from "@/data/dashboard/manager-dashboard-api";
import {
  MyRequestAction,
  type MyRequestActionRecord,
} from "@/features/payment-records/components/shared/my-request-action";
import type { BetaAccount } from "@/lib/auth/beta-accounts";

import styles from "./manager-dashboard.module.css";

type ActivityFilter = "ALL" | "NOTIFIED" | "PROGRESS" | "COMPLETED";

const money = (value: number) =>
  new Intl.NumberFormat("en-MY", { style: "currency", currency: "MYR" }).format(
    value,
  );

function requestRecord(record: ManagerDashboardRecord): MyRequestActionRecord {
  return {
    id: record.id,
    type: record.type === "EXPENSE_CLAIM" ? ("CLAIM" as const) : record.type,
    reference: record.reference,
    purpose: record.purpose,
    amount: record.amount,
    href: record.href,
    draft: false,
  };
}

export function ManagerDashboardTeamRecords({
  account,
  records,
}: {
  account: BetaAccount;
  records: ManagerDashboardRecord[];
}) {
  const [filter, setFilter] = useState<ActivityFilter>("ALL");
  const [seenKeys, setSeenKeys] = useState<string[]>(() =>
    records
      .filter((record) => account.role !== 'director' && record.managerViewed)
      .map((record) => `${record.type}:${record.id}`),
  );
  const isDirector = "role" in account && account.role === "director";
  const pending = records.filter((record) =>
    isDirector
      ? ["PENDING_DIRECTOR_APPROVAL", "PENDING_DIRECTOR_REVIEW"].includes(
          record.status,
        )
      : managerNeedsApproval(record),
  );
  const notified = records.filter((record) => isDirector ? record.notifiedToDirector === true : managerIsNotified(record));
  const completed = records.filter((record) =>
    managerCompletedStatuses.has(record.status),
  );
  const inProgress = records.filter(
    (record) => !managerCompletedStatuses.has(record.status),
  );
  const unseenNotified = notified.filter(
    (record) => !seenKeys.includes(`${record.type}:${record.id}`),
  );
  const activityFilters = ([
        ["ALL", "All"],
        ["NOTIFIED", "Notified to you"],
        ["PROGRESS", "In progress"],
        ["COMPLETED", "Completed"],
      ] as const);
  const visible = useMemo(
    () =>
      records
        .filter((record) => {
          if (filter === "NOTIFIED") return isDirector ? record.notifiedToDirector === true : managerIsNotified(record);
          if (filter === "PROGRESS")
            return !managerCompletedStatuses.has(record.status);
          if (filter === "COMPLETED")
            return managerCompletedStatuses.has(record.status);
          return true;
        })
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
        .slice(0, 10),
    [filter, records, isDirector],
  );

  const markSeen = (record: ManagerDashboardRecord) => {
    const key = `${record.type}:${record.id}`;
    setSeenKeys((current) =>
      current.includes(key) ? current : [...current, key],
    );
  };

  return (
    <>
      <section className={styles.stats} aria-label="Team payment summary">
        <article className={styles.statCard} data-tone="notified">
          <span>{isDirector ? "Needs your approval" : "Notified to you"}</span>
          <strong>{isDirector ? pending.length : notified.length}</strong>
          <small>
            {isDirector
              ? "Requests waiting for your decision"
              : `${unseenNotified.length} new · approved by the Director`}
          </small>
          <i>
            <Image
              alt=""
              height={22}
              src="/assets/icons/requires-action-bell-white.png"
              width={22}
            />
          </i>
        </article>
        <article className={styles.statCard} data-tone="progress">
          <span>In progress</span>
          <strong>{inProgress.length}</strong>
          <small>With the Director or Finance</small>
          <i>
            <Image
              alt=""
              height={22}
              src="/assets/icons/in-progress-clock-white.png"
              width={22}
            />
          </i>
        </article>
        <article className={styles.statCard} data-tone="complete">
          <span>Completed payments</span>
          <strong>{completed.length}</strong>
          <small>Paid or fully closed</small>
          <i>
            <Image
              alt=""
              height={22}
              src="/assets/icons/completed-check-white.png"
              width={22}
            />
          </i>
        </article>
      </section>

      <section className={styles.approvalPanel}>
        <header>
          <div>
            <h2>
              <i aria-hidden="true">
                <Image
                  alt=""
                  height={18}
                  src="/assets/icons/clipboard-check.png"
                  width={18}
                />
              </i>{" "}
              Pending approvals
            </h2>
            <p>
              {isDirector
                ? "Payment Vouchers, Petty Cash, Travel Allowances and Cash Advances waiting for your approval. Click Review to approve without leaving this page."
                : "Invoices, Claims and Cash Advances waiting for your approval. Click Review to approve without leaving this page."}
            </p>
          </div>
          <span>{pending.length} pending</span>
        </header>
        <div className={styles.managerApprovalTable}>
          <table>
            <thead>
              <tr>
                <th>Reference</th>
                <th>Requester</th>
                <th>Purpose</th>
                <th>Amount</th>
                <th>Status</th>
                <th aria-label="Action" />
              </tr>
            </thead>
            <tbody>
              {pending.map((record) => (
                <tr key={`${record.type}:${record.id}`}>
                  <td>
                    <strong>{record.reference}</strong>
                  </td>
                  <td>{record.requesterName}</td>
                  <td>{record.purpose}</td>
                  <td>
                    <strong>{money(record.amount)}</strong>
                  </td>
                  <td>
                    <span className={styles.dueBadge}>
                      {record.statusLabel}
                    </span>
                  </td>
                  <td>
                    <MyRequestAction
                      label="Review"
                      onDraftDeleted={() => undefined}
                      organizationId="beta-arus-org"
                      record={requestRecord(record)}
                      requesterId={account.id}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!pending.length && (
            <p className={styles.emptyTable}>No requests need your approval.</p>
          )}
        </div>
      </section>

      <section className={styles.activity}>
        <header>
          <div>
            <p>{isDirector ? "Organisation activity" : "Team activity"}</p>
            <h2>
              {isDirector
                ? "Organisation payment activity"
                : "Team payment activity"}
            </h2>
            <span>
              {isDirector
                ? "Latest requests and payments across the organisation."
                : "Other team requests and payments kept for your information."}
            </span>
          </div>
        </header>
        {!isDirector && (
          <div className={styles.notificationGuide}>
            <i>
              <Image
                alt=""
                height={16}
                src="/assets/icons/requires-action-bell-white.png"
                width={16}
              />
            </i>
            <p>
              The Director approves these (Payment Voucher, Petty Cash, Travel
              Allowance). You&apos;re kept informed — no action needed.
            </p>
            <button
              disabled={!unseenNotified.length}
              onClick={() =>
                setSeenKeys((current) => [
                  ...new Set([
                    ...current,
                    ...notified.map((record) => `${record.type}:${record.id}`),
                  ]),
                ])
              }
              type="button"
            >
              Mark all as seen
            </button>
          </div>
        )}
        <div className={styles.activityFilters}>
          <div>
            {activityFilters.map(([value, label]) => (
              <button
                aria-pressed={filter === value}
                key={value}
                onClick={() => setFilter(value)}
                type="button"
              >
                {label}
                {value === "NOTIFIED" && unseenNotified.length > 0 && (
                  <em>{unseenNotified.length} new</em>
                )}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.tableWrap}>
          <table>
            <thead>
              <tr>
                <th>Reference</th>
                <th>Requester</th>
                <th>Purpose</th>
                <th>Amount</th>
                <th>Status</th>
                <th aria-label="Action" />
              </tr>
            </thead>
            <tbody>
              {visible.map((record) => {
                const key = `${record.type}:${record.id}`;
                const isNew =
                  (isDirector ? record.notifiedToDirector === true : managerIsNotified(record)) && !seenKeys.includes(key);
                return (
                  <tr key={key}>
                    <td>
                      <strong>{record.reference}</strong>
                      <small>
                        {record.typeLabel}
                        {isNew && <em className={styles.newBadge}>New</em>}
                      </small>
                    </td>
                    <td>{record.requesterName}</td>
                    <td>{record.purpose}</td>
                    <td>
                      <strong>{money(record.amount)}</strong>
                    </td>
                    <td>
                      <span
                        className={styles.status}
                        data-complete={managerCompletedStatuses.has(
                          record.status,
                        )}
                        data-pending={
                          !managerCompletedStatuses.has(record.status)
                        }
                      >
                        {record.statusLabel}
                      </span>
                    </td>
                    <td>
                      <MyRequestAction
                        label="View"
                        onDraftDeleted={() => undefined}
                        onOpen={() => markSeen(record)}
                        organizationId="beta-arus-org"
                        record={requestRecord(record)}
                        requesterId={account.id}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Link className={styles.viewAll} href="/beta/team-records">
          View team records →
        </Link>
      </section>
    </>
  );
}
