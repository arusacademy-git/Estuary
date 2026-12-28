"use client";
import { publishFinanceSaved, publishFinanceFeedback } from "@/features/payment-request/components/shared/approval-result-banner";

import { useState } from "react";

import {
  completePaymentVoucher,
  uploadPaymentVoucherProof,
  markPaymentVoucherPaymentProcessed,
  markPaymentVoucherInactive,
  recordPaymentVoucherPdfGenerated,
  returnPaymentVoucherForNewSignature,
  savePaymentVoucherFinanceInformation,
  startPaymentVoucherFinanceProcessing,
} from "@/data/payment-vouchers/payment-voucher-api";
import type { PaymentVoucherRecord } from "@/domain/payment-vouchers/types";
import {
  notifyStaffPdfReady,
  notifyStaffPvCompleted,
  notifyStaffPvInactive,
  notifyStaffSignedPvReturned,
} from "@/features/payment-voucher/notifications/payment-voucher-notifications";
import { previewPaymentVoucherPdf, downloadPaymentVoucherPdf } from "@/features/payment-voucher/pdf/download-payment-voucher-pdf";
import { PaymentVoucherReviewDetails } from "@/features/payment-voucher/components/shared/payment-voucher-review-modal";
import type { BetaAccount } from "@/lib/auth/beta-accounts";

import styles from "./finance-payment.module.css";

type FinanceProcessingPanelProps = {
  onPreparePayment?: (details: {
    paymentDate: string;
    paymentReference: string;
    notes?: string;
  }) => void | Promise<void>;

  finance: BetaAccount;
  voucher: PaymentVoucherRecord;
  onUpdated: () => void | Promise<void>;
  onClose?: () => void;
  onProcessingStarted?: (voucherId: string) => void;
};

const today = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);

