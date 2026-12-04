"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import {
  managerCompletedStatuses,
  managerRequesterAction,
  managerReturnedStatuses,
  managerTypeLabels,
  type ManagerDashboardRecord,
  type ManagerDashboardType,
} from "@/data/dashboard/manager-dashboard-api";
import { MyRequestAction } from "@/features/payment-records/components/shared/my-request-action";
import type { BetaAccount } from "@/lib/auth/beta-accounts";

import staffStyles from "../staff/staff-dashboard.module.css";
import managerStyles from "./manager-dashboard.module.css";

type StatusFilter = "ALL" | "PROGRESS" | "COMPLETED";
type MyRequestSortKey =
  | "reference"
  | "requester"
  | "amount"
  | "submitted"
  | "status";
type SortDirection = "asc" | "desc";
const money = (value: number) =>
  new Intl.NumberFormat("en-MY", { style: "currency", currency: "MYR" }).format(
    value,
  );
const date = (value: string) =>
  new Intl.DateTimeFormat("en-MY", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));

function actionLabel(record: ManagerDashboardRecord) {
  if (record.status.includes("RECONCILIATION")) return "Reconcile";
  if (record.status.includes("REJECTED")) return "View reason";
  if (managerReturnedStatuses.has(record.status)) return "Fix now";
  return "View";
}

function actionTone(record: ManagerDashboardRecord) {
  if (record.status.includes("REJECTED")) return "red";
  if (record.status.includes("RECONCILIATION")) return "amber";
  return "rose";
}

