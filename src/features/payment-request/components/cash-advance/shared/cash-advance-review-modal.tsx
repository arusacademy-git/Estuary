"use client";
import Image from "next/image";

import type { CashAdvanceRecord } from "@/domain/payment-requests/cash-advance/types";
import { CashAdvanceApprovalTracker } from "@/features/payment-request/components/cash-advance/cash-advance-approval-tracker";
import { CashAdvanceReviewDetails } from "./cash-advance-review-details";

import styles from "@/features/payment-voucher/components/shared/payment-voucher-review-modal.module.css";

export function cashAdvanceBankStatus(
  status: string,
): { title: string; copy: string } | null {
  if (status === "PAYMENT_PROCESSED")
    return {
      title: "Awaiting bank approval via Slack",
      copy: "Finance has processed this Cash Advance. The assigned Director records the bank decision using the payment-list buttons in Slack.",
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
      copy: "The advance has been released. The requester records expenses, receipts and any unused balance through the existing reconciliation flow.",
    };
  if (status === "PENDING_FINANCE_RECONCILIATION")
    return {
      title: "Reconciliation with Finance",
      copy: "The reconciliation has been submitted for Finance review.",
    };
  if (["COMPLETED", "PAID", "RECONCILED", "ARCHIVED"].includes(status))
    return {
      title: "Completed",
      copy: "The Cash Advance is fully completed or reconciled.",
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
      copy: "Follow the payment progress below. Bank decisions are recorded through the Slack payment list after Finance processes the Cash Advance.",
    };
  return null;
}
type Props = {
  readOnly?: boolean;
  record: CashAdvanceRecord;
  mode: "manager" | "director";
  position: string;
  signatureUrl?: string;
  saving?: boolean;
  rejectOpen?: boolean;
  rejectReason?: string;
  error?: string;
  previousDisabled?: boolean;
  nextDisabled?: boolean;
  onClose: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onApprove: () => void;
  onOpenReject: () => void;
  onCancelReject: () => void;
  onRejectReasonChange: (value: string) => void;
  onReject: () => void;
};

function date(value?: string) {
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

export function CashAdvanceReviewModal({
  record,
  mode,
  position,
  signatureUrl,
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
  onOpenReject,
  onCancelReject,
  onRejectReasonChange,
  onReject,
}: Props) {
  const isManager = mode === "manager";
  const canApprove = Boolean(signatureUrl);
  const bankStatus = cashAdvanceBankStatus(record.status);

  return (
    <div className={styles.backdrop} role="presentation">
      <section
        aria-modal="true"
        className={styles.modal}
        role="dialog"
        aria-label={record.requestNumber + " Cash Advance review"}
      >
        <header className={styles.header}>
          <span className={`${styles.typeTile} ${styles.cashAdvanceTile}`}>
            CA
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
              Cash Advance · {record.purpose} · Submitted by{" "}
              {record.requesterName}, {date(record.requestDate)}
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
            <CashAdvanceReviewDetails
              mode={mode}
              record={record}
              signatureUrl={signatureUrl}
            />

            <aside className={styles.rail}>
              {isManager
                ? !readOnly &&
                  !bankStatus && (
                    <section className={styles.actionCard}>
                      <p>Manager · for information</p>
                      <h3>With the Director</h3>
                      <span>
                        Manager acknowledgement is optional and never blocks the
                        process. Open the request details from your notification
                        to sign. No Manager approval or rejection is required.
                      </span>
                    </section>
                  )
                : !readOnly && (
                    <section className={styles.actionCard}>
                      <p>{isManager ? "Manager action" : "Director action"}</p>
                      <h3>
                        {rejectOpen
                          ? "Return or reject"
                          : isManager
                            ? "Sign or return"
                            : "Approve or reject"}
                      </h3>
                      <span>
                        {rejectOpen
                          ? "Explain what needs correction. The requester will see these remarks."
                          : isManager
                            ? "Check the planned expenses. Signing adds your saved signature and forwards it to the Director."
                            : "Review and sign the request to send it to Finance. The Manager is notified for information only."}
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
                                onRejectReasonChange(event.target.value)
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
                            disabled={saving || isManager || !canApprove}
                            onClick={onApprove}
                            type="button"
                          >
                            {saving
                              ? "Saving…"
                              : isManager
                                ? "Sign & forward to Director"
                                : "Approve & sign"}
                          </button>
                          <button
                            className={styles.rejectButton}
                            disabled={saving || isManager}
                            onClick={onOpenReject}
                            type="button"
                          >
                            Return / reject
                          </button>
                          {signatureUrl ? (
                            <div className={styles.signatureChip}>
                              <Image
                                alt="Your saved signature"
                                src={signatureUrl}
                                width={100}
                                height={40}
                                unoptimized
                                style={{ objectFit: "contain" }}
                              />
                              <span>Signs with your saved signature</span>
                              <a href="/beta/settings/signature">Change</a>
                            </div>
                          ) : (
                            <div className={styles.missingSignature}>
                              Upload a signature in Settings before approving.
                            </div>
                          )}
                        </>
                      )}
                      {error && <p className={styles.error}>{error}</p>}
                    </section>
                  )}
              {bankStatus && (
                <section
                  className={styles.actionCard}
                  aria-label="Bank payment status"
                >
                  <p>Bank payment status</p>
                  <h3>{bankStatus.title}</h3>
                  <span>{bankStatus.copy}</span>
                  <span>
                    Updates automatically when Estuary receives the decision.
                  </span>
                  {error && (
                    <p className={styles.error} role="alert">
                      {error}
                    </p>
                  )}
                </section>
              )}
              <CashAdvanceApprovalTracker record={record} />
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
