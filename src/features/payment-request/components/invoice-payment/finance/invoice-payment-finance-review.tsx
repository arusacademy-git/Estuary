"use client";
import { publishFinanceSaved, publishFinanceFeedback } from "@/features/payment-request/components/shared/approval-result-banner";
import { invoiceCanProcess } from "@/domain/payment-requests/invoice-payment/workflow";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  completeInvoicePaymentByFinance,
  fetchInvoicePayment,
  processInvoicePaymentByFinance,
  returnInvoicePaymentByFinance,
  uploadInvoicePaymentProofByFinance,
} from "@/data/payment-requests/invoice-payment/api";
import type {
  InvoicePaymentRequestRecord,
  PaymentRequestDocument,
} from "@/domain/payment-requests/invoice-payment/types";
import { standardPaymentStatusLabel } from "@/domain/payment-requests/standard-payment-status";
import {
  getBetaAccount,
  readBetaSession,
  type BetaAccount,
} from "@/lib/auth/beta-accounts";

import styles from "./invoice-payment-finance.module.css";
import { FinanceCurrentNextProcess } from "../../finance-pending-processing/finance-current-next-process";
import { InvoicePaymentReviewDetails } from "../shared/invoice-payment-review-details";
import { InvoicePaymentTracker } from "../invoice-payment-tracker";
import {
  notifyStaffInvoicePaymentCompleted,
  notifyStaffInvoicePaymentReturned,
} from "@/features/payment-request/notifications/invoice-payment-notifications";

function date(value: string) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : new Intl.DateTimeFormat("en-MY", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(parsed);
}
function downloadDocument(document: PaymentRequestDocument) {
  const link = window.document.createElement("a");
  link.href = document.dataUrl;
  link.download = document.fileName;
  link.click();
}
const today = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
function readProof(file: File) {
  return new Promise<PaymentRequestDocument>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve({
        id: crypto.randomUUID(),
        fileName: file.name,
        mimeType: file.type,
        size: file.size,
        dataUrl: String(reader.result),
      });
    reader.onerror = () =>
      reject(new Error("The transaction proof could not be read."));
    reader.readAsDataURL(file);
  });
}

