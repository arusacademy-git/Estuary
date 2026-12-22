"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  approveCashAdvanceByManager,
  returnCashAdvanceByManager,
  acknowledgeCashAdvanceByManager,
} from "@/data/payment-requests/cash-advance/cash-advance-api";
import {
  cashAdvanceWorkflow,
  cashAdvanceCanReview,
  canAcknowledgeCashAdvance,
} from "@/domain/payment-requests/cash-advance/policy";
import type { CashAdvanceRecord } from "@/domain/payment-requests/cash-advance/types";
import { useUserSignature } from "@/features/signatures/hooks/use-user-signature";
import styles from "../cash-advance.module.css";
import reviewStyles from "@/features/payment-voucher/components/shared/payment-voucher-review-modal.module.css";

export function CashAdvanceManagerAcknowledgement({
  record,
  userId,
  onAcknowledged,
}: {
  record: CashAdvanceRecord;
  userId: string;
  onAcknowledged: (record: CashAdvanceRecord) => void;
}) {
  const assigned = record.managerApproverId === userId;
  const {
    signature,
    isLoading,
    error: signatureError,
  } = useUserSignature(assigned ? userId : undefined, record.organizationId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const approvalEnabled = cashAdvanceWorkflow(record).managerApprovalEnabled;
  async function decide(approve: boolean) {
    if (
      saving ||
      record.requesterId === userId ||
      !cashAdvanceCanReview(record, "manager")
    )
      return;
    if (approve && !signature)
      return setError("Upload your signature before approving.");
    if (!approve && reason.trim().length < 5)
      return setError("Enter a rejection reason of at least five characters.");
    setSaving(true);
    setError("");
    try {
      const updated = approve
        ? await approveCashAdvanceByManager(record.id, userId, signature!.id)
        : await returnCashAdvanceByManager(record.id, userId, reason.trim());
      onAcknowledged(updated);
      setRejecting(false);
      setReason("");
      window.dispatchEvent(new Event("estuary:finance-queue-changed"));
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "The Manager decision could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  }
  if (assigned && record.requesterId !== userId && approvalEnabled)
    return (
      <section className={reviewStyles.actionCard} aria-label="Manager action">
        <p>Manager action</p>
        <h3>
          {cashAdvanceCanReview(record, "manager")
            ? rejecting
              ? "Reject request"
              : "Approve or reject"
            : "Manager review"}
        </h3>
        {cashAdvanceCanReview(record, "manager") ? (
          <>
            <span>
              {rejecting
                ? "Rejection closes this request permanently. Enter the reason for the audit record."
                : "Check the request and planned expenses. Approval adds your saved signature and sends it to the Director."}
            </span>
            {rejecting ? (
              <div className={reviewStyles.rejectPanel}>
                <label>
                  <span>Rejection reason *</span>
                  <textarea
                    autoFocus
                    rows={4}
                    disabled={saving}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                  />
                </label>
                <button
                  className={reviewStyles.confirmRejectButton}
                  disabled={saving || reason.trim().length < 5}
                  onClick={() => void decide(false)}
                  type="button"
                >
                  {saving ? "Saving…" : "Confirm rejection"}
                </button>
                <button
                  className={reviewStyles.cancelRejectButton}
                  disabled={saving}
                  onClick={() => setRejecting(false)}
                  type="button"
                >
                  Back to approval
                </button>
              </div>
            ) : (
              <>
                <div className={reviewStyles.signatureBox}>
                  <div>
                    <span>Your signature</span>
                    <Link href="/beta/settings/signature">
                      Change in Settings
                    </Link>
                  </div>
                  {isLoading ? (
                    <p role="status">Loading your saved signature…</p>
                  ) : signature ? (
                    <Image
                      alt="Your saved Manager signature"
                      src={signature.imageUrl}
                      width={220}
                      height={70}
                      unoptimized
                    />
                  ) : (
                    <p>No active signature saved</p>
                  )}
                  <small>Your saved signature is added when you approve.</small>
                </div>
                {!isLoading && !signature && (
                  <span className={reviewStyles.signatureWarning}>
                    Upload an active signature in{" "}
                    <Link href="/beta/settings/signature">Settings</Link> before
                    approving.
                  </span>
                )}
                <button
                  className={reviewStyles.primaryButton}
                  disabled={saving || isLoading || !signature}
                  onClick={() => void decide(true)}
                  type="button"
                >
                  {saving ? "Saving…" : "Approve & sign"}
                </button>
                <button
                  className={reviewStyles.rejectButton}
                  disabled={saving}
                  onClick={() => setRejecting(true)}
                  type="button"
                >
                  Reject request
                </button>
              </>
            )}
          </>
        ) : (
          <span>
            {record.managerApprovedAt
              ? "Manager approval recorded. Follow the progress below."
              : "This request is not awaiting Manager approval."}
          </span>
        )}
        {error && (
          <p className={reviewStyles.error} role="alert">
            {error}
          </p>
        )}
        {signatureError && (
          <p className={reviewStyles.error} role="alert">
            {signatureError}
          </p>
        )}
      </section>
    );
  if (
    !assigned ||
    record.requesterId === userId ||
    !canAcknowledgeCashAdvance(record.status)
  )
    return null;
  async function acknowledge() {
    if (!signature || !confirmed || saving) return;
    setSaving(true);
    setError("");
    try {
      const updated = await acknowledgeCashAdvanceByManager(
        record.id,
        userId,
        signature.id,
      );
      onAcknowledged(updated);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Acknowledgement could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className={styles.sideCard}>
      <h3>Manager acknowledgement (optional)</h3>
      <p className={styles.muted}>
        This confirms you have seen the request. It is not an approval. Director
        review, payment and reconciliation continue even if you do not sign.
      </p>
      {record.managerAcknowledgedAt ? (
        <p role="status">
          Acknowledged on{" "}
          {new Date(record.managerAcknowledgedAt).toLocaleString("en-MY", {
            timeZone: "Asia/Kuala_Lumpur",
          })}
          .
        </p>
      ) : (
        <>
          {isLoading ? (
            <p role="status">Loading your saved signature…</p>
          ) : signature ? (
            <>
              <div className={styles.signature}>
                <Image
                  alt="Manager acknowledgement signature"
                  src={signature.imageUrl}
                  width={220}
                  height={70}
                  style={{
                    maxWidth: "100%",
                    width: "auto",
                    height: "auto",
                    maxHeight: 70,
                  }}
                  unoptimized
                />
              </div>
              <label className={styles.financePaymentConfirmation}>
                <input
                  type="checkbox"
                  checked={confirmed}
                  disabled={saving}
                  onChange={(event) => setConfirmed(event.target.checked)}
                />{" "}
                I acknowledge receipt of this request for information only.
              </label>
              <button
                className={styles.primary}
                type="button"
                disabled={saving || !confirmed}
                onClick={acknowledge}
              >
                {saving ? "Saving…" : "Sign acknowledgement (optional)"}
              </button>
            </>
          ) : (
            <p>
              Add your signature in{" "}
              <Link href="/beta/settings/signature">Settings</Link> if you wish
              to acknowledge. You can leave this unsigned.
            </p>
          )}
          {(error || signatureError) && (
            <p className={styles.error} role="alert">
              {error || signatureError}
            </p>
          )}
        </>
      )}
    </section>
  );
}