export function ManagerDashboardMyRequest({
  account,
  records,
}: {
  account: BetaAccount;
  records: ManagerDashboardRecord[];
}) {
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [type, setType] = useState<"ALL" | ManagerDashboardType>("ALL");
  const [sortKey, setSortKey] = useState<MyRequestSortKey>("submitted");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const toggleSort = (nextKey: MyRequestSortKey) => {
    if (nextKey === sortKey) {
      setSortDirection((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(nextKey);
    setSortDirection(
      nextKey === "amount" || nextKey === "submitted" ? "desc" : "asc",
    );
  };
  const actions = records.filter(managerRequesterAction);
  const completed = records.filter((record) =>
    managerCompletedStatuses.has(record.status),
  );
  const progress = records.filter(
    (record) =>
      !managerCompletedStatuses.has(record.status) &&
      !managerReturnedStatuses.has(record.status) &&
      !managerRequesterAction(record),
  );
  const visible = records
    .filter((record) => type === "ALL" || record.type === type)
    .filter(
      (record) =>
        status === "ALL" ||
        (status === "COMPLETED"
          ? managerCompletedStatuses.has(record.status)
          : !managerCompletedStatuses.has(record.status) &&
            !managerReturnedStatuses.has(record.status)),
    )
    .sort((left, right) => {
      const values: Record<
        MyRequestSortKey,
        [string | number, string | number]
      > = {
        reference: [left.reference, right.reference],
        requester: [left.requesterName, right.requesterName],
        amount: [left.amount, right.amount],
        submitted: [left.updatedAt, right.updatedAt],
        status: [left.statusLabel, right.statusLabel],
      };
      const [leftValue, rightValue] = values[sortKey];
      const result =
        typeof leftValue === "number" && typeof rightValue === "number"
          ? leftValue - rightValue
          : String(leftValue).localeCompare(String(rightValue), "en-MY", {
              numeric: true,
              sensitivity: "base",
            });
      return sortDirection === "asc" ? result : -result;
    })
    .slice(0, 10);

  return (
    <>
      <section className={staffStyles.staffKpis}>
        <article className={staffStyles.staffKpiCard} data-tone="action">
          <span>Needs your action</span>
          <strong>{actions.length}</strong>
          <small>Returned or reconciliation due</small>
          <i>
            <Image
              alt=""
              height={22}
              src="/assets/icons/requires-action-bell-white.png"
              width={22}
            />
          </i>
        </article>
        <article className={staffStyles.staffKpiCard} data-tone="progress">
          <span>In progress</span>
          <strong>{progress.length}</strong>
          <small>Awaiting approval or processing</small>
          <i>
            <Image
              alt=""
              height={22}
              src="/assets/icons/in-progress-clock-white.png"
              width={22}
            />
          </i>
        </article>
        <article className={staffStyles.staffKpiCard} data-tone="completed">
          <span>Completed</span>
          <strong>{completed.length}</strong>
          <small>Paid or closed</small>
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
      <section className={staffStyles.staffActionPanel}>
        <header className={staffStyles.staffActionHeader}>
          <div>
            <h2>
              <span aria-hidden="true">!</span> Needs your action
            </h2>
            <p>
              These requests need a response from you before they can move
              forward.
            </p>
          </div>
          <span>
            {actions.length} request{actions.length === 1 ? "" : "s"}
          </span>
        </header>
        <div className={staffStyles.staffActionTable}>
          <table>
            <thead>
              <tr>
                <th>Reference</th>
                <th>Purpose</th>
                <th>Amount</th>
                <th>What&apos;s needed</th>
                <th aria-label="Action" />
              </tr>
            </thead>
            <tbody>
              {actions.map((record) => (
                <tr key={`${record.type}:${record.id}`}>
                  <td>
                    <strong>{record.reference}</strong>
                  </td>
                  <td>{record.purpose}</td>
                  <td>
                    <strong>{money(record.amount)}</strong>
                  </td>
                  <td>
                    <span
                      className={staffStyles.actionStatus}
                      data-tone={actionTone(record)}
                    >
                      {record.statusLabel}
                    </span>
                    <small>
                      Open this request to complete the required action.
                    </small>
                  </td>
                  <td>
                    <MyRequestAction
                      label={actionLabel(record)}
                      onDraftDeleted={() => undefined}
                      organizationId="beta-arus-org"
                      record={{
                        id: record.id,
                        type:
                          record.type === "EXPENSE_CLAIM"
                            ? "CLAIM"
                            : record.type,
                        reference: record.reference,
                        purpose: record.purpose,
                        amount: record.amount,
                        href: record.href,
                        draft: false,
                      }}
                      requesterId={account.id}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!actions.length && (
            <p
              className={`${staffStyles.staffActionEmpty} ${managerStyles.myRequestEmpty}`}
            >
              Nothing needs your action right now.
            </p>
          )}
        </div>
      </section>
      <section className={staffStyles.section}>
        <header className={staffStyles.sectionHeading}>
          <div>
            <p>Recent activity</p>
            <h2>My latest payments and requests</h2>
            <span>
              Combined activity from every supported payment workflow.
            </span>
          </div>
          <Link href="/beta/payment-records?scope=mine">View all records</Link>
        </header>
        <div className={staffStyles.recentFilters}>
          <div className={staffStyles.recentStatusTabs}>
            {(["ALL", "PROGRESS", "COMPLETED"] as const).map((value) => (
              <button
                aria-pressed={status === value}
                key={value}
                onClick={() => setStatus(value)}
                type="button"
              >
                {value === "ALL"
                  ? "All requests"
                  : value === "PROGRESS"
                    ? "In progress"
                    : "Completed"}
              </button>
            ))}
          </div>
          <label className={staffStyles.recentTypeFilter}>
            Payment type
            <select
              onChange={(event) =>
                setType(event.target.value as "ALL" | ManagerDashboardType)
              }
              value={type}
            >
              <option value="ALL">All types</option>
              {Object.entries(managerTypeLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div
          className={`${staffStyles.tableWrap} ${managerStyles.myRequestTable}`}
        >
          <table>
            <thead>
              <tr>
                {(
                  [
                    ["reference", "Reference"],
                    ["requester", "Requester"],
                    ["amount", "Amount"],
                    ["submitted", "Submitted"],
                    ["status", "Status"],
                  ] as const
                ).map(([key, label]) => (
                  <th
                    aria-sort={
                      sortKey === key
                        ? sortDirection === "asc"
                          ? "ascending"
                          : "descending"
                        : "none"
                    }
                    key={key}
                  >
                    <button
                      className={managerStyles.sortHeader}
                      data-active={sortKey === key}
                      onClick={() => toggleSort(key)}
                      type="button"
                    >
                      {label}
                      <span aria-hidden="true">
                        {sortKey === key
                          ? sortDirection === "asc"
                            ? "▲"
                            : "▼"
                          : "↕"}
                      </span>
                    </button>
                  </th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {visible.map((record) => (
                <tr key={record.id}>
                  <td>
                    <strong>{record.reference}</strong>
                    <small className={staffStyles.referenceType}>
                      {record.typeLabel}
                    </small>
                  </td>
                  <td>{record.requesterName}</td>
                  <td>
                    <strong>{money(record.amount)}</strong>
                  </td>
                  <td>{date(record.updatedAt)}</td>
                  <td>
                    <span
                      className={staffStyles.status}
                      data-tone={
                        managerCompletedStatuses.has(record.status)
                          ? "green"
                          : managerReturnedStatuses.has(record.status)
                            ? "red"
                            : record.status.startsWith("PENDING_") ||
                                record.status.startsWith("AWAITING_")
                              ? "amber"
                              : "blue"
                      }
                    >
                      {record.statusLabel}
                    </span>
                  </td>
                  <td>
                    <MyRequestAction
                      label="Open"
                      onDraftDeleted={() => undefined}
                      organizationId="beta-arus-org"
                      record={{
                        id: record.id,
                        type:
                          record.type === "EXPENSE_CLAIM"
                            ? "CLAIM"
                            : record.type,
                        reference: record.reference,
                        purpose: record.purpose,
                        amount: record.amount,
                        href: record.href,
                        draft: false,
                      }}
                      requesterId={account.id}
                    />
                  </td>
                </tr>
              ))}
              {!visible.length && (
                <tr>
                  <td className={managerStyles.recentEmpty} colSpan={6}>
                    No requests to show.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
