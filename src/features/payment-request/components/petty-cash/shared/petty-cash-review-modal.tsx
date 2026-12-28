"use client";

import { useState } from "react";
import {
  approvePettyCashByManager,
  returnPettyCashByManager,
} from "@/data/payment-requests/petty-cash/api";
import {
  pettyCashCanReview,
  pettyCashWorkflow,
} from "@/domain/payment-requests/petty-cash/policy";
import type { PettyCashRecord } from "@/domain/payment-requests/petty-cash/types";
import { betaAccounts } from "@/lib/auth/beta-accounts";
import { PettyCashTracker } from "@/features/payment-request/components/petty-cash/petty-cash-tracker";
import { PettyCashReviewDetails } from "./petty-cash-review-details";

import styles from "@/features/payment-voucher/components/shared/payment-voucher-review-modal.module.css";

export function pettyCashBankStatus(
  status: string,
): { title: string; copy: string } | null {
  if (["REJECTED", "RETURNED_TO_STAFF"].includes(status))
    return {
      title: "Rejected and closed",
      copy: "Rejected requests cannot be amended. The requester must submit a new form with corrected details if payment is still needed.",
    };
  if (status === "PAYMENT_PROCESSED")
    return {
      title: "Awaiting bank approval via Slack",
      copy: "Finance has processed this Petty Cash. The assigned Director records the bank decision using the payment-list buttons in Slack.",
    };
  if (status === "APPROVED_IN_BANK")
    return {
      title: "Approved in bank",
      copy: "The bank decision has been recorded. Finance can continue with payment proof and release.",
    };
  if (status === "TRANSACTION_PROOF_UPLOADED")
    return {
      title: "Payment proof uploaded",
      copy: "Finance has uploaded proof of payment. Follow the progress below for release and reconciliation.",
    };
  if (status === "PENDING_RECONCILIATION")
    return {
      title: "Pending reconciliation",
      copy: "The funds have been released. The requester records expenses, receipts and any unused balance through the existing reconciliation flow.",
    };
  if (status === "PENDING_FINANCE_RECONCILIATION")
    return {
      title: "Reconciliation with Finance",
      copy: "The reconciliation has been submitted for Finance review.",
    };
  if (["COMPLETED", "PAID", "RECONCILED", "ARCHIVED"].includes(status))
    return {
      title: "Completed",
      copy: "The Petty Cash is fully completed or reconciled.",
    };
  if (
    [
      "PENDING_FINANCE_PROCESSING",
      "PENDING_FINANCE_REVIEW",
      "PENDING_FINANCE_PAYMENT",
      "APPROVED_FOR_PAYMENT",
    ].includes(status)
  )
    return {
      title: "With Finance",
      copy: "Follow the payment progress below. Bank decisions are recorded through the Slack payment list after Finance processes the Petty Cash.",
    };
  return null;
}
type Props = {
  actorId?: string;
  onUpdated?: (record: PettyCashRecord) => void;
  readOnly?: boolean;
  record: PettyCashRecord;
  mode: "manager" | "director";
  position: string;
  saving?: boolean;
  rejectOpen?: boolean;
  rejectReason?: string;
  error?: string;
  previousDisabled?: boolean;
  nextDisabled?: boolean;
  onClose: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onMarkSeen?: () => void;
  onApprove?: () => void;
  onOpenReject?: () => void;
  onCancelReject?: () => void;
  onRejectReasonChange?: (value: string) => void;
  onReject?: () => void;
};

function displayDate(value?: string) {
  if (!value) return "—";
  const parsed = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-MY", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
}

function personName(id?: string) {
  return betaAccounts.find((account) => account.id === id)?.name ?? id ?? "—";
}