export function FinanceProcessingPanel({
  finance,
  voucher: initialVoucher,
  onUpdated,
  onClose,
  onProcessingStarted,
  onPreparePayment,
}: FinanceProcessingPanelProps) {
  const [savedVoucher, setSavedVoucher] = useState<PaymentVoucherRecord | null>(null);
  const voucher = savedVoucher?.id === initialVoucher.id &&
    (Date.parse(savedVoucher.updatedAt) || 0) >= (Date.parse(initialVoucher.updatedAt) || 0)
    ? savedVoucher : initialVoucher;
  function refreshInBackground() {
    void Promise.resolve().then(onUpdated).catch(() => {
      console.error("The saved PV could not be refreshed in the Finance list.");
    });
  }
  const [paymentDate, setPaymentDate] = useState(voucher.paymentDate || today());
  const [financeRemarks, setFinanceRemarks] = useState(voucher.paymentRemarks || "");
  const [paymentProcessed, setPaymentProcessed] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setErrorState] = useState("");
  function setError(value: string) {
    setErrorState(value);
    publishFinanceFeedback(null);
  }
  const [showInactiveForm, setShowInactiveForm] = useState(false);
  const [inactiveRemarks, setInactiveRemarks] = useState("");
  const [transactionProof, setTransactionProof] = useState<File | null>(null);
  const [showReturnForm, setShowReturnForm] = useState(false);
  const [returnRemarks, setReturnRemarks] = useState("");
  const [signedPvReviewed, setSignedPvReviewed] = useState(false);
  const [showSignedPvPreview, setShowSignedPvPreview] = useState(false);

  const isPaymentProcessingStage = ["APPROVED_FOR_PAYMENT", "FINANCE_PROCESSING"].includes(
    voucher.status,
  );
  const isWaitingForBankApproval = voucher.status === "PAYMENT_PROCESSED";
  const isGenerationStage = voucher.status === "APPROVED_IN_BANK";
  const isWaitingForSignature = [
    "AWAITING_RECIPIENT_SIGNATURE",
    "AWAITING_SIGNED_PV_UPLOAD",
    "AWAITING_STAFF_CONFIRMATION",
  ].includes(voucher.status);
  const isFinalVerification = voucher.status === "PENDING_FINANCE_VERIFICATION";

  const canMarkInactive = ["APPROVED_FOR_PAYMENT", "FINANCE_PROCESSING"].includes(voucher.status);

  async function markPaymentProcessed() {
    if (!paymentDate || !paymentProcessed) return;

    setProcessing(true);
    setMessage("");
    setError("");

    try {
      if (onPreparePayment && true) {
        await onPreparePayment({
          paymentDate: paymentDate,
          paymentReference: voucher.voucherNumber,
          notes: financeRemarks.trim(),
        });
        setMessage(
          "Details verified. Continue to bank payment steps below; payment is still pending.",
        );
        return;
      }
      if (voucher.status === "APPROVED_FOR_PAYMENT") {
        await startPaymentVoucherFinanceProcessing(voucher.id, finance.id);
        onProcessingStarted?.(voucher.id);
      }

      await savePaymentVoucherFinanceInformation(voucher.id, {
        financeId: finance.id,
        paymentDate,
        paymentReference: voucher.voucherNumber,
        paymentRemarks: financeRemarks.trim() || undefined,
        paymentProofFileName: voucher.paymentProofFileName || voucher.receiptFileName || undefined,
      });

      const processedVoucher = await markPaymentVoucherPaymentProcessed(voucher.id, finance.id);
      setSavedVoucher(processedVoucher);
      publishFinanceSaved(processedVoucher);
      refreshInBackground();
      setMessage(
        `${processedVoucher.voucherNumber} was marked as payment processed and is waiting for Director bank approval.`,
      );
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "The payment could not be marked as processed.",
      );
    } finally {
      setProcessing(false);
    }
  }

  async function uploadProof() {
    if (!transactionProof) return;
    setProcessing(true);
    setError("");
    try {
      const updated = await uploadPaymentVoucherProof(voucher.id, finance.id, transactionProof);
      setSavedVoucher(updated);
      publishFinanceSaved(updated);
      setTransactionProof(null);
      refreshInBackground();
      setMessage("Transaction proof uploaded. Payment timing is complete; generate the PV next.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Proof upload failed.");
    } finally {
      setProcessing(false);
    }
  }

  async function generatePaymentVoucher() {
    setProcessing(true);
    setMessage("");
    setError("");

    try {
      const generatedVoucher = await recordPaymentVoucherPdfGenerated(voucher.id, finance.id);
      setSavedVoucher(generatedVoucher);
      publishFinanceSaved(generatedVoucher);
      notifyStaffPdfReady(generatedVoucher, finance);
      onClose?.();
      refreshInBackground();
      setMessage(
        "PV generated. The requester can now send it to the external recipient for signing.",
      );
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "The Payment Voucher could not be generated.",
      );
    } finally {
      setProcessing(false);
    }
  }

  async function rejectAndLockPaymentVoucher() {
    const cleanedRemarks = inactiveRemarks.trim();

    if (!cleanedRemarks) {
      setError("Enter the Finance rejection reason.");
      return;
    }

    setProcessing(true);
    setMessage("");
    setError("");

    try {
      const updatedVoucher = await markPaymentVoucherInactive(
        voucher.id,
        finance.id,
        cleanedRemarks,
      );

      setSavedVoucher(updatedVoucher);
      publishFinanceSaved(updatedVoucher);
      notifyStaffPvInactive(updatedVoucher, finance);
      refreshInBackground();
      setInactiveRemarks("");
      setShowInactiveForm(false);
      setMessage(
        "The Payment Voucher was rejected and locked. The requester must create a new PV.",
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The Payment Voucher could not be marked inactive.",
      );
    } finally {
      setProcessing(false);
    }
  }

  function selectTransactionProof(file: File | undefined) {
    setError("");

    if (!file) {
      setTransactionProof(null);
      return;
    }

    const allowedTypes = ["application/pdf", "image/png", "image/jpeg"];
    if (!allowedTypes.includes(file.type)) {
      setTransactionProof(null);
      setError("Upload the transaction proof as a PDF, JPG or PNG file.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setTransactionProof(null);
      setError("The transaction proof must be 10 MB or smaller.");
      return;
    }

    setTransactionProof(file);
  }

  async function archivePaymentVoucher() {
    if (!signedPvReviewed) return;

    setProcessing(true);
    setMessage("");
    setError("");

    try {
      const completedVoucher = await completePaymentVoucher(voucher.id, finance.id);
      setSavedVoucher(completedVoucher);
      publishFinanceFeedback({ tone: "success", title: `${completedVoucher.voucherNumber} — completed.`, detail: "The signed PV was verified, archived and locked." });
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("estuary:payment-vouchers-changed"));
        try {
          window.localStorage.setItem("estuary:payment-vouchers-updated", String(Date.now()));
        } catch { /* Cross-tab refresh is optional when browser storage is unavailable. */ }
      }
      notifyStaffPvCompleted(completedVoucher, finance);
      onClose?.();
      refreshInBackground();
      setMessage(
        "The signed PV was verified. The record is completed, archived and locked in Payment Records.",
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The signed Payment Voucher could not be archived.",
      );
    } finally {
      setProcessing(false);
    }
  }

  async function returnSignedPaymentVoucher() {
    const remarks = returnRemarks.trim();
    if (!remarks) {
      setError("Enter Finance remarks before returning the signed PV.");
      return;
    }

    setProcessing(true);
    setMessage("");
    setError("");

    try {
      const returnedVoucher = await returnPaymentVoucherForNewSignature(
        voucher.id,
        finance.id,
        remarks,
      );
      setSavedVoucher(returnedVoucher);
      publishFinanceFeedback({ tone: "warning", title: `${returnedVoucher.voucherNumber} — signed PV returned.`, detail: "The requester must arrange the corrected recipient signature. Finance verification remains pending." });
      setSignedPvReviewed(false);
      notifyStaffSignedPvReturned(returnedVoucher, finance);
      refreshInBackground();
      setShowReturnForm(false);
      setReturnRemarks("");
      setMessage("The signed PV was returned to the requester for correction.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The signed Payment Voucher could not be returned.",
      );
    } finally {
      setProcessing(false);
    }
  }

  async function previewSignedPaymentVoucher() {
    if (voucher.signedPvDataUrl) {
      setSignedPvReviewed(true);
      setShowSignedPvPreview(true);
      setMessage("Signed PV opened for Finance verification.");
      setError("");
      return;
    }

    setProcessing(true);
    setMessage("");
    setError("");

    try {
      await previewPaymentVoucherPdf(voucher);
      setSignedPvReviewed(true);
      setMessage("Signed PV opened for Finance verification.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The signed Payment Voucher could not be previewed.",
      );
    } finally {
      setProcessing(false);
    }
  }

  async function downloadSignedPaymentVoucher() {
    setProcessing(true);
    setError("");
    try {
      if (voucher.signedPvDataUrl) {
        const link = document.createElement("a");
        link.href = voucher.signedPvDataUrl;
        link.download = voucher.signedPvFileName || `${voucher.voucherNumber}-signed.pdf`;
        link.click();
      } else {
        if (!voucher.recipientSignatureDataUrl) throw new Error("The signed PV is not available. Refresh the request and try again.");
        await downloadPaymentVoucherPdf(voucher);
      }
      setSignedPvReviewed(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The signed PV could not be downloaded.");
    } finally {
      setProcessing(false);
    }
  }

  if (finance.id === voucher.submitterId)
    return <p>Another Finance user must process and verify your Payment Voucher.</p>;

  return (
    <div className={styles.workspace}>
      <PaymentVoucherReviewDetails voucher={voucher} />

      <aside className={styles.actions}>
        <h3>
          {isFinalVerification
            ? "Verify signed Payment Voucher"
            : isWaitingForSignature
              ? "Signed PV in progress"
              : isWaitingForBankApproval
                ? "Waiting for Director bank approval"
                : isGenerationStage
                  ? "Generate Payment Voucher"
                  : onPreparePayment
                    ? "Verify payment details"
                    : "Mark payment as processed"}
        </h3>

        {!onClose && message && <div className={styles.success}>{message}</div>}
        {error && <div className={styles.error}>{error}</div>}
        {voucher.paymentProofUploadedAt && (
          <a
            href={`/api/v1/payment-vouchers/${encodeURIComponent(voucher.id)}/finance/payment-proof?financeId=${encodeURIComponent(finance.id)}`}
            target="_blank"
            rel="noreferrer"
          >
            View stored transaction proof
          </a>
        )}

        {isPaymentProcessingStage && (
          <>
            <label>
              <span>Payment date</span>
              <input
                onChange={(event) => setPaymentDate(event.target.value)}
                type="date"
                value={paymentDate}
              />
            </label>
            <label>
              <span>Payment reference</span>
              <input readOnly value={voucher.voucherNumber} />
            </label>
            <label>
              <span>Finance remarks</span>
              <textarea
                onChange={(event) => setFinanceRemarks(event.target.value)}
                placeholder="Optional payment remarks"
                rows={4}
                value={financeRemarks}
              />
            </label>
            <label className={styles.paymentConfirmation}>
              <input
                checked={paymentProcessed}
                onChange={(event) => setPaymentProcessed(event.target.checked)}
                type="checkbox"
              />
              <span>
                {onPreparePayment
                  ? "I checked the request, beneficiary and payment details."
                  : "I confirm that this payment has been processed."}
              </span>
            </label>
            <div className={styles.primaryActions}>
              <button
                className={styles.generateButton}
                disabled={processing || !paymentDate || !paymentProcessed}
                onClick={markPaymentProcessed}
                type="button"
              >
                {processing
                  ? "Saving…"
                  : onPreparePayment
                    ? "Verify details"
                    : "Mark as payment processed"}
              </button>
              {canMarkInactive && voucher.status !== "INACTIVE" && (
                <button
                  className={styles.inactiveToggle}
                  onClick={() => {
                    setShowInactiveForm((current) => !current);
                    setError("");
                  }}
                  type="button"
                >
                  {showInactiveForm ? "Cancel rejection" : "Reject PV"}
                </button>
              )}
            </div>
          </>
        )}

        {isWaitingForBankApproval && (
          <section className={styles.waitingCard}>
            <span>Finance payment is processed</span>
            <strong>Waiting for Director approval in the bank</strong>
            <p>
              The PV can only be generated after the Director confirms Approved in bank from the
              Finance payment list.
            </p>
          </section>
        )}

        {isGenerationStage && (
          <>
            {!voucher.paymentProofUploadedAt && <>
            <label className={styles.transactionProofUpload}>
              <span>
                Payment transaction proof · required within 24 elapsed hours of submission
              </span>
              <input
                accept=".pdf,.png,.jpg,.jpeg"
                type="file"
                onChange={(event) => selectTransactionProof(event.target.files?.[0])}
              />
              <small>
                {voucher.paymentProofUploadedAt
                  ? `Uploaded: ${voucher.paymentProofFileName}`
                  : (transactionProof?.name ?? "PDF, JPG or PNG · maximum 10 MB")}
              </small>
            </label>
            <button
              className={styles.generateButton}
              disabled={processing || !transactionProof}
              onClick={uploadProof}
              type="button"
            >
              Upload transaction proof
            </button>
            </>}
            <dl className={styles.verificationSummary}>
              <div>
                <dt>Payment date</dt>
                <dd>{voucher.paymentDate || paymentDate}</dd>
              </div>
              <div>
                <dt>Payment reference</dt>
                <dd>{voucher.paymentReference || voucher.voucherNumber}</dd>
              </div>
            </dl>
            {voucher.paymentProofUploadedAt && <button
              className={styles.generateButton}
              disabled={processing}
              onClick={generatePaymentVoucher}
              type="button"
            >
              {processing ? "Generating…" : "Generate PV"}
            </button>}
          </>
        )}

        {isWaitingForSignature && (
          <section className={styles.waitingCard}>
            <span>Waiting for requester / recipient</span>
            <strong>
              {voucher.status === "AWAITING_STAFF_CONFIRMATION"
                ? "Requester must verify the signed PV"
                : "External recipient must sign the PV"}
            </strong>
            <p>
              Finance payment information is locked for this stage. The record returns to Finance
              only after the signed PV is confirmed by the original requester.
            </p>
          </section>
        )}

        {isFinalVerification && (
          <>
            <dl className={styles.verificationSummary}>
              <div>
                <dt>Signed PV</dt>
                <dd>
                  <strong>{voucher.signedPvFileName || `${voucher.voucherNumber}-signed.pdf`}</strong>
                  <span className={styles.signedPvActions}>
                    <button
                      className={styles.signedPvLink}
                      disabled={processing}
                      onClick={downloadSignedPaymentVoucher}
                      type="button"
                    >
                      Download signed PV
                    </button>
                    <button
                      className={styles.previewSignedPvButton}
                      disabled={processing}
                      onClick={previewSignedPaymentVoucher}
                      type="button"
                    >
                      Preview
                    </button>
                  </span>
                </dd>
              </div>
              <div>
                <dt>Payment reference</dt>
                <dd>{voucher.voucherNumber}</dd>
              </div>
            </dl>

            {!signedPvReviewed && (
              <small className={styles.previewRequirement}>
                Preview or download the signed PV to enable archival.
              </small>
            )}

            {signedPvReviewed && <button
              className={styles.completeButton}
              disabled={processing}
              onClick={archivePaymentVoucher}
              type="button"
            >
              {processing ? "Archiving…" : "Archive and complete PV"}
            </button>}

            <button
              className={styles.returnButton}
              disabled={processing}
              onClick={() => {
                setShowReturnForm((current) => !current);
                setError("");
              }}
              type="button"
            >
              {showReturnForm ? "Cancel return" : "Return signed PV"}
            </button>

            {showReturnForm && (
              <section className={styles.returnCard}>
                <label>
                  <span>Reason for returning *</span>
                  <textarea
                    maxLength={500}
                    onChange={(event) => setReturnRemarks(event.target.value)}
                    placeholder="Explain what must be corrected"
                    rows={3}
                    value={returnRemarks}
                  />
                </label>
                <button
                  disabled={processing || !returnRemarks.trim()}
                  onClick={returnSignedPaymentVoucher}
                  type="button"
                >
                  Confirm return
                </button>
              </section>
            )}
          </>
        )}

        {canMarkInactive && voucher.status !== "INACTIVE" && showInactiveForm && (
          <section className={styles.inactiveAction}>
            <div className={styles.inactiveForm}>
              <label>
                <span>Finance rejection remarks</span>
                <textarea
                  maxLength={500}
                  onChange={(event) => setInactiveRemarks(event.target.value)}
                  placeholder="Explain why Finance cannot proceed with this Payment Voucher"
                  rows={4}
                  value={inactiveRemarks}
                />
              </label>
              <p>
                This locks the original PV. The requester must create a new Payment Voucher if
                another payment attempt is required.
              </p>
              <button
                className={styles.inactiveButton}
                disabled={processing || !inactiveRemarks.trim()}
                onClick={rejectAndLockPaymentVoucher}
                type="button"
              >
                Reject and lock PV
              </button>
            </div>
          </section>
        )}

        {isPaymentProcessingStage && (
          <small className={styles.helpText}>
            {onPreparePayment
              ? "Verify details opens the next selected request automatically, including other payment types. After the last request, choose one-by-one or bulk bank processing."
              : "Marking the payment as processed sends it to the Director bank approval stage. The PV is generated only after bank approval."}
          </small>
        )}

        <section className={styles.nextProcess}>
          <span>Current next process</span>
          <strong>
            {isFinalVerification
              ? "Signed PV verification and archival"
              : isWaitingForSignature
                ? "Recipient signature and requester confirmation"
                : isWaitingForBankApproval
                  ? "Director bank approval"
                  : isGenerationStage
                    ? "Finance generates the PV"
                    : "Finance processes the payment"}
          </strong>
          <p>
            {isFinalVerification
              ? "Open and verify the signed PV, then archive and lock the completed record in Payment Records. The earlier transaction proof is retained."
              : isWaitingForSignature
                ? "The requester sends the PV to the recipient. After the recipient signs it, the requester confirms the signed PV and sends it back to Finance."
                : isWaitingForBankApproval
                  ? "Wait for the Director to approve the processed payment in the bank before generating the Payment Voucher."
                  : isGenerationStage
                    ? "Generate the Payment Voucher, then notify the requester to send it to the external recipient for signing."
                    : onPreparePayment
                      ? "Verify details opens the next selected request automatically, including other payment types. After the last request, choose one-by-one or bulk bank processing."
                      : "Verify the request, record the payment information and mark the payment as processed."}
          </p>
        </section>
      </aside>
      {showSignedPvPreview && voucher.signedPvDataUrl && (
        <div
          className={styles.signedPvPreviewBackdrop}
          onClick={() => setShowSignedPvPreview(false)}
          role="presentation"
        >
          <section
            aria-labelledby="signed-pv-preview-title"
            aria-modal="true"
            className={styles.signedPvPreviewModal}
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <header>
              <div>
                <span>Signed Payment Voucher</span>
                <h3 id="signed-pv-preview-title">
                  {voucher.signedPvFileName || `${voucher.voucherNumber}-signed.pdf`}
                </h3>
              </div>
              <button
                aria-label="Close signed PV preview"
                onClick={() => setShowSignedPvPreview(false)}
                type="button"
              >
                ×
              </button>
            </header>
            <iframe
              src={voucher.signedPvDataUrl}
              title={`Signed Payment Voucher ${voucher.voucherNumber}`}
            />
            <footer className={styles.signedPvPreviewActions}>
              <button
                className={styles.completeButton}
                disabled={processing}
                onClick={archivePaymentVoucher}
                type="button"
              >
                {processing ? "Archiving…" : "Archive and complete PV"}
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}

// Compatibility export for the dedicated Finance Payment Voucher page.
// The combined queue imports FinanceProcessingPanel from this same file.
export const FinancePaymentPanel = FinanceProcessingPanel;
