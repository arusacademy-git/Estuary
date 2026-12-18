"use client";

import { useEffect, useState } from "react";
import { fetchClaimRequest } from "@/data/payment-requests/claims/api";
import type { ClaimRecord } from "@/domain/payment-requests/claims/types";
import { readBetaSession } from "@/lib/auth/beta-accounts";
import { ClaimReviewDetails, ClaimWorkflow } from "../claim-review-shared";
import styles from "@/features/payment-voucher/components/shared/payment-voucher-review-modal.module.css";
import loading from "@/features/payment-records/components/shared/my-request-action.module.css";

type Props = {
  record: ClaimRecord;
  userId: string;
  position: string;
  readOnly?: boolean;
  saving?: boolean;
  error?: string;
  rejectOpen?: boolean;
  rejectReason?: string;
  previousDisabled?: boolean;
  nextDisabled?: boolean;
  onClose: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onApprove?: () => void;
  onOpenReject?: () => void;
  onCancelReject?: () => void;
  onRejectReasonChange?: (value: string) => void;
  onReject?: () => void;
};
export function ClaimDirectorReviewModal({
  record,
  userId,
  position,
  saving = false,
  error,
  previousDisabled,
  nextDisabled,
  onClose,
  onPrevious,
  onNext,
}: Props) {
  const bankStatus =
    record.status === "PAYMENT_PROCESSED"
      ? [
          "Awaiting bank approval via Slack",
          "Finance has processed this Claim. The assigned Director records the bank decision using the payment-list buttons in Slack.",
        ]
      : record.status === "APPROVED_IN_BANK"
        ? [
            "Approved in bank",
            "The bank decision has been recorded. Finance can continue with payment proof and completion.",
          ]
        : record.status === "COMPLETED"
          ? ["Completed", "Finance has completed this Claim."]
          : record.status === "TRANSACTION_PROOF_UPLOADED"
            ? [
                "Payment proof uploaded",
                "Finance has uploaded proof of payment. Check the progress below for the remaining steps.",
              ]
            : [
                "With Finance",
                "Follow the payment progress below. Bank decisions are recorded through the Slack payment list after Finance processes the Claim.",
              ];
  return (
    <div className={styles.backdrop} role="presentation">
      <section
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-label={record.claimNumber + " Claim review"}
      >
        <header className={styles.header}>
          <span className={styles.typeTile} style={{ background: "#111827" }}>
            CL
          </span>
          <div className={styles.titleBlock}>
            <div>
              <h2>{record.claimNumber}</h2>
              <span className={styles.statusBadge}>
                {record.status
                  .split("_")
                  .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
                  .join(" ")}
              </span>
            </div>
            <p>
              Claim · {record.requesterName} · {record.claimDate}
            </p>
          </div>
          <span className={styles.position}>{position}</span>
          <div className={styles.headerActions}>
            <button
              type="button"
              aria-label="Previous request"
              disabled={previousDisabled || saving}
              onClick={onPrevious}
            >
              ‹
            </button>
            <button
              type="button"
              aria-label="Next request"
              disabled={nextDisabled || saving}
              onClick={onNext}
            >
              ›
            </button>
            <button
              type="button"
              aria-label="Close review"
              disabled={saving}
              onClick={onClose}
            >
              ×
            </button>
          </div>
        </header>
        <div className={styles.content}>
          <div className={styles.layout}>
            <ClaimReviewDetails record={record} userId={userId} />
            <aside className={styles.rail}>
              <section
                className={styles.actionCard}
                aria-label="Bank payment status"
              >
                <p>Bank payment status</p>
                <h3>{bankStatus[0]}</h3>
                <span>{bankStatus[1]}</span>
                <span>
                  Updates automatically when Estuary receives the decision.
                </span>
                {error && (
                  <p className={styles.error} role="alert">
                    {error}
                  </p>
                )}
              </section>
              <ClaimWorkflow record={record} />
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}

// Existing standalone route remains available as a live status view.
export function ClaimDirectorReview({ requestId }: { requestId: string }) {
  const [account] = useState(() => readBetaSession()),
    [record, setRecord] = useState<ClaimRecord | null>(null),
    [error, setError] = useState(""),
    [checked, setChecked] = useState(false);
  useEffect(() => {
    if (!account || account.role !== "director") return;
    let active = true,
      busy = false,
      lastStatus = "";
    async function refresh() {
      if (busy) return;
      busy = true;
      try {
        const value = await fetchClaimRequest(requestId);
        if (active) {
          setRecord(value);
          setError("");
          if (lastStatus && lastStatus !== value.status)
            window.dispatchEvent(new Event("estuary:finance-queue-changed"));
          lastStatus = value.status;
        }
      } catch (error) {
        if (active)
          setError(
            error instanceof Error ? error.message : "Could not refresh Claim.",
          );
      } finally {
        busy = false;
        if (active) setChecked(true);
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [account, requestId]);
  const close = () => window.history.back();
  if (!account || account.role !== "director" || !record)
    return (
      <main className={loading.recordState}>
        <button
          className={loading.recordStateClose}
          type="button"
          aria-label="Close review"
          onClick={close}
        >
          ×
        </button>
        <div className={loading.recordStateContent} role="status">
          {account?.role === "director" && !checked && (
            <span className={loading.recordSpinner} aria-hidden="true" />
          )}
          <h1>
            {account?.role !== "director"
              ? "Director access required"
              : checked
                ? "Claim unavailable"
                : "Loading Claim"}
          </h1>
          <p>
            {error ||
              (checked
                ? "No Claim record was found."
                : "Reading the Claim record…")}
          </p>
        </div>
      </main>
    );
  return (
    <ClaimDirectorReviewModal
      record={record}
      userId={account.id}
      position="1 of 1"
      readOnly
      error={error}
      previousDisabled
      nextDisabled
      onClose={close}
      onPrevious={() => undefined}
      onNext={() => undefined}
    />
  );
}
