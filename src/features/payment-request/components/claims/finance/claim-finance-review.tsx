"use client";
import { publishFinanceSaved, publishFinanceFeedback } from "@/features/payment-request/components/shared/approval-result-banner";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  completeClaimByFinance,
  fetchClaimRequest,
  processClaimByFinance,
  returnClaimByFinance,
  uploadClaimPaymentProof,
} from "@/data/payment-requests/claims/api";
import {
  notifyClaimPaid,
  notifyClaimReturned,
} from "@/features/payment-request/notifications/claim-notifications";
import type { ClaimRecord } from "@/domain/payment-requests/claims/types";
import { standardPaymentStatusLabel } from "@/domain/payment-requests/standard-payment-status";
import { readBetaSession, type BetaAccount } from "@/lib/auth/beta-accounts";
import { ClaimReviewDetails, ClaimWorkflow } from "../claim-review-shared";
import styles from "../claim-workflow.module.css";
import { FinanceCurrentNextProcess } from "../../finance-pending-processing/finance-current-next-process";

export function ClaimFinanceReview({
  requestId,
  embedded = false,
  initialRecord,
  onPreparePayment,
}: {
  requestId: string;
  embedded?: boolean;
  onPreparePayment?: (details: {
    paymentDate: string;
    paymentReference: string;
    notes?: string;
  }) => void | Promise<void>;

  initialRecord?: ClaimRecord;
}) {
  const [account, setAccount] = useState<BetaAccount | null>(null);
  const [record, setRecord] = useState<ClaimRecord | null>(
    initialRecord ?? null,
  );
  const [checked, setChecked] = useState(Boolean(initialRecord));
  const [paymentDate, setPaymentDate] = useState(
    () => initialRecord?.paymentRunAt?.slice(0, 10) ?? "",
  );
  const [reference, setReference] = useState(
    initialRecord?.paymentReference?.trim() || initialRecord?.claimNumber || "",
  );
  const [paymentProcessed, setPaymentProcessed] = useState(false);
  const [paymentProof, setPaymentProof] = useState<File | null>(null);
  const [notes, setNotes] = useState("");
  const [remarks, setRemarks] = useState("");
  const [error, setErrorState] = useState("");
  function setError(value: string) {
    setErrorState(value);
    publishFinanceFeedback(null);
  }
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    setAccount(readBetaSession());
    if (initialRecord) {
      setRecord(initialRecord);
      setPaymentDate(initialRecord.paymentRunAt?.slice(0, 10) ?? "");
      setReference(
        initialRecord.paymentReference?.trim() || initialRecord.claimNumber,
      );
      setPaymentProcessed(false);
      setChecked(true);
      return;
    }
    fetchClaimRequest(requestId)
      .then((item) => {
        setRecord(item);
        setPaymentDate(item.paymentRunAt?.slice(0, 10) ?? "");
        setReference(item.paymentReference?.trim() || item.claimNumber);
        setPaymentProcessed(false);
      })
      .catch((caught) =>
        setError(
          caught instanceof Error
            ? caught.message
            : "The Claim could not be loaded.",
        ),
      )
      .finally(() => setChecked(true));
  }, [initialRecord, requestId]);
  async function processPayment() {
    if (!account || !record) return;
    // The server validates the selected run using the current calendar-date run rules.
    if (!paymentDate || !reference.trim() || !paymentProcessed)
      return setError(
        onPreparePayment
          ? "Verify the payment details first."
          : "Confirm that the payment has been processed.",
      );
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      if (onPreparePayment) {
        await onPreparePayment({
          paymentDate: paymentDate,
          paymentReference: reference.trim(),
          notes: notes.trim(),
        });
        setSuccess(
          "Details verified. Continue to bank payment steps below; payment is still pending.",
        );
        return;
      }
      const updated = await processClaimByFinance(record.id, account.id, {
        paymentDate,
        paymentReference: reference.trim(),
        notes: notes.trim() || undefined,
      });
      notifyClaimPaid(updated, account);
      setRecord(updated);
      publishFinanceSaved(updated);
      window.dispatchEvent(new Event("estuary:finance-queue-changed"));
      window.dispatchEvent(new Event("estuary:action-counts-changed"));
      setSuccess(
        "Payment processed. Waiting for Director bank approval before proof can be uploaded.",
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The Claim could not be processed.",
      );
    } finally {
      setSaving(false);
    }
  }
  async function uploadProof() {
    if (!account || !record || !paymentProof) return;
    setSaving(true);
    setError("");
    try {
      const updated = await uploadClaimPaymentProof(
        record.id,
        account.id,
        paymentProof,
      );
      setRecord(updated);
      publishFinanceSaved(updated);
      window.dispatchEvent(new Event("estuary:finance-queue-changed"));
      window.dispatchEvent(new Event("estuary:action-counts-changed"));
      setSuccess(
        "Transaction proof uploaded. This Claim is completed and stored in Payment Records.",
      );
      setPaymentProof(null);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Transaction proof could not be uploaded.",
      );
    } finally {
      setSaving(false);
    }
  }
  async function completeClaim() {
    if (!account || !record) return;
    setSaving(true);
    setError("");
    try {
      const updated = await completeClaimByFinance(record.id, account.id);
      setRecord(updated);
      publishFinanceSaved(updated);
      setSuccess("Claim completed successfully and stored in Payment Records.");
      window.dispatchEvent(new Event("estuary:finance-queue-changed"));
      window.dispatchEvent(new Event("estuary:action-counts-changed"));
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The Claim could not be completed.",
      );
    } finally {
      setSaving(false);
    }
  }
  async function returnRequest() {
    if (!account || !record) return;
    if (remarks.trim().length < 5)
      return setError("Enter a rejection reason of at least five characters.");
    setSaving(true);
    setError("");
    try {
      const updated = await returnClaimByFinance(
        record.id,
        account.id,
        remarks.trim(),
      );
      notifyClaimReturned(updated, account, "Finance");
      setRecord(updated);
      publishFinanceSaved(updated);
      window.dispatchEvent(new Event("estuary:finance-queue-changed"));
      window.dispatchEvent(new Event("estuary:action-counts-changed"));
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The Claim could not be rejected.",
      );
    } finally {
      setSaving(false);
    }
  }
  if (!checked)
    return (
      <State title="Loading Claim" copy="Reading the Claim and receipts…" />
    );
  if (!account || account.role !== "finance")
    return (
      <State
        title="Finance access required"
        copy="This page is available only to Finance."
      />
    );
  if (!record)
    return (
      <State
        title="Claim not found"
        copy={error || "This Claim could not be found."}
      />
    );
  const ownClaim = record.requesterId === account.id;
  const readyForPayment = !ownClaim && [
    "PENDING_FINANCE_VERIFICATION",
    "APPROVED_FOR_PAYMENT",
  ].includes(record.status);
  const awaitingProof = !ownClaim && record.status === "APPROVED_IN_BANK";
  const proofUploaded = !ownClaim && record.status === "TRANSACTION_PROOF_UPLOADED";
  const actionable = readyForPayment;
  return (
    <main className={styles.page}>
      {!embedded && (
        <div className={styles.back}>
          <Link href="/beta/finance/payment-requests/claims">
            ← Back to Claims
          </Link>
        </div>
      )}
      {ownClaim && <p role="status">Another Finance user must verify, process and close your Claim.</p>}
      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}
      {!embedded && success && (
        <div className={styles.success} role="status">
          {success}
        </div>
      )}
      <div className={styles.detailLayout}>
        <section className={styles.detailMain}>
          <ClaimReviewDetails
            contextLabel="Finance processing"
            record={record}
            userId={account.id}
          />
        </section>
        <aside className={styles.rail}>
          <section className={styles.actionCard}>
            <p>Finance action</p>
            <p>
              Payment runs: 15th and 30th; February uses month-end. Weekends and
              public holidays do not shift the run dates. Next eligible run:{" "}
              {record.paymentRunAt?.slice(0, 10) ||
                "Payment target unavailable"}
              .
            </p>
            {record.paymentRunCalendarWarning && (
              <p role="alert">{record.paymentRunCalendarWarning}</p>
            )}
            <h2>
              {actionable
                ? onPreparePayment
                  ? "Verify payment details"
                  : "Mark payment as processed"
                : awaitingProof
                  ? "Upload transaction proof"
                  : proofUploaded
                    ? "Complete Claim"
                    : record.status === "PAYMENT_PROCESSED"
                      ? "Waiting for Director bank approval"
                      : "No Finance action"}
            </h2>
            {readyForPayment ? (
              <>
                <span>
                  {onPreparePayment
                    ? "Check the Claim, receipts, beneficiary and payment details. Verify details opens the next selected request automatically, including other payment types. After the last request, choose one-by-one or bulk bank processing."
                    : "The Director approved this Claim and the Manager was notified for information. Check the Claim, receipts and payment details, then mark the payment as processed."}
                </span>
                <div className={styles.financeFields}>
                  <label>
                    <span>Payment date *</span>
                    <input
                      onChange={(event) => setPaymentDate(event.target.value)}
                      type="date"
                      value={paymentDate}
                    />
                  </label>
                  <label>
                    <span>Payment reference *</span>
                    <input readOnly value={reference} />
                  </label>
                  <label>
                    <span>Finance remarks</span>
                    <textarea
                      onChange={(event) => setNotes(event.target.value)}
                      placeholder="Optional processing notes"
                      rows={3}
                      value={notes}
                    />
                  </label>
                </div>
                <label className={styles.financePaymentConfirmation}>
                  <input
                    checked={paymentProcessed}
                    onChange={(event) =>
                      setPaymentProcessed(event.target.checked)
                    }
                    type="checkbox"
                  />
                  <span>
                    {onPreparePayment
                      ? "I checked the request, beneficiary and payment details."
                      : "I confirm that this payment has been processed."}
                  </span>
                </label>
                <button
                  className={styles.primary}
                  disabled={
                    saving ||
                    !paymentDate ||
                    !reference.trim() ||
                    !paymentProcessed
                  }
                  onClick={processPayment}
                  type="button"
                >
                  {onPreparePayment
                    ? "Verify details →"
                    : "Mark as payment processed →"}
                </button>
                <div className={styles.divider}>or reject with a reason</div>
                <label>
                  <span>Rejection reason</span>
                  <textarea
                    onChange={(event) => setRemarks(event.target.value)}
                    placeholder="Explain why this Claim is rejected"
                    rows={4}
                    value={remarks}
                  />
                </label>
                <button
                  className={styles.returnButton}
                  disabled={saving || remarks.trim().length < 5}
                  onClick={returnRequest}
                  type="button"
                >
                  Reject Claim
                </button>
              </>
            ) : awaitingProof ? (
              <>
                <span>
                  The payment is recorded. Upload its transaction receipt or
                  proof to complete the Claim.
                </span>
                <label>
                  <span>Transaction proof *</span>
                  <input
                    accept="application/pdf,image/png,image/jpeg"
                    type="file"
                    onChange={(event) =>
                      setPaymentProof(event.target.files?.[0] ?? null)
                    }
                  />
                </label>
                <button
                  className={styles.primary}
                  disabled={saving || !paymentProof}
                  onClick={uploadProof}
                  type="button"
                >
                  Upload transaction proof →
                </button>
              </>
            ) : proofUploaded ? (
              <>
                <span>
                  The payment transaction proof has been uploaded. Confirm
                  completion to archive this Claim in Payment Records.
                </span>
                <button
                  className={styles.primary}
                  disabled={saving}
                  onClick={completeClaim}
                  type="button"
                >
                  Complete and move to Payment Records →
                </button>
              </>
            ) : (
              <>
                <span>
                  This Claim is currently{" "}
                  {standardPaymentStatusLabel(record.status)}.
                </span>
                {record.returnRemarks && (
                  <p className={styles.remark}>
                    <strong>Reason of rejection:</strong> {record.returnRemarks}
                  </p>
                )}
              </>
            )}
          </section>
          {embedded ? (
            <FinanceCurrentNextProcess
              status={record.status}
              title="Finance payment"
              copy={
                readyForPayment
                  ? "Record the approved payment, then upload its transaction proof."
                  : awaitingProof
                    ? "Upload the payment transaction proof to complete the Claim."
                    : proofUploaded
                      ? "Confirm completion and move this Claim to Payment Records."
                      : "No Finance action is currently required."
              }
            />
          ) : (
            <ClaimWorkflow record={record} />
          )}
        </aside>
      </div>
    </main>
  );
}
function State({ title, copy }: { title: string; copy: string }) {
  return (
    <main className={styles.state}>
      <h1>{title}</h1>
      <p>{copy}</p>
      <Link href="/beta/finance/payment-requests/claims">
        Back to Finance Claims
      </Link>
    </main>
  );
}
