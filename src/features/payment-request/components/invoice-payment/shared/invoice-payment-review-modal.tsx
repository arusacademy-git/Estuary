"use client";

import type { InvoicePaymentRequestRecord } from "@/domain/payment-requests/invoice-payment/types";
import { betaAccounts } from "@/lib/auth/beta-accounts";
import { InvoicePaymentTracker } from "@/features/payment-request/components/invoice-payment/invoice-payment-tracker";
import { InvoicePaymentReviewDetails } from "./invoice-payment-review-details";

import styles from "@/features/payment-voucher/components/shared/payment-voucher-review-modal.module.css";

type Props = {
  record: InvoicePaymentRequestRecord;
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
  onApprove?: () => void;
  onMarkSeen?: () => void;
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

export function InvoicePaymentReviewModal({
  record,
  mode,
  position,
  saving = false,
  rejectOpen = false,
  rejectReason = "",
  error,
  previousDisabled,
  nextDisabled,
  onClose,
  onPrevious,
  onNext,
  onApprove,
  onMarkSeen,
  onOpenReject,
  onCancelReject,
  onRejectReasonChange,
  onReject,
}: Props) {
  const isManager = mode === "manager";
  const managerName = personName(record.managerApproverId);

  return (
    <div className={styles.backdrop} role="presentation">
      <section aria-modal="true" className={styles.modal} role="dialog">
        <header className={styles.header}>
          <span className={`${styles.typeTile} ${styles.invoiceTile}`}>
            INV
          </span>
          <div className={styles.titleBlock}>
            <div>
              <h2>{record.requestNumber}</h2>
              <span className={styles.statusBadge}>
                {record.status === "PENDING_MANAGER_REVIEW"
                  ? "Pending Manager approval"
                  : "With Finance"}
              </span>
            </div>
            <p>
              Invoice Payment · {record.vendorName} · Submitted by{" "}
              {record.staffName}, {displayDate(record.requestDate)}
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
            <InvoicePaymentReviewDetails record={record} />

            <aside className={styles.rail}>
              {isManager && (
                <section className={styles.actionCard}>
                  <p>Manager action</p>
                  <h3>
                    {rejectOpen ? "Return or reject" : "Approve or reject"}
                  </h3>
                  <span>
                    {rejectOpen
                      ? "Explain what needs correction. The requester will see these remarks."
                      : "Check the invoice and line items. Approval sends it directly to Finance."}
                  </span>
                  {rejectOpen ? (
                    <div className={styles.rejectPanel}>
                      <label>
                        <span>Reason for returning / rejecting *</span>
                        <textarea
                          autoFocus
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
                        Confirm return / reject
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
                  )}
                  {error && <p className={styles.error}>{error}</p>}
                </section>
              )}
              {!isManager && (
                <section className={styles.actionCard}>
                  <p>Director · for information</p>
                  <h3>With the Manager</h3>
                  <span>
                    {managerName} is responsible for approving this request.
                    After approval it goes directly to Finance.
                  </span>
                  <div className={styles.personChip}>
                    <b>{managerName.slice(0, 2).toUpperCase()}</b>
                    <span>
                      <strong>{managerName} · Manager</strong>
                      <small>
                        {record.managerReviewedAt
                          ? "Approved"
                          : "Reviewing now"}
                      </small>
                    </span>
                    <em>{record.managerReviewedAt ? "Approved" : "Pending"}</em>
                  </div>
                  <button
                    className={styles.seenButton}
                    disabled={saving}
                    onClick={onMarkSeen}
                    type="button"
                  >
                    {saving ? "Saving…" : "Mark as seen"}
                  </button>
                  {error && <p className={styles.error}>{error}</p>}
                </section>
              )}
              <InvoicePaymentTracker record={record} />
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