export function PettyCashReviewModal({
  record,
  actorId,
  onUpdated,
  mode,
  position,
  saving = false,
  rejectOpen = false,
  rejectReason = "",
  error,
  previousDisabled,
  nextDisabled,
  readOnly = false,
  onClose,
  onPrevious,
  onNext,
  onMarkSeen,
  onApprove,
  onOpenReject,
  onCancelReject,
  onRejectReasonChange,
  onReject,
}: Props) {
  const bankStatus = pettyCashBankStatus(record.status);
  const isDirector = mode === "director";
  const directorName = personName(record.directorApproverId);

  return (
    <div className={styles.backdrop} role="presentation">
      <section aria-modal="true" className={styles.modal} role="dialog">
        <header className={styles.header}>
          <span className={`${styles.typeTile} ${styles.pettyCashTile}`}>
            PC
          </span>
          <div className={styles.titleBlock}>
            <div>
              <h2>{record.requestNumber}</h2>
              <span className={styles.statusBadge}>
                {record.status
                  .toLowerCase()
                  .split("_")
                  .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
                  .join(" ")}
              </span>
            </div>
            <p>
              Petty Cash · Reimbursement ·{" "}
              {record.location === "PENANG" ? "Penang" : "KL"} office ·
              Submitted by {record.requesterName},{" "}
              {displayDate(record.requestDate)}
            </p>
          </div>
          <span className={styles.position}>{position}</span>
          <div className={styles.headerActions}>
            <button
              aria-label="Previous request"
              disabled={previousDisabled}
              onClick={onPrevious}
              type="button"
            >
              ‹
            </button>
            <button
              aria-label="Next request"
              disabled={nextDisabled}
              onClick={onNext}
              type="button"
            >
              ›
            </button>
            <button aria-label="Close" onClick={onClose} type="button">
              ×
            </button>
          </div>
        </header>

        <div className={styles.content}>
          <div className={styles.layout}>
            <PettyCashReviewDetails record={record} />

            <aside className={styles.rail}>
              {bankStatus && (
                <section className={styles.actionCard}>
                  <p>Payment status</p>
                  <h3>{bankStatus.title}</h3>
                  <span>{bankStatus.copy}</span>
                  <span>
                    Status updates automatically after the Slack decision is
                    recorded.
                  </span>
                  {error && <p className={styles.error}>{error}</p>}
                </section>
              )}
              {!readOnly && mode === "manager" && (
                <PettyCashManagerActions
                  record={record}
                  actorId={actorId}
                  onUpdated={onUpdated}
                />
              )}
              {!readOnly &&
                !bankStatus &&
                isDirector &&
                pettyCashCanReview(record, "director") && (
                  <section className={styles.actionCard}>
                    <p>
                      {isDirector
                        ? "Director action"
                        : "Manager · for information"}
                    </p>
                    <h3>
                      {isDirector
                        ? rejectOpen
                          ? "Reject request"
                          : "Approve or reject"
                        : "With the Director"}
                    </h3>
                    <span>
                      {isDirector
                        ? rejectOpen
                          ? "Rejection permanently closes this request. Give a reason for the audit record."
                          : "Check the expenses and receipts. Approval sends this request directly to Finance."
                        : `You were notified when ${record.requesterName} submitted this request. ${directorName} approves it and sends it to Finance.`}
                    </span>
                    {isDirector ? (
                      rejectOpen ? (
                        <div className={styles.rejectPanel}>
                          <label>
                            <span>Reason for rejection *</span>
                            <textarea
                              autoFocus
                              placeholder="Explain why this request is rejected"
                              rows={4}
                              value={rejectReason}
                              onChange={(event) =>
                                onRejectReasonChange?.(event.target.value)
                              }
                            />
                          </label>
                          <button
                            className={styles.confirmRejectButton}
                            disabled={saving || rejectReason.trim().length < 5}
                            onClick={onReject}
                            type="button"
                          >
                            {saving ? "Rejecting…" : "Confirm rejection"}
                          </button>
                          <button
                            className={styles.cancelRejectButton}
                            disabled={saving}
                            onClick={onCancelReject}
                            type="button"
                          >
                            Back to approval
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            className={styles.primaryButton}
                            disabled={saving}
                            onClick={onApprove}
                            type="button"
                          >
                            {saving ? "Saving…" : "Approve"}
                          </button>
                          <button
                            className={styles.rejectButton}
                            disabled={saving}
                            onClick={onOpenReject}
                            type="button"
                          >
                            Reject
                          </button>
                        </>
                      )
                    ) : (
                      <>
                        <div className={styles.personChip}>
                          <b>{directorName.slice(0, 2).toUpperCase()}</b>
                          <span>
                            <strong>{directorName} · Director</strong>
                            <small>Reviewing now</small>
                          </span>
                          <em>Pending</em>
                        </div>
                        <button
                          className={styles.seenButton}
                          disabled={saving}
                          onClick={onMarkSeen}
                          type="button"
                        >
                          {saving ? "Saving…" : "Mark as seen"}
                        </button>
                      </>
                    )}
                    {error && <p className={styles.error}>{error}</p>}
                  </section>
                )}
              <PettyCashTracker record={record} />
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}

export function PettyCashManagerActions({
  record,
  actorId,
  onUpdated,
}: {
  record: PettyCashRecord;
  actorId?: string;
  onUpdated?: (record: PettyCashRecord) => void;
}) {
  const [current, setCurrent] = useState(record);
  const active = current.updatedAt > record.updatedAt ? current : record;
  const [reject, setReject] = useState(false),
    [reason, setReason] = useState(""),
    [saving, setSaving] = useState(false),
    [error, setError] = useState("");
  const enabled = pettyCashWorkflow(active).managerApprovalEnabled;
  const canAct = Boolean(
    actorId &&
    actorId !== active.requesterId &&
    pettyCashCanReview(active, "manager", actorId),
  );
  async function act(rejecting: boolean) {
    if (!actorId) return;
    setSaving(true);
    setError("");
    try {
      const updated = rejecting
        ? await returnPettyCashByManager(active.id, actorId, reason)
        : await approvePettyCashByManager(active.id, actorId);
      setCurrent(updated);
      setReject(false);
      onUpdated?.(updated);
      window.dispatchEvent(new Event("estuary:finance-queue-changed"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action could not be saved.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className={styles.actionCard}>
      <p>{enabled ? "Manager action" : "Manager · for information"}</p>
      <h3>
        {canAct
          ? "Approve or reject"
          : enabled
            ? "Manager approval progress"
            : "Notified only"}
      </h3>
      <span>
        {enabled
          ? `${active.managerApprovedByIds?.length ?? 0} of ${new Set([active.managerApproverId, ...(active.managerApproverIds ?? [])]).size} Managers approved. Every assigned Manager must approve before Director review.`
          : "Manager approval is off for this request. The assigned Director reviews the request."}
      </span>
      {canAct &&
        (reject ? (
          <div className={styles.rejectPanel}>
            <label>
              <span>Reason for rejection *</span>
              <textarea
                rows={4}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Explain why this request is rejected"
              />
            </label>
            <button
              type="button"
              className={styles.confirmRejectButton}
              disabled={saving || reason.trim().length < 5}
              onClick={() => void act(true)}
            >
              Confirm rejection
            </button>
            <button
              type="button"
              className={styles.cancelRejectButton}
              disabled={saving}
              onClick={() => setReject(false)}
            >
              Back to approval
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              className={styles.primaryButton}
              disabled={saving}
              onClick={() => void act(false)}
            >
              {saving ? "Saving…" : "Approve"}
            </button>
            <button
              type="button"
              className={styles.rejectButton}
              disabled={saving}
              onClick={() => setReject(true)}
            >
              Reject
            </button>
            <span>
              Rejection closes the request. The requester must submit a new
              form.
            </span>
          </>
        ))}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
