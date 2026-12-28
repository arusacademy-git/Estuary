"use client";

import { useRef, useState } from "react";
import {
  managerCompletedStatuses,
  managerNeedsApproval,
  managerTypeLabels,
  type ManagerDashboardRecord,
  type ManagerDashboardType,
} from "@/data/dashboard/manager-dashboard-api";
import { createPortal } from "react-dom";
import {
  fetchInvoicePayment,
  reviewInvoicePaymentByManager,
  returnInvoicePaymentByManager,
} from "@/data/payment-requests/invoice-payment/api";
import type { InvoicePaymentRequestRecord } from "@/domain/payment-requests/invoice-payment/types";
import {
  invoiceCanReview,
  invoiceWorkflow,
} from "@/domain/payment-requests/invoice-payment/workflow";
import { InvoicePaymentReviewModal } from "@/features/payment-request/components/invoice-payment/shared/invoice-payment-review-modal";
import modalStyles from "@/features/payment-voucher/components/shared/payment-voucher-review-modal.module.css";
import loadingStyles from "@/features/payment-records/components/shared/my-request-action.module.css";
import { MyRequestAction } from "@/features/payment-records/components/shared/my-request-action";
import type { BetaAccount } from "@/lib/auth/beta-accounts";
import { ApprovalResultBanner, type ApprovalResult } from "@/features/payment-request/components/shared/approval-result-banner";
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
  const [review, setReview] = useState<InvoicePaymentRequestRecord | null>(
    null,
  );
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewSaving, setReviewSaving] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [reviewMessage, setReviewMessage] = useState<ApprovalResult | null>(null);
  const reviewGeneration = useRef(0);
  const needsInvoiceApproval = (record: ManagerDashboardRecord) =>
    record.type === "INVOICE_PAYMENT" &&
    managerNeedsApproval(record) &&
    record.currentAssigneeId === account.id &&
    record.requesterId !== account.id;
  const pendingApprovals = records.filter(
    (record) =>
      needsInvoiceApproval(record) ||
      (["CASH_ADVANCE", "PETTY_CASH"].includes(record.type) &&
        managerNeedsApproval(record) &&
        record.currentAssigneeId === account.id &&
        record.requesterId !== account.id),
  );
  async function openInvoiceReview(record: ManagerDashboardRecord) {
    if (reviewLoading || reviewSaving) return;
    const generation = ++reviewGeneration.current;
    setReviewError("");
    setReviewMessage(null);
    setRejectOpen(false);
    setRejectReason("");
    setReviewLoading(true);
    try {
      const loaded = await fetchInvoicePayment(record.id);
      if (generation === reviewGeneration.current) {
        setReview(loaded);
        markSeen([record]);
      }
    } catch (error) {
      if (generation === reviewGeneration.current)
        setReviewError(
          error instanceof Error
            ? error.message
            : "The Invoice could not be loaded.",
        );
    } finally {
      if (generation === reviewGeneration.current) setReviewLoading(false);
    }
  }
  function closeReview() {
    if (reviewSaving) return;
    reviewGeneration.current++;
    setReviewLoading(false);
    setReview(null);
    setRejectOpen(false);
    setRejectReason("");
  }
  async function decideInvoice(approved: boolean) {
    if (
      !review ||
      reviewSaving ||
      review.managerApproverId !== account.id ||
      !invoiceCanReview(review.status, "manager", invoiceWorkflow(review))
    )
      return;
    if (!approved && rejectReason.trim().length < 5) {
      setReviewError("Enter a rejection reason of at least five characters.");
      return;
    }
    setReviewSaving(true);
    setReviewError("");
    try {
      const updated = approved
        ? await reviewInvoicePaymentByManager(review.id, account.id)
        : await returnInvoicePaymentByManager(
            review.id,
            account.id,
            rejectReason.trim(),
          );
      setReview(null);
      setRejectOpen(false);
      setRejectReason("");
      setReviewMessage({
        tone: approved ? "success" : "error",
        title: `${updated.requestNumber} ${approved ? "approved." : "rejected."}`,
        detail: `${new Intl.NumberFormat("en-MY", { style: "currency", currency: "MYR" }).format(updated.totalAmount)}. ${approved ? "The request continues to the Director for approval." : "The request is closed. The requester must submit a new form."}`,
      });
      window.dispatchEvent(new Event("estuary:finance-queue-changed"));
    } catch (error) {
      setReviewError(
        error instanceof Error
          ? error.message
          : "The Invoice could not be updated.",
      );
    } finally {
      setReviewSaving(false);
    }
  }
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
  const markSeen = (items: ManagerDashboardRecord[], showResult = false) => {
    setSeen((current) => [...new Set([...current, ...items.map(revisionKey)])]);
    if (showResult && items.length) {
      setReviewError("");
      setReviewMessage({ tone: "success", title: "All marked as seen.",
        detail: `${items.length} ${items.length === 1 ? "request" : "requests"} marked as seen in this view. New updates will still appear here.` });
    }
  };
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
              {key === "NOTIFIED" && pendingApprovals.length
                ? "Active team requests"
                : groups[key].label}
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
                  : pendingApprovals.length
                    ? `${pendingApprovals.length} requests need your approval. Other team requests are for information.`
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
                : pendingApprovals.length
                  ? `${pendingApprovals.length} requests require Manager approval. Click Review to approve or reject; Director approval follows.`
                  : "Directors and Finance handle the approval and payment stages. Managers are kept informed; no Manager approval is needed here."}
          </span>
          {(!filter || filter === "NOTIFIED") && (
            <button
              type="button"
              disabled={!unseen.length}
              onClick={() => markSeen(unseen, true)}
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
        {(reviewMessage || (reviewError && !review)) && (
          <div className={managerStyles.actionFeedback}>
            <ApprovalResultBanner variant="inline"
              result={reviewMessage ?? { tone: "error", title: "Unable to update the request.", detail: reviewError }}
              onDismiss={() => { setReviewMessage(null); setReviewError(""); }} />
          </div>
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
                        {record.type === "INVOICE_PAYMENT" &&
                        !managerCompletedStatuses.has(record.status) &&
                        record.status !== "ARCHIVED" ? (
                          <button
                            type="button"
                            disabled={reviewLoading || reviewSaving}
                            onClick={() => void openInvoiceReview(record)}
                          >
                            {needsInvoiceApproval(record) ? "Review" : "View"}
                          </button>
                        ) : (
                          <>
                            <MyRequestAction
                              label={
                                ["CASH_ADVANCE", "PETTY_CASH"].includes(
                                  record.type,
                                ) && managerNeedsApproval(record)
                                  ? "Review"
                                  : "View"
                              }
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
                          </>
                        )}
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
      {reviewLoading &&
        typeof document !== "undefined" &&
        createPortal(
          <div className={modalStyles.backdrop}>
            <section
              className={modalStyles.modal}
              role="dialog"
              aria-modal="true"
              aria-label="Loading Invoice"
            >
              <div className={loadingStyles.recordState} data-loading="true">
                <button
                  type="button"
                  className={loadingStyles.recordStateClose}
                  aria-label="Close"
                  onClick={closeReview}
                >
                  ×
                </button>
                <div className={loadingStyles.recordStateContent} role="status">
                  <span
                    className={loadingStyles.recordSpinner}
                    aria-hidden="true"
                  />
                  <h1>Loading Invoice</h1>
                  <p>Reading the Invoice record…</p>
                </div>
              </div>
            </section>
          </div>,
          document.body,
        )}
      {review &&
        typeof document !== "undefined" &&
        createPortal(
          <InvoicePaymentReviewModal
            record={review}
            mode="manager"
            position="1 of 1"
            previousDisabled
            nextDisabled
            saving={reviewSaving}
            error={reviewError}
            rejectOpen={rejectOpen}
            rejectReason={rejectReason}
            readOnly={
              review.managerApproverId !== account.id ||
              review.staffId === account.id
            }
            onClose={closeReview}
            onPrevious={() => undefined}
            onNext={() => undefined}
            onApprove={() => void decideInvoice(true)}
            onOpenReject={() => setRejectOpen(true)}
            onCancelReject={() => {
              setRejectOpen(false);
              setRejectReason("");
            }}
            onRejectReasonChange={setRejectReason}
            onReject={() => void decideInvoice(false)}
          />,
          document.body,
        )}
    </>
  );
}