export function InvoicePaymentFinanceReview({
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

  initialRecord?: InvoicePaymentRequestRecord;
}) {
  const [account, setAccount] = useState<BetaAccount | null>(null);
  const [record, setRecord] = useState<InvoicePaymentRequestRecord | null>(
    initialRecord ?? null,
  );
  const [checked, setChecked] = useState(Boolean(initialRecord));
  const [returnRemarks, setReturnRemarks] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [paymentDate, setPaymentDate] = useState(today);
  const [paymentReference, setPaymentReference] = useState(
    initialRecord?.financePaymentReference ??
      initialRecord?.requestNumber ??
      "",
  );
  const [transactionProof, setTransactionProof] = useState<File | null>(null);
  const [error, setErrorState] = useState("");
  function setError(value: string) {
    setErrorState(value);
    publishFinanceFeedback(null);
  }
  const [success, setSuccess] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setAccount(readBetaSession());
    if (initialRecord) {
      setRecord(initialRecord);
      setPaymentDate(initialRecord.financePaymentDate ?? today());
      setPaymentReference(
        initialRecord.financePaymentReference ?? initialRecord.requestNumber,
      );
      setChecked(true);
      return;
    }
    fetchInvoicePayment(requestId)
      .then((item) => {
        setRecord(item);
        setPaymentDate(item.financePaymentDate ?? today());
        setPaymentReference(item.financePaymentReference ?? item.requestNumber);
      })
      .finally(() => setChecked(true));
  }, [initialRecord, requestId]);
  function announceUpdate() {
    window.dispatchEvent(new Event("estuary:finance-queue-changed"));
    window.dispatchEvent(new Event("estuary:action-counts-changed"));
  }
  async function processPayment() {
    if (!record || !account) return;
    if (!confirmed || !paymentDate || !paymentReference.trim()) {
      setError("Confirm the payment date, reference and supporting documents.");
      return;
    }
    setError("");
    setIsSaving(true);
    try {
      if (onPreparePayment) {
        await onPreparePayment({
          paymentDate: paymentDate,
          paymentReference: paymentReference.trim(),
          notes: undefined,
        });
        setSuccess(
          "Details verified. Continue to bank payment steps below; payment is still pending.",
        );
        return;
      }
      const updated = await processInvoicePaymentByFinance(
        record.id,
        account.id,
        paymentDate,
        paymentReference,
      );
      setRecord(updated);
      publishFinanceSaved(updated);
      setSuccess(
        "Payment processed. Waiting for Director bank approval before proof can be uploaded.",
      );
      announceUpdate();
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "The request could not be completed.",
      );
    } finally {
      setIsSaving(false);
    }
  }
  async function uploadProof() {
    if (!record || !account || !transactionProof) {
      setError("Upload the payment transaction proof.");
      return;
    }
    setError("");
    setIsSaving(true);
    try {
      const proof = await readProof(transactionProof);
      const updated = await uploadInvoicePaymentProofByFinance(
        record.id,
        account.id,
        proof,
      );
      setRecord(updated);
      publishFinanceSaved(updated);
      setTransactionProof(null);
      setSuccess("Transaction proof uploaded and Invoice Payment completed.");
      announceUpdate();
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "The proof could not be uploaded.",
      );
    } finally {
      setIsSaving(false);
    }
  }
  async function completeRequest() {
    if (!record || !account) return;
    setError("");
    setIsSaving(true);
    try {
      const updated = await completeInvoicePaymentByFinance(
        record.id,
        account.id,
      );
      notifyStaffInvoicePaymentCompleted(updated, account);
      setRecord(updated);
      publishFinanceSaved(updated);
      setSuccess("The Invoice Payment was marked as completed.");
      announceUpdate();
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "The request could not be completed.",
      );
    } finally {
      setIsSaving(false);
    }
  }
  async function returnToStaff() {
    if (!record || !account) return;
    setError("");
    setIsSaving(true);
    try {
      const updated = await returnInvoicePaymentByFinance(
        record.id,
        account.id,
        returnRemarks,
      );
      notifyStaffInvoicePaymentReturned(updated, account, "Finance");
      setRecord(updated);
      publishFinanceSaved(updated);
      setSuccess(
        "The Invoice Payment was rejected and closed. The requester must submit a new form.",
      );
      announceUpdate();
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "The request could not be rejected.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  if (!checked)
    return (
      <StatePage
        title="Loading request"
        copy="Reading the Invoice Payment details…"
      />
    );
  if (!account || account.role !== "finance")
    return (
      <StatePage
        title="Finance access required"
        copy="This page is available only to Finance."
      />
    );
  if (!record)
    return (
      <StatePage
        title="Invoice Payment not found"
        copy="The local request could not be found in this browser."
      />
    );

  const mayProcess = Boolean(account && invoiceCanProcess(record, account.id));
  const canProcess = mayProcess && record.status === "PENDING_FINANCE_REVIEW";
  const canUploadProof = mayProcess && record.status === "APPROVED_IN_BANK";
  const canComplete =
    mayProcess && record.status === "TRANSACTION_PROOF_UPLOADED";
  const canAct = canProcess || canUploadProof || canComplete;
  const managerName =
    getBetaAccount(record.managerApproverId)?.name ?? record.managerApproverId;
  const directorName =
    getBetaAccount(record.directorApproverId)?.name ??
    record.directorApproverId;
  return (
    <main className={styles.page}>
      {!embedded && (
        <div className={styles.backRow}>
          <Link href="/beta/finance/payment-requests/invoice-payments">
            ← Back to Invoice Payments
          </Link>
        </div>
      )}
      {error && (
        <div className={styles.errorNotice} role="alert">
          {error}
        </div>
      )}
      {!embedded && success && (
        <div className={styles.successNotice} role="status">
          {success}
        </div>
      )}
      <div className={styles.detailLayout}>
        <InvoicePaymentReviewDetails record={record} />
        <div className={styles.rightRail}>
          <aside className={styles.actionPanel}>
            <p>Finance action</p>
            {record.paymentProofDueAt && (
              <p>
                Transaction proof due:{" "}
                {new Date(record.paymentProofDueAt).toLocaleString("en-MY", {
                  timeZone: "Asia/Kuala_Lumpur",
                })}{" "}
                · 24 elapsed hours from submission
                {record.paymentProofUploadedAt
                  ? ` · uploaded ${new Date(record.paymentProofUploadedAt).toLocaleString("en-MY", { timeZone: "Asia/Kuala_Lumpur" })}`
                  : ""}
              </p>
            )}
            <h2>
              {canProcess
                ? onPreparePayment
                  ? "Verify payment details"
                  : "Mark payment as processed"
                : canUploadProof
                  ? "Upload transaction proof"
                  : canComplete
                    ? "Complete payment record"
                    : record.status === "COMPLETED"
                      ? "Payment completed"
                      : record.status === "PAYMENT_PROCESSED"
                        ? "Waiting for Director bank approval"
                        : "Verification recorded"}
            </h2>
            {canAct ? (
              <>
                {canProcess && (
                  <>
                    <span>
                      {onPreparePayment
                        ? "Check the invoice, beneficiary and supporting documents. Verify details opens the next selected request automatically, including other payment types. After the last request, choose one-by-one or bulk bank processing."
                        : "Check the invoice and supporting documents, then confirm the payment information."}
                    </span>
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
                      <input
                        className={styles.financeReference}
                        readOnly
                        value={paymentReference}
                      />
                    </label>
                    <label className={styles.confirmation}>
                      <input
                        checked={confirmed}
                        onChange={(event) => setConfirmed(event.target.checked)}
                        type="checkbox"
                      />
                      <span>
                        {onPreparePayment
                          ? "I checked the request, beneficiary and supporting documents."
                          : "I confirm that this payment has been processed and I reviewed the supporting documents."}
                      </span>
                    </label>
                    <button
                      className={styles.primaryAction}
                      disabled={
                        isSaving ||
                        !confirmed ||
                        !paymentDate ||
                        !paymentReference.trim()
                      }
                      type="button"
                      onClick={processPayment}
                    >
                      {onPreparePayment
                        ? "Verify details"
                        : "Mark as payment processed"}{" "}
                      <b aria-hidden="true">→</b>
                    </button>
                  </>
                )}
                {canUploadProof && (
                  <>
                    <span>
                      The payment is verified. Upload its transaction receipt or
                      proof; this request remains in the Finance queue.
                    </span>
                    <div className={styles.recordedPayment}>
                      <small>Payment date</small>
                      <strong>
                        {date(record.financePaymentDate ?? paymentDate)}
                      </strong>
                      <small>Payment reference</small>
                      <strong>
                        {record.financePaymentReference ?? paymentReference}
                      </strong>
                    </div>
                    <label>
                      <span>Payment transaction proof</span>
                      <input
                        accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                        onChange={(event) =>
                          setTransactionProof(
                            event.currentTarget.files?.[0] ?? null,
                          )
                        }
                        type="file"
                      />
                    </label>
                    <button
                      className={styles.primaryAction}
                      disabled={isSaving || !transactionProof}
                      type="button"
                      onClick={uploadProof}
                    >
                      Upload transaction proof <b aria-hidden="true">→</b>
                    </button>
                  </>
                )}
                {canComplete && (
                  <>
                    <span>
                      The transaction proof has been uploaded. Review the record
                      before completing it.
                    </span>
                    {record.financeTransactionProof && (
                      <button
                        className={styles.proofLink}
                        type="button"
                        onClick={() =>
                          downloadDocument(record.financeTransactionProof!)
                        }
                      >
                        Open {record.financeTransactionProof.fileName} ↗
                      </button>
                    )}
                    <button
                      className={styles.primaryAction}
                      disabled={isSaving}
                      type="button"
                      onClick={completeRequest}
                    >
                      Mark as completed <b aria-hidden="true">→</b>
                    </button>
                  </>
                )}
                {canProcess && (
                  <>
                    <div className={styles.actionDivider}>
                      <span>or reject with a reason</span>
                    </div>
                    <label>
                      <span>Rejection reason</span>
                      <textarea
                        rows={4}
                        placeholder="Explain why this request is rejected. Rejection is final."
                        value={returnRemarks}
                        onChange={(event) =>
                          setReturnRemarks(event.target.value)
                        }
                      />
                    </label>
                    <button
                      className={styles.returnAction}
                      disabled={isSaving || returnRemarks.trim().length < 5}
                      type="button"
                      onClick={returnToStaff}
                    >
                      Reject request
                    </button>
                  </>
                )}
              </>
            ) : (
              <>
                <span>
                  {record.staffId === account?.id && (
                    <>
                      Another Finance user must process this Invoice Payment.
                      <br />
                    </>
                  )}
                  This request is now:{" "}
                  <strong>{standardPaymentStatusLabel(record.status)}</strong>.
                </span>
                {record.financeVerifiedAt && (
                  <small>Completed {date(record.financeVerifiedAt)}</small>
                )}
                {record.financeReturnRemarks && (
                  <div className={styles.returnedReason}>
                    <strong>Reason of rejection</strong>
                    <p>{record.financeReturnRemarks}</p>
                  </div>
                )}
              </>
            )}
          </aside>
          {embedded ? (
            <FinanceCurrentNextProcess
              status={record.status}
              title="Finance verification"
              copy="Verify the invoice and supporting documents before processing, or reject the request with a reason."
            />
          ) : (
            <Progress
              record={record}
              managerName={managerName}
              directorName={directorName}
            />
          )}
        </div>
      </div>
    </main>
  );
}

function Progress({
  record,
}: {
  record: InvoicePaymentRequestRecord;
  managerName: string;
  directorName: string;
}) {
  return <InvoicePaymentTracker record={record} />;
}
function StatePage({ title, copy }: { title: string; copy: string }) {
  return (
    <main className={styles.statePage}>
      <h1>{title}</h1>
      <p>{copy}</p>
      <Link href="/beta/finance/payment-requests/invoice-payments">
        Back to Invoice Payments
      </Link>
    </main>
  );
}
