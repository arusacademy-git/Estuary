"use client";

import { useState } from "react";
import {
  managerCompletedStatuses,
  managerTypeLabels,
  type ManagerDashboardRecord,
  type ManagerDashboardType,
} from "@/data/dashboard/manager-dashboard-api";
import { MyRequestAction } from "@/features/payment-records/components/shared/my-request-action";
import type { BetaAccount } from "@/lib/auth/beta-accounts";
import styles from "../staff/staff-dashboard.module.css";
import managerStyles from "./manager-dashboard.module.css";

type Group = "NOTIFIED" | "REJECTED" | "COMPLETED";
const groups: Record<
  Group,
  { label: string; description: string; icon: string }
> = {
  NOTIFIED: {
    label: "Notified to you",
    description: "Team requests kept for your information",
    icon: "requires-action-bell-white.png",
  },
  REJECTED: {
    label: "Rejected",
    description: "Closed with a reason · requester submits a new form",
    icon: "rejected-inactive-shield-white.png",
  },
  COMPLETED: {
    label: "Completed",
    description: "Paid or fully closed",
    icon: "completed-check-icon.png",
  },
};
export function managerTeamGroup(record: ManagerDashboardRecord): Group {
  if (["REJECTED", "PAYMENT_REJECTED"].includes(record.status))
    return "REJECTED";
  if (
    managerCompletedStatuses.has(record.status) ||
    record.status === "ARCHIVED"
  )
    return "COMPLETED";
  return "NOTIFIED";
}
const revisionKey = (record: ManagerDashboardRecord) =>
  `${record.type}:${record.id}:${record.updatedAt}`;
