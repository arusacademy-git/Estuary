"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  directorAttention,
  directorRecordGroup,
  directorTypeCodes,
  directorTypeLabels,
  type DirectorDashboardRecord,
} from "@/data/dashboard/director-dashboard-api";
import { MyRequestAction } from "@/features/payment-records/components/shared/my-request-action";
import type { BetaAccount } from "@/lib/auth/beta-accounts";
import shared from "../staff/staff-dashboard.module.css";
import styles from "./director-dashboard.module.css";

type RecordItem = DirectorDashboardRecord;
function ReadOnlySummary({
  record,
  onClose,
}: {
  record: RecordItem;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current,
      focused = document.activeElement as HTMLElement | null;
    dialog?.showModal();
    return () => {
      dialog?.close();
      focused?.focus();
    };
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      className={styles.reviewDialog}
      aria-label={record.reference + " read-only summary"}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header>
        <h2>{record.reference} · Summary</h2>
        <button type="button" aria-label="Close summary" onClick={onClose}>
          ×
        </button>
      </header>
      <dl className={styles.summaryFields}>
        {Object.entries({
          Requester: record.requesterName,
          Type: record.typeLabel,
          Status: record.statusLabel,
          Purpose: record.purpose,
          Project: record.projectCode || record.projectName || "Not recorded",
          Amount: new Intl.NumberFormat("en-MY", {
            style: "currency",
            currency: "MYR",
          }).format(record.amount),
          "Last updated": new Date(record.updatedAt).toLocaleString("en-MY"),
        }).map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p>
        Read-only summary. Open the request from Overview for workflow details
        and any available actions.
      </p>
    </dialog>,
    document.body,
  );
}
const money = (value: number) =>
  new Intl.NumberFormat("en-MY", { style: "currency", currency: "MYR" }).format(
    value,
  );
export const directorAttentionLabels = {
  APPROVAL: "Approval: no update for 7+ days",
  FINANCE: "Finance: no update for 5+ days",
  RECONCILIATION: "Reconciliation: no update for 30+ days",
  REJECTED: "Rejected records updated this month",
} as const;
export function DirectorOverviewTable({
  records,
  account,
  now,
  filterToken = "ALL",
  include = () => true,
  onReview,
  onView,
  onReviewSelected,
  canReview = () => false,
  readOnly = false,
}: {
  records: RecordItem[];
  account: BetaAccount;
  now: Date;
  filterToken?: string;
  include?: (record: RecordItem) => boolean;
  onReview?: (record: RecordItem) => void;
  onView?: (record: RecordItem) => void;
  onReviewSelected?: (records: RecordItem[]) => void;
  canReview?: (record: RecordItem) => boolean;
  readOnly?: boolean;
}) {
  const [selected, setSelected] = useState<RecordItem | null>(null);
  const [selection, setSelection] = useState<{ scope: string; keys: string[] }>(
    { scope: "", keys: [] },
  );
  const [type, setType] = useState("ALL");
  const [size, setSize] = useState(10);
  const [position, setPosition] = useState({ token: "", page: 1 });
  const [lastFilter, setLastFilter] = useState(filterToken);
  if (lastFilter !== filterToken) {
    setLastFilter(filterToken);
    setPosition({ token: "", page: 1 });
  }
  const [sort, setSort] = useState({
    key: "updatedAt",
    asc: false,
    user: false,
  });
  const ascending = sort.user ? sort.asc : filterToken === "PENDING";
  const token = `${filterToken}:${type}:${size}:${sort.key}:${ascending}`;
  const filtered = records
    .filter(include)
    .filter((record) => type === "ALL" || record.type === type);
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
        ],
      right =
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
          })) * (ascending ? 1 : -1)
    );
  });
  const pages = Math.max(1, Math.ceil(sorted.length / size)),
    page = Math.min(position.token === token ? position.page : 1, pages),
    start = (page - 1) * size;
  const bulk = Boolean(onReviewSelected && !readOnly);
  const selectionScope = `${filterToken}:${type}`;
  if (selection.scope !== selectionScope && selection.keys.length > 0) {
    setSelection({ scope: selectionScope, keys: [] });
  }
  const keys = selection.scope === selectionScope ? selection.keys : [];
  const recordKey = (record: RecordItem) =>
    `${record.type}:${record.id}:${record.updatedAt}`;
  const chosen = sorted.filter(
    (record) => canReview(record) && keys.includes(recordKey(record)),
  );
  const pageEligible = sorted.slice(start, start + size).filter(canReview);
  const pageChosen = pageEligible.filter((record) =>
    keys.includes(recordKey(record)),
  ).length;
  const toggle = (record: RecordItem) => {
    const key = recordKey(record);
    setSelection({
      scope: selectionScope,
      keys: keys.includes(key)
        ? keys.filter((item) => item !== key)
        : [...keys, key],
    });
  };
  return (
    <>
      <div className={shared.filters}>
        <span>
          {filtered.length} request{filtered.length === 1 ? "" : "s"}
        </span>
        <label>
          Payment type{" "}
          <select
            value={type}
            onChange={(event) => {
              setType(event.target.value);
              setPosition({ token: "", page: 1 });
            }}
          >
            <option value="ALL">All types</option>
            {Object.entries(directorTypeLabels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div
        className={`${shared.tableWrap} ${readOnly ? styles.orgRecordsTable : ""}`}
      >
        <table>
          <thead>
            <tr>
              {bulk && (
                <th className={styles.selectionCell}>
                  <input
                    type="checkbox"
                    aria-label="Select eligible requests on this page"
                    disabled={!pageEligible.length}
                    checked={
                      pageEligible.length > 0 &&
                      pageChosen === pageEligible.length
                    }
                    ref={(node) => {
                      if (node)
                        node.indeterminate =
                          pageChosen > 0 && pageChosen < pageEligible.length;
                    }}
                    onChange={(event) =>
                      setSelection({
                        scope: selectionScope,
                        keys: event.target.checked
                          ? [
                              ...new Set([
                                ...keys,
                                ...pageEligible.map(recordKey),
                              ]),
                            ]
                          : keys.filter(
                              (key) =>
                                !pageEligible.some(
                                  (record) => recordKey(record) === key,
                                ),
                            ),
                      })
                    }
                  />
                </th>
              )}
              {[
                ["reference", "Reference"],
                ["requesterName", "Requester"],
                ["purpose", "Purpose / project"],
                ["amount", "Amount"],
                ["statusLabel", "Status"],
              ].map(([key, label]) => (
                <th
                  key={key}
                  aria-sort={
                    sort.key === key
                      ? ascending
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                >
                  <button
                    className={shared.sortHeader}
                    type="button"
                    onClick={() => {
                      setSort({
                        key,
                        asc: sort.key === key ? !ascending : true,
                        user: true,
                      });
                      setPosition({ token: "", page: 1 });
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
              const group = directorRecordGroup(record),
                review = Boolean(onReview && canReview(record));
              const age = Math.max(
                0,
                Math.floor(
                  (now.getTime() - new Date(record.updatedAt).getTime()) /
                    86400000,
                ),
              );
              return (
                <tr
                  key={`${record.type}:${record.id}`}
                  data-selected={
                    bulk &&
                    chosen.some((item) => recordKey(item) === recordKey(record))
                  }
                >
                  {bulk && (
                    <td className={styles.selectionCell}>
                      <input
                        type="checkbox"
                        aria-label={`Select ${record.reference}`}
                        disabled={!canReview(record)}
                        checked={
                          canReview(record) && keys.includes(recordKey(record))
                        }
                        onChange={() => toggle(record)}
                        title={
                          canReview(record)
                            ? "Select for individual Director review"
                            : "Not currently awaiting your Director decision"
                        }
                      />
                    </td>
                  )}
                  <td>
                    <strong>{record.reference}</strong>
                    <small>{record.typeLabel}</small>
                  </td>
                  <td>{record.requesterName}</td>
                  <td>
                    {record.purpose}
                    <small>
                      {record.projectCode ||
                        record.projectName ||
                        "Project not recorded"}
                    </small>
                  </td>
                  <td className={shared.amount}>{money(record.amount)}</td>
                  <td>
                    <span
                      className={shared.status}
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
                    <small className={age >= 7 ? styles.oldUpdate : undefined}>
                      {age
                        ? `No update for ${age} day${age === 1 ? "" : "s"}`
                        : "Updated today"}
                    </small>
                  </td>
                  <td>
                    <span className={shared.requestAction}>
                      {review ? (
                        <button
                          type="button"
                          onClick={() => onReview?.(record)}
                        >
                          Review
                        </button>
                      ) : onView ? (
                        <button type="button" onClick={() => onView(record)}>
                          View
                        </button>
                      ) : readOnly ? (
                        <button
                          type="button"
                          onClick={() => setSelected(record)}
                        >
                          View
                        </button>
                      ) : (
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
                        />
                      )}
                    </span>
                  </td>
                </tr>
              );
            })}
            {!filtered.length && (
              <tr>
                <td colSpan={bulk ? 7 : 6} className={shared.empty}>
                  No requests match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {bulk && chosen.length > 0 && (
          <div className={styles.selectedBar} aria-label="Selected approvals">
            <div>
              <strong>{chosen.length} selected</strong>
              <span>
                {money(chosen.reduce((sum, record) => sum + record.amount, 0))}
              </span>
            </div>
            <div>
              <button
                type="button"
                onClick={() =>
                  setSelection({ scope: selectionScope, keys: [] })
                }
              >
                Clear
              </button>
              <button
                type="button"
                className={styles.reviewSelectedButton}
                onClick={() => onReviewSelected?.(chosen)}
              >
                Review selected ({chosen.length})
              </button>
            </div>
          </div>
        )}
      </div>
      <footer className={shared.pagination}>
        <span aria-live="polite">
          Showing {filtered.length ? start + 1 : 0}–
          {Math.min(start + size, filtered.length)} of {filtered.length}{" "}
          requests
        </span>
        <label>
          Rows per page{" "}
          <select
            value={size}
            onChange={(event) => {
              setSize(Number(event.target.value));
              setPosition({ token: "", page: 1 });
            }}
          >
            {[5, 10, 20].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <nav aria-label="Director request pagination">
          <button
            type="button"
            aria-label="Previous page"
            disabled={page === 1}
            onClick={() => setPosition({ token, page: page - 1 })}
          >
            ‹
          </button>
          <span>
            Page {page} of {pages}
          </span>
          <button
            type="button"
            aria-label="Next page"
            disabled={page === pages}
            onClick={() => setPosition({ token, page: page + 1 })}
          >
            ›
          </button>
        </nav>
      </footer>
      {selected && (
        <ReadOnlySummary record={selected} onClose={() => setSelected(null)} />
      )}
    </>
  );
}
const monthKey = (value: string | Date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kuala_Lumpur",
    year: "numeric",
    month: "2-digit",
  })
    .format(new Date(value))
    .slice(0, 7);
export function DirectorDashboardOrgOverview({
  now,
  records,
  account,
}: {
  now: Date;
  records: RecordItem[];
  account: BetaAccount;
}) {
  const [attention, setAttention] = useState<
    keyof typeof directorAttentionLabels | null
  >(null);
  const [month, setMonth] = useState(() => monthKey(now));
  const months = [
    ...new Set([
      monthKey(now),
      ...records.map((record) => monthKey(record.updatedAt)),
    ]),
  ]
    .sort()
    .reverse();
  const completed = records.filter(
    (record) =>
      directorRecordGroup(record) === "COMPLETED" &&
      monthKey(record.updatedAt) === month,
  );
  const projectTotals = new Map<string, number>();
  for (const record of completed) {
    const project =
      record.projectCode || record.projectName || "Project not recorded";
    projectTotals.set(
      project,
      (projectTotals.get(project) || 0) + record.amount,
    );
  }
  const projects = [...projectTotals].sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...projects.map(([, total]) => total));
  const attentionCounts = Object.fromEntries(
    Object.keys(directorAttentionLabels).map((key) => [
      key,
      records.filter(
        (record) =>
          directorAttention(record, now)[
            key as keyof typeof directorAttentionLabels
          ],
      ).length,
    ]),
  );
  return (
    <>
      <div className={styles.insightGrid}>
        <section className={shared.section}>
          <div className={shared.heading}>
            <div>
              <h2>Spending by project</h2>
              <p className={styles.description}>
                Completed request totals, grouped by project.
              </p>
            </div>
            <label className={styles.monthLabel}>
              Update month
              <select
                value={month}
                onChange={(event) => setMonth(event.target.value)}
              >
                {months.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className={styles.dataNote}>
            Grouped by last update month, not confirmed payment date.
            Sub-project breakdown is not available in this summary.
          </p>
          <div className={styles.projectBars}>
            {projects.map(([project, total]) => (
              <div key={project}>
                <div>
                  <strong>{project}</strong>
                  <span>{money(total)}</span>
                </div>
                <div className={styles.bar}>
                  <span style={{ width: `${(total / max) * 100}%` }} />
                </div>
              </div>
            ))}
            {!projects.length && (
              <p>No completed records for this update month.</p>
            )}
          </div>
        </section>
        <section className={shared.section}>
          <h2>Organisation payment overview</h2>
          <p className={styles.description}>
            Payment activity by type: active, done and needing attention.
          </p>
          <div
            className={`${shared.tableWrap} ${styles.paymentOverview}`}
            style={{ marginTop: 16 }}
          >
            <table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Active</th>
                  <th>Done</th>
                  <th>Attention</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(directorTypeLabels).map(([key, label]) => {
                  const typed = records.filter((record) => record.type === key);
                  return (
                    <tr key={key}>
                      <td>
                        <span
                          className={styles.typeBadge}
                          data-type={key}
                          title={label}
                        >
                          {
                            directorTypeCodes[
                              key as keyof typeof directorTypeCodes
                            ]
                          }
                        </span>
                      </td>
                      <td>
                        {
                          typed.filter(
                            (record) => directorRecordGroup(record) === "OTHER",
                          ).length
                        }
                      </td>
                      <td>
                        {
                          typed.filter(
                            (record) =>
                              directorRecordGroup(record) === "COMPLETED",
                          ).length
                        }
                      </td>
                      <td>
                        <span
                          className={styles.attentionCount}
                          data-active={typed.some((record) =>
                            Object.values(directorAttention(record, now)).some(
                              Boolean,
                            ),
                          )}
                        >
                          {
                            typed.filter((record) =>
                              Object.values(
                                directorAttention(record, now),
                              ).some(Boolean),
                            ).length
                          }
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <section className={shared.section}>
        <h2>Where things are stuck</h2>
        <p className={styles.description}>
          Based on time since the last recorded update. Click to filter the
          records below.
        </p>
        <div className={styles.attentionGrid}>
          {Object.entries(directorAttentionLabels).map(([key, label]) => (
            <button
              type="button"
              key={key}
              data-kind={key}
              aria-pressed={attention === key}
              onClick={() =>
                setAttention((current) =>
                  current === key ? null : (key as typeof attention),
                )
              }
            >
              <i className={styles.attentionIcon} aria-hidden="true">
                <span
                  className={shared.statIcon}
                  style={{
                    maskImage: `url(/assets/icons/${key === "APPROVAL" ? "in-progress-clock-icon.png" : key === "FINANCE" ? "sandglass-blue.png" : key === "RECONCILIATION" ? "reconciliation-sync-icon.png" : "rejected-inactive-shield-white.png"})`,
                    WebkitMaskImage: `url(/assets/icons/${key === "APPROVAL" ? "in-progress-clock-icon.png" : key === "FINANCE" ? "sandglass-blue.png" : key === "RECONCILIATION" ? "reconciliation-sync-icon.png" : "rejected-inactive-shield-white.png"})`,
                  }}
                />
              </i>
              <strong>{attentionCounts[key]}</strong>
              <span>{label}</span>
            </button>
          ))}
        </div>
      </section>
      <section className={shared.section}>
        <h2>
          {attention
            ? directorAttentionLabels[attention]
            : "All payment records"}
        </h2>
        <p className={styles.description}>
          Organisation records for inspection. Approval review is available on
          the Overview.
        </p>
        {attention && (
          <button
            type="button"
            className={shared.clearFilter}
            onClick={() => setAttention(null)}
          >
            Show all statuses
          </button>
        )}
        <DirectorOverviewTable
          readOnly
          records={records}
          account={account}
          now={now}
          filterToken={attention || "ALL"}
          include={(record) =>
            !attention || directorAttention(record, now)[attention]
          }
        />
      </section>
    </>
  );
}
