"use client";

import type { PettyCashRecord } from "@/domain/payment-requests/petty-cash/types";
import { betaAccounts } from "@/lib/auth/beta-accounts";
import { PettyCashTracker } from "@/features/payment-request/components/petty-cash/petty-cash-tracker";
import { PettyCashReviewDetails } from "./petty-cash-review-details";

import styles from "@/features/payment-voucher/components/shared/payment-voucher-review-modal.module.css";

export function pettyCashBankStatus(
  status: string,
): { title: string; copy: string } | null {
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
              {!readOnly && !bankStatus && (
                <section className={styles.actionCard}>
                  <p>
                    {isDirector
                      ? "Director action"
                      : "Manager · for information"}
                  </p>
                  <h3>
                    {isDirector
                      ? rejectOpen
                        ? "Return or reject"
                        : "Approve or reject"
                      : "With the Director"}
                  </h3>
                  <span>
                    {isDirector
                      ? rejectOpen
                        ? "Explain what needs correction. The requester will see these remarks."
                        : "Check the expenses and receipts. Approval sends this request directly to Finance."
                      : `You were notified when ${record.requesterName} submitted this request. ${directorName} approves it and sends it to Finance.`}
                  </span>
                  {isDirector ? (
                    rejectOpen ? (
                      <div className={styles.rejectPanel}>
                        <label>
                          <span>Reason for returning / rejecting *</span>
                          <textarea
                            autoFocus
                            placeholder="Explain what the requester needs to correct"
                            rows={4}
                            value={rejectReason}
                            onChange={(event) =>
                              onRejectReasonChange?.(event.target.value)
                            }
                          />
                        </label>
                        <button
                          className={styles.confirmRejectButton}
                          disabled={saving || !rejectReason.trim()}
                          onClick={onReject}
                          type="button"
                        >
                          {saving ? "Returning…" : "Confirm return / reject"}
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
                          Return / reject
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