export function ManagerNotificationOverview({
  account,
  records,
}: {
  account: BetaAccount;
  records: ManagerDashboardRecord[];
}) {
  const [filter, setFilter] = useState<Group | null>(null);
  const [type, setType] = useState<"ALL" | ManagerDashboardType>("ALL");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [sort, setSort] = useState({ key: "updatedAt", asc: false });
  const [seen, setSeen] = useState<string[]>(() =>
    records.filter((record) => record.managerViewed).map(revisionKey),
  );
  const team = records.filter(
    (record) =>
      record.requesterId !== account.id &&
      !["DRAFT", "CANCELLED", "CANCELED", "INACTIVE"].includes(record.status),
  );
  const counts = { NOTIFIED: 0, REJECTED: 0, COMPLETED: 0 };
  for (const record of team) counts[managerTeamGroup(record)]++;
  const unseen = team.filter(
    (record) =>
      managerTeamGroup(record) === "NOTIFIED" &&
      !record.managerViewed &&
      !seen.includes(revisionKey(record)),
  );
  const filtered = team.filter(
    (record) =>
      (!filter || managerTeamGroup(record) === filter) &&
      (type === "ALL" || record.type === type),
  );
  const sorted = [...filtered].sort((a, b) => {
    const left =
      a[
        sort.key as
          | "reference"
          | "requesterName"
          | "purpose"
          | "amount"
          | "statusLabel"
          | "updatedAt"
      ];
    const right =
      b[
        sort.key as
          | "reference"
          | "requesterName"
          | "purpose"
          | "amount"
          | "statusLabel"
          | "updatedAt"
      ];
    return (
      (typeof left === "number" && typeof right === "number"
        ? left - right
        : String(left).localeCompare(String(right), "en-MY", {
            numeric: true,
          })) * (sort.asc ? 1 : -1)
    );
  });
  const pages = Math.max(1, Math.ceil(sorted.length / size));
  const currentPage = Math.min(page, pages),
    start = (currentPage - 1) * size;
  const markSeen = (items: ManagerDashboardRecord[]) =>
    setSeen((current) => [...new Set([...current, ...items.map(revisionKey)])]);
  return (
    <>
      <section
        className={`${styles.stats} ${managerStyles.teamSummary}`}
        aria-label="Team status filters"
      >
        {(Object.keys(groups) as Group[]).map((key) => (
          <button
            type="button"
            key={key}
            aria-pressed={filter === key}
            data-tone={key === "NOTIFIED" ? "RECONCILIATION" : key}
            onClick={() => {
              setFilter((current) => (current === key ? null : key));
              setPage(1);
            }}
          >
            <span>
              {groups[key].label}
              <i aria-hidden="true">
                <span
                  className={styles.statIcon}
                  style={{
                    maskImage: `url(/assets/icons/${groups[key].icon})`,
                    WebkitMaskImage: `url(/assets/icons/${groups[key].icon})`,
                  }}
                />
              </i>
            </span>
            <strong>{counts[key]}</strong>
            <small>
              {key === "NOTIFIED"
                ? `${unseen.length} new · ${groups[key].description}`
                : groups[key].description}
            </small>
            {filter === key && <em>Showing below ↓</em>}
          </button>
        ))}
      </section>
      <section className={styles.section}>
        <div className={styles.heading}>
          <div>
            <p className={managerStyles.teamEyebrow}>Team activity</p>
            <h2>{filter ? groups[filter].label : "All team requests"}</h2>
            <p className={managerStyles.teamDescription}>
              {filter === "REJECTED"
                ? "Rejected requests are closed. If the payment is still needed, the requester submits a new form."
                : filter === "COMPLETED"
                  ? "Completed team payments and closed requests."
                  : "Team requests across all payment types. You are kept informed."}
            </p>
          </div>
          <label className={managerStyles.teamType}>
            Payment type{" "}
            <select
              value={type}
              onChange={(event) => {
                setType(event.target.value as typeof type);
                setPage(1);
              }}
            >
              <option value="ALL">All types</option>
              {(Object.keys(managerTypeLabels) as ManagerDashboardType[]).map(
                (key) => (
                  <option key={key} value={key}>
                    {managerTypeLabels[key]}
                  </option>
                ),
              )}
            </select>
          </label>
        </div>
        <div
          className={managerStyles.teamNotice}
          data-tone={filter || "NOTIFIED"}
        >
          <span>
            {filter === "REJECTED"
              ? "Rejected requests can’t be amended. To continue, the requester submits a new form with the corrected details."
              : filter === "COMPLETED"
                ? "These requests are paid or fully closed. No Manager approval is needed here."
                : "Directors and Finance handle the approval and payment stages. Managers are kept informed; no Manager approval is needed here."}
          </span>
          {(!filter || filter === "NOTIFIED") && (
            <button
              type="button"
              disabled={!unseen.length}
              onClick={() => markSeen(unseen)}
            >
              Mark all as seen
            </button>
          )}
        </div>
        {filter && (
          <button
            className={styles.clearFilter}
            type="button"
            onClick={() => {
              setFilter(null);
              setPage(1);
            }}
          >
            Show all statuses
          </button>
        )}
        <div className={styles.tableWrap} style={{ marginTop: 14 }}>
          <table>
            <thead>
              <tr>
                {[
                  ["reference", "Reference"],
                  ["requesterName", "Requester"],
                  ["purpose", "Purpose"],
                  ["amount", "Amount"],
                  ["statusLabel", "Status"],
                ].map(([key, label]) => (
                  <th
                    key={key}
                    aria-sort={
                      sort.key === key
                        ? sort.asc
                          ? "ascending"
                          : "descending"
                        : "none"
                    }
                  >
                    <button
                      className={styles.sortHeader}
                      type="button"
                      onClick={() => {
                        setSort({
                          key,
                          asc: sort.key === key ? !sort.asc : true,
                        });
                        setPage(1);
                      }}
                    >
                      {label} <span aria-hidden="true">↕</span>
                    </button>
                  </th>
                ))}
                <th aria-label="Action" />
              </tr>
            </thead>
            <tbody>
              {sorted.slice(start, start + size).map((record) => {
                const group = managerTeamGroup(record);
                const isNew =
                  group === "NOTIFIED" &&
                  !record.managerViewed &&
                  !seen.includes(revisionKey(record));
                return (
                  <tr key={`${record.type}:${record.id}`}>
                    <td>
                      <strong>{record.reference}</strong>
                      <small>
                        {record.typeLabel}{" "}
                        {isNew && (
                          <em className={managerStyles.teamNew}>New</em>
                        )}
                      </small>
                    </td>
                    <td>{record.requesterName}</td>
                    <td>{record.purpose || "No purpose recorded"}</td>
                    <td className={styles.amount}>
                      {new Intl.NumberFormat("en-MY", {
                        style: "currency",
                        currency: "MYR",
                      }).format(record.amount)}
                    </td>
                    <td>
                      <span
                        className={styles.status}
                        data-tone={
                          group === "COMPLETED"
                            ? "green"
                            : group === "REJECTED"
                              ? "red"
                              : "amber"
                        }
                      >
                        {record.statusLabel}
                      </span>
                      <small>
                        Updated{" "}
                        {new Intl.DateTimeFormat("en-MY", {
                          dateStyle: "medium",
                        }).format(new Date(record.updatedAt))}
                      </small>
                    </td>
                    <td>
                      <span className={styles.requestAction}>
                        <MyRequestAction
                          label="View"
                          record={{
                            ...record,
                            type:
                              record.type === "EXPENSE_CLAIM"
                                ? "CLAIM"
                                : record.type,
                            draft: false,
                          }}
                          organizationId="beta-arus-org"
                          requesterId={account.id}
                          onDraftDeleted={() => undefined}
                          onOpen={() => markSeen([record])}
                        />
                      </span>
                    </td>
                  </tr>
                );
              })}
              {!filtered.length && (
                <tr>
                  <td colSpan={6} className={styles.empty}>
                    No team requests match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <footer className={styles.pagination}>
          <span aria-live="polite">
            Showing {sorted.length ? start + 1 : 0}–
            {Math.min(start + size, sorted.length)} of {sorted.length} requests
          </span>
          <label>
            Rows per page{" "}
            <select
              value={size}
              onChange={(event) => {
                setSize(Number(event.target.value));
                setPage(1);
              }}
            >
              {[5, 10, 20].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <nav aria-label="Team request pagination">
            <button
              type="button"
              aria-label="Previous page"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
            >
              ‹
            </button>
            <span>
              Page {currentPage} of {pages}
            </span>
            <button
              type="button"
              aria-label="Next page"
              disabled={currentPage === pages}
              onClick={() => setPage(currentPage + 1)}
            >
              ›
            </button>
          </nav>
        </footer>
      </section>
    </>
  );
}
