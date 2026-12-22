"use client";
import {
  invoiceCanReview,
  invoiceWorkflow,
  invoiceIsRejected,
} from "@/domain/payment-requests/invoice-payment/workflow";

import type { InvoicePaymentRequestRecord } from "@/domain/payment-requests/invoice-payment/types";

import { InvoicePaymentTracker } from "@/features/payment-request/components/invoice-payment/invoice-payment-tracker";
import { InvoicePaymentReviewDetails } from "./invoice-payment-review-details";

import styles from "@/features/payment-voucher/components/shared/payment-voucher-review-modal.module.css";

export function invoiceBankStatus(
  status: string,
): { title: string; copy: string } | null {
  if (status === "PAYMENT_PROCESSED")
    return {
      title: "Awaiting bank approval via Slack",
      copy: "Finance has processed this Invoice Payment. The assigned Director records the bank decision using the payment-list buttons in Slack.",
    };
  if (status === "APPROVED_IN_BANK")
    return {
      title: "Approved in bank",
      copy: "The bank decision has been recorded. Finance can continue with payment proof and completion.",
    };
  if (status === "TRANSACTION_PROOF_UPLOADED")
    return {
      title: "Payment proof uploaded",
      copy: "Finance has uploaded proof of payment. Follow the progress below for the remaining steps.",
    };
  if (["COMPLETED", "PAID", "ARCHIVED"].includes(status))
    return {
      title: "Completed",
      copy: "Finance has completed this Invoice Payment.",
    };
  if (
    [
      "PENDING_FINANCE_REVIEW",
      "PENDING_FINANCE_VERIFICATION",
      "PENDING_FINANCE_PROCESSING",
      "APPROVED_FOR_PAYMENT",
    ].includes(status)
  )
    return {
      title: "With Finance",
      copy: "Follow the payment progress below. Bank decisions are recorded through the Slack payment list after Finance processes the Invoice Payment.",
    };
  return null;
}
type Props = {
  readOnly?: boolean;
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
  readOnly = false,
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
  const rejected = invoiceIsRejected(record.status);
  const bankStatus = rejected
    ? {
        title: "Rejected — closed",
        copy: "Rejected requests cannot be edited. The requester must submit a new form if payment is still needed.",
      }
    : invoiceBankStatus(record.status);
  const savedWorkflow = invoiceWorkflow(record);
  const canReview = invoiceCanReview(record.status, mode, savedWorkflow);

  return (
    <div className={styles.backdrop} role="presentation">
      <section
        aria-modal="true"
        className={styles.modal}
        role="dialog"
        aria-label={record.requestNumber + " Invoice review"}
      >
        <header className={styles.header}>
          <span className={`${styles.typeTile} ${styles.invoiceTile}`}>
            INV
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
              {isManager && !readOnly && canReview && !bankStatus && (
                <section className={styles.actionCard}>
                  <p>Manager action</p>
                  <h3>{rejectOpen ? "Reject request" : "Approve or reject"}</h3>
                  <span>
                    {rejectOpen
                      ? "Rejection closes this request permanently. Enter the reason for the audit record."
                      : "Check the invoice and line items. Approval sends it to the next saved approval stage."}
                  </span>
                  {rejectOpen ? (
                    <div className={styles.rejectPanel}>
                      <label>
                        <span>Rejection reason *</span>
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
                        disabled={saving || rejectReason.trim().length < 5}
                        onClick={onReject}
                        type="button"
                      >
                        Reject request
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
                        onClick={onApprove ?? onMarkSeen}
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
                        Reject request
                      </button>
                    </>
                  )}
                  {error && <p className={styles.error}>{error}</p>}
                </section>
              )}
              {!isManager && !readOnly && canReview && !bankStatus && (
                <section className={styles.actionCard}>
                  <p>Director action</p>
                  <h3>{rejectOpen ? "Reject request" : "Approve or reject"}</h3>
                  <span>
                    {rejectOpen
                      ? "Rejection closes this request permanently. Enter the reason for the audit record."
                      : "Check the invoice and line items. Approval sends it to the next saved approval stage."}
                  </span>
                  {rejectOpen ? (
                    <div className={styles.rejectPanel}>
                      <label>
                        <span>Rejection reason *</span>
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
                        disabled={saving || rejectReason.trim().length < 5}
                        onClick={onReject}
                        type="button"
                      >
                        Reject request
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
                        onClick={onApprove ?? onMarkSeen}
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
                        Reject request
                      </button>
                    </>
                  )}
                  {error && <p className={styles.error}>{error}</p>}
                </section>
              )}
              {isManager && !bankStatus && (readOnly || !canReview) && (
                <section
                  className={styles.actionCard}
                  aria-label="Manager review status"
                >
                  <p>Manager status</p>
                  <h3>
                    {!savedWorkflow.managerApprovalEnabled
                      ? "Notified for information"
                      : record.managerReviewedAt
                        ? "Manager approval recorded"
                        : "No Manager action at this stage"}
                  </h3>
                  <span>
                    {!savedWorkflow.managerApprovalEnabled
                      ? "This Invoice was submitted with Manager approval OFF. You are notified only. Admin toggle changes apply to new submissions, so this request keeps its saved workflow."
                      : record.managerReviewedAt
                        ? "The Manager decision is already saved. Follow the next approval and payment stages below."
                        : "Only the assigned Manager can approve or reject while this Invoice is waiting for Manager approval."}
                  </span>
                  {error && (
                    <p className={styles.error} role="alert">
                      {error}
                    </p>
                  )}
                </section>
              )}
              {bankStatus && (
                <section
                  className={styles.actionCard}
                  aria-label={
                    rejected ? "Request status" : "Bank payment status"
                  }
                >
                  <p>{rejected ? "Request status" : "Bank payment status"}</p>
                  <h3>{bankStatus.title}</h3>
                  <span>{bankStatus.copy}</span>
                  {!rejected && (
                    <span>
                      Updates automatically when Estuary receives the decision.
                    </span>
                  )}
                  {error && (
                    <p className={styles.error} role="alert">
                      {error}
                    </p>
                  )}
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
