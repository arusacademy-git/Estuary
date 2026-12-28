"use client";
import { publishFinanceSaved, publishFinanceFeedback } from "@/features/payment-request/components/shared/approval-result-banner";

import Link from "next/link";
import { useEffect, useState, type ChangeEvent } from "react";

import {
  fetchPettyCashRequest,
  markPettyCashPaid,
  returnPettyCashByFinance,
  returnPettyCashReconciliation,
  reviewPettyCashByFinancePeer,
  verifyPettyCashByFinance,
  verifyPettyCashReconciliation,
} from "@/data/payment-requests/petty-cash/api";
import {
  notifyPettyCashFinancePeerReviewed,
  notifyPettyCashFinanceVerified,
  notifyPettyCashPaid,
  notifyPettyCashReturned,
} from "@/features/payment-request/notifications/petty-cash-notifications";
import type { PettyCashRecord } from "@/domain/payment-requests/petty-cash/types";
import { readBetaSession, type BetaAccount } from "@/lib/auth/beta-accounts";

import styles from "../petty-cash.module.css";
import { FinanceCurrentNextProcess } from "../../finance-pending-processing/finance-current-next-process";
import { PettyCashReviewDetails } from "../shared/petty-cash-review-details";

const today = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
const MAX_RECEIPT_SIZE = 2.5 * 1024 * 1024;
const ACCEPTED_RECEIPT_TYPES = ["application/pdf", "image/png", "image/jpeg"];
const money = (value: number) =>
  new Intl.NumberFormat("en-MY", { style: "currency", currency: "MYR" }).format(
    value,
  );
function date(value?: string) {
  if (!value) return "—";
  const parsed = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(parsed.getTime())
    ? value
    : new Intl.DateTimeFormat("en-MY", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(parsed);
}
function readReceipt(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("The receipt could not be read."));
    reader.onerror = () => reject(new Error("The receipt could not be read."));
    reader.readAsDataURL(file);
  });
}

export function PettyCashFinanceReview({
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

  initialRecord?: PettyCashRecord;
}) {
  const [account, setAccount] = useState<BetaAccount | null>(null);
  const [record, setRecord] = useState<PettyCashRecord | null>(
    initialRecord ?? null,
  );
  const [checked, setChecked] = useState(Boolean(initialRecord));
  const [paymentDate, setPaymentDate] = useState(
    initialRecord?.paymentDate ?? today(),
  );
  const [paymentReference, setPaymentReference] = useState(
    initialRecord?.paymentReference?.trim() ||
      initialRecord?.requestNumber ||
      "",
  );
  const [paymentProcessed, setPaymentProcessed] = useState(false);
  const [balanceReceived, setBalanceReceived] = useState(false);
  const [paymentProofLink, setPaymentProofLink] = useState(
    initialRecord?.paymentProofLink ?? "",
  );
  const [paymentProofName, setPaymentProofName] = useState("");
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
      setPaymentDate(initialRecord.paymentDate ?? today());
      setPaymentReference(
        initialRecord.paymentReference?.trim() || initialRecord.requestNumber,
      );
      setPaymentProcessed(false);
      setBalanceReceived(false);
      setPaymentProofLink(initialRecord.paymentProofLink ?? "");
      setChecked(true);
      return;
    }
    fetchPettyCashRequest(requestId)
      .then((next) => {
        setRecord(next);
        setPaymentDate(next.paymentDate ?? today());
        setPaymentReference(
          next.paymentReference?.trim() || next.requestNumber,
        );
        setPaymentProcessed(false);
        setBalanceReceived(false);
        setPaymentProofLink(next.paymentProofLink ?? "");
      })
      .catch((caught) =>
        setError(
          caught instanceof Error
            ? caught.message
            : "Request could not be loaded.",
        ),
      )
      .finally(() => setChecked(true));
  }, [initialRecord, requestId]);

  async function verify() {
    if (!account || !record) return;
    if (account.id === record.requesterId)
      return setError("Another Finance user must process this request.");
    const uploadingProof = record.status === "APPROVED_IN_BANK";
    if (!paymentDate || !paymentReference.trim() || !paymentProcessed) {
      setError("Confirm the payment date and reference before continuing.");
      return;
    }
    if (uploadingProof && !paymentProofLink.trim()) {
      setError(
        "Upload the Finance payment transaction proof before continuing.",
      );
      return;
    }
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      if (onPreparePayment && !uploadingProof) {
        await onPreparePayment({
          paymentDate: paymentDate,
          paymentReference: paymentReference.trim(),
          notes: notes.trim(),
        });
        setSuccess(
          "Details verified. Continue to bank payment steps below; payment is still pending.",
        );
        return;
      }
      const updated = await verifyPettyCashByFinance(record.id, {
        financeId: account.id,
        paymentDate,
        paymentReference: paymentReference.trim(),
        paymentProofLink: paymentProofLink.trim(),
        notes: notes.trim(),
      });
      notifyPettyCashFinanceVerified(updated, account);
      setRecord(updated);
      publishFinanceSaved(updated);
      window.dispatchEvent(new Event("estuary:finance-queue-changed"));
      window.dispatchEvent(new Event("estuary:action-counts-changed"));
      setSuccess(
        uploadingProof
          ? "Transaction proof uploaded. The request remains in Finance until it is released for requester reconciliation."
          : "Payment processed. Waiting for Director bank approval before proof can be uploaded.",
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Payment could not be verified.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function reviewFinanceRequest() {
    if (!account || !record) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const updated = await reviewPettyCashByFinancePeer(record.id, account.id);
      notifyPettyCashFinancePeerReviewed(updated, account);
      setRecord(updated);
      publishFinanceSaved(updated);
      window.dispatchEvent(new Event("estuary:finance-queue-changed"));
      window.dispatchEvent(new Event("estuary:action-counts-changed"));
      setSuccess(
        "Your informational preview was recorded. Finance processing continues independently.",
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The request could not be reviewed.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function selectReceipt(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    if (!ACCEPTED_RECEIPT_TYPES.includes(file.type)) {
      setError("Upload the payment receipt as a PDF, JPG or PNG file.");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_RECEIPT_SIZE) {
      setError("The payment receipt must be 2.5 MB or smaller.");
      event.target.value = "";
      return;
    }
    try {
      setPaymentProofLink(await readReceipt(file));
      setPaymentProofName(file.name);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The receipt could not be uploaded.",
      );
    }
  }

  async function markPaid() {
    if (
      !account ||
      !record ||
      !window.confirm(
        `Mark ${record.requestNumber} as paid and create the Money Out transaction?`,
      )
    )
      return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const updated = await markPettyCashPaid(record.id, account.id);
      notifyPettyCashPaid(updated, account);
      setRecord(updated);
      publishFinanceSaved(updated);
      setSuccess(
        "Funds released. The Money Out transaction was created and the request is now waiting for Staff reconciliation.",
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Request could not be marked paid.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function returnRequest() {
    if (!account || !record) return;
    if (remarks.trim().length < 5) {
      setError("Enter correction remarks before returning the request.");
      return;
    }
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const updated = await returnPettyCashByFinance(
        record.id,
        account.id,
        remarks.trim(),
      );
      notifyPettyCashReturned(updated, account, "Finance");
      setRecord(updated);
      publishFinanceSaved(updated);
      setSuccess(
        "The Petty Cash request was returned to Staff for correction.",
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Request could not be returned.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function reconcile(kind: "verify" | "return") {
    if (!account || !record) return;
    if (
      kind === "verify" &&
      Number(record.reconciliation?.returnedBalance || 0) > 0 &&
      !balanceReceived
    ) {
      setError("Confirm that Finance received the returned balance.");
      return;
    }
    if (kind === "return" && remarks.trim().length < 5) {
      setError("Enter correction remarks before returning the reconciliation.");
      return;
    }
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const updated =
        kind === "verify"
          ? await verifyPettyCashReconciliation(record.id, account.id)
          : await returnPettyCashReconciliation(
              record.id,
              account.id,
              remarks.trim(),
            );
      setRecord(updated);
      publishFinanceSaved(updated, kind === "return");
      setSuccess(
        kind === "verify"
          ? "Reconciliation verified. The Petty Cash request is complete."
          : "Reconciliation returned to the requester for correction.",
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The reconciliation action failed.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (!checked)
    return (
      <StatePage
        title="Loading request"
        copy="Reading the Petty Cash payment details…"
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
        title="Petty Cash request not found"
        copy={error || "The request could not be found."}
      />
    );

  const independent = record.requesterId !== account.id;
  const canVerify = independent && record.status === "PENDING_FINANCE_PAYMENT";
  const canUploadProof = independent && record.status === "APPROVED_IN_BANK";
  const canComplete =
    independent && record.status === "TRANSACTION_PROOF_UPLOADED";
  const canReconcile =
    independent && record.status === "PENDING_FINANCE_RECONCILIATION";
  const canPeerReview =
    !record.workflow &&
    record.requesterRole === "finance" &&
    record.financeReviewerRole === "finance" &&
    record.financeReviewerId === account.id &&
    record.requesterId !== account.id &&
    !record.requesterReviewedAt &&
    record.status !== "RETURNED_TO_STAFF";

  return (
    <main className={styles.managerReviewPage}>
      {!embedded && (
        <div className={styles.managerBackRow}>
          <Link href="/beta/finance/payment-requests/petty-cash">
            ← Back to Petty Cash payments
          </Link>
        </div>
      )}
      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}
      {!embedded && success && (
        <div className={styles.managerSuccess} role="status">
          {success}
        </div>
      )}
      <div className={styles.detailLayout}>
        <PettyCashReviewDetails record={record} />

        <div className={styles.detailRail}>
          <aside className={styles.managerDecisionPanel}>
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
            {record.reconciliationDueAt && (
              <p>
                Requester reconciliation due:{" "}
                {new Date(record.reconciliationDueAt).toLocaleString("en-MY", {
                  timeZone: "Asia/Kuala_Lumpur",
                })}{" "}
                · 24 elapsed hours from cash release.
              </p>
            )}
            <h2>
              {canPeerReview
                ? "Independently review request"
                : canVerify
                  ? onPreparePayment
                    ? "Verify payment details"
                    : "Mark payment as processed"
                  : canComplete
                    ? "Release Petty Cash"
                    : canReconcile
                      ? "Verify reconciliation"
                      : record.status === "RECONCILED"
                        ? "Reconciliation completed"
                        : record.status === "PAYMENT_PROCESSED"
                          ? "Waiting for Director bank approval"
                          : "Processing recorded"}
            </h2>
            {onPreparePayment && (
              <p>
                Check the Petty Cash request and payment details. Verify details
                opens the next selected request automatically, including other
                payment types. After the last request, choose one-by-one or bulk
                bank processing.
              </p>
            )}
            {record.status === "PAYMENT_PROCESSED" && (
              <p>
                The payment is processed. Proof upload becomes available after
                the assigned Director confirms bank approval.
              </p>
            )}
            {canPeerReview && (
              <>
                <span>
                  This request was submitted by Finance. Your independent
                  preview is informational and does not block payment
                  processing.
                </span>
                <button
                  className={styles.managerApproveButton}
                  disabled={saving}
                  onClick={reviewFinanceRequest}
                  type="button"
                >
                  Record independent preview <b aria-hidden="true">→</b>
                </button>
              </>
            )}
            {(canVerify || canUploadProof) && (
              <>
                <span>
                  {canVerify
                    ? "Record the payment date and reference. You may upload the transaction proof later from this Finance queue."
                    : "Upload the Finance payment transaction proof. The request remains listed until Finance releases it for reconciliation."}
                </span>
                <label>
                  <span>Payment date</span>
                  <input
                    type="date"
                    value={paymentDate}
                    onChange={(event) => setPaymentDate(event.target.value)}
                  />
                </label>
                <label>
                  <span>Payment reference</span>
                  <input readOnly value={paymentReference} />
                </label>
                {canUploadProof && (
                  <label>
                    <span>Upload payment transaction proof</span>
                    <div className={styles.financeReceiptUpload}>
                      <input
                        accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                        type="file"
                        onChange={selectReceipt}
                      />
                      <small>PDF, JPG or PNG · maximum 2.5 MB</small>
                      {paymentProofLink && (
                        <div>
                          <strong>
                            {paymentProofName || "Payment receipt attached"}
                          </strong>
                          <a
                            href={paymentProofLink}
                            rel="noreferrer"
                            target="_blank"
                          >
                            Preview
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              setPaymentProofLink("");
                              setPaymentProofName("");
                            }}
                          >
                            Remove
                          </button>
                        </div>
                      )}
                    </div>
                  </label>
                )}
                <label>
                  <span>Finance notes</span>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Optional payment notes"
                  />
                </label>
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
                  className={styles.managerApproveButton}
                  disabled={
                    saving ||
                    !paymentDate ||
                    !paymentReference.trim() ||
                    (canUploadProof && !paymentProofLink.trim()) ||
                    !paymentProcessed
                  }
                  onClick={verify}
                  type="button"
                >
                  {canVerify
                    ? onPreparePayment
                      ? "Verify details"
                      : "Mark as payment processed"
                    : "Upload transaction proof"}{" "}
                  <b aria-hidden="true">→</b>
                </button>
              </>
            )}
            {canComplete && (
              <>
                <span>
                  The payment and its transaction proof are stored. Release the
                  funds to Staff to create the Money Out transaction and start
                  requester reconciliation.
                </span>
                <div className={styles.managerPaymentSummary}>
                  <span>Reference</span>
                  <strong>{record.paymentReference}</strong>
                  <span>Payment date</span>
                  <strong>{date(record.paymentDate)}</strong>
                </div>
                <button
                  className={styles.managerApproveButton}
                  disabled={saving}
                  onClick={markPaid}
                  type="button"
                >
                  Release funds <b aria-hidden="true">→</b>
                </button>
              </>
            )}
            {canReconcile && (
              <>
                <span>
                  Check every purchase receipt. If money was returned, also
                  verify the return transaction proof and reference.
                </span>
                {Number(record.reconciliation?.returnedBalance || 0) > 0 ? (
                  <label className={styles.financePaymentConfirmation}>
                    <input
                      checked={balanceReceived}
                      onChange={(event) =>
                        setBalanceReceived(event.target.checked)
                      }
                      type="checkbox"
                    />
                    <span>
                      I confirm that Finance received the returned balance of{" "}
                      {money(record.reconciliation?.returnedBalance || 0)}.
                    </span>
                  </label>
                ) : (
                  <div className={styles.noBalanceConfirmation}>
                    No balance to receive. Review the requester&apos;s
                    declaration and purchase receipts before completing
                    reconciliation.
                  </div>
                )}
                <button
                  className={styles.managerApproveButton}
                  disabled={
                    saving ||
                    (Number(record.reconciliation?.returnedBalance || 0) > 0 &&
                      !balanceReceived)
                  }
                  onClick={() => reconcile("verify")}
                  type="button"
                >
                  Verify and complete <b aria-hidden="true">→</b>
                </button>
                <div className={styles.managerActionDivider}>
                  <span>or reject this request</span>
                </div>
                <label>
                  <span>Reason for rejection</span>
                  <textarea
                    rows={4}
                    value={remarks}
                    onChange={(event) => setRemarks(event.target.value)}
                    placeholder="Explain why this request is rejected"
                  />
                </label>
                <button
                  className={styles.managerReturnButton}
                  disabled={saving || remarks.trim().length < 5}
                  onClick={() => reconcile("return")}
                  type="button"
                >
                  Return reconciliation
                </button>
              </>
            )}
            {record.status === "RECONCILED" && (
              <>
                <span>This payment and reconciliation are complete.</span>
                <small>
                  Verified {date(record.reconciliation?.financeVerifiedAt)}
                </small>
              </>
            )}
            {["REJECTED", "RETURNED_TO_STAFF"].includes(record.status) && (
              <>
                <span>This request is rejected and closed.</span>
                <div className={styles.managerReturnedReason}>
                  <strong>Return reason</strong>
                  <p>{record.returnRemarks}</p>
                </div>
              </>
            )}
            {!canPeerReview && canVerify && (
              <>
                <div className={styles.managerActionDivider}>
                  <span>or reject this request</span>
                </div>
                <label>
                  <span>Reason for rejection</span>
                  <textarea
                    rows={4}
                    value={remarks}
                    onChange={(event) => setRemarks(event.target.value)}
                    placeholder="Explain why this request is rejected"
                  />
                </label>
                <button
                  className={styles.managerReturnButton}
                  disabled={saving || remarks.trim().length < 5}
                  onClick={returnRequest}
                  type="button"
                >
                  Reject request
                </button>
              </>
            )}
          </aside>
          {embedded ? (
            <FinanceCurrentNextProcess
              reconciliation={
                Boolean(record.reconciliation) ||
                [
                  "PENDING_RECONCILIATION",
                  "PENDING_FINANCE_RECONCILIATION",
                  "RECONCILED",
                ].includes(record.status)
              }
              status={record.status}
              title={
                canReconcile
                  ? "Verify requester reconciliation"
                  : canComplete
                    ? "Release Petty Cash"
                    : "Verify payment information"
              }
              copy={
                canReconcile
                  ? "Review purchase receipts and returned-balance evidence, then complete or return the reconciliation."
                  : "Complete the current Finance action. Initial rejection closes the request; reconciliation corrections remain separate."
              }
            />
          ) : (
            <WorkflowProgress record={record} />
          )}
        </div>
      </div>
    </main>
  );
}

function WorkflowProgress({ record }: { record: PettyCashRecord }) {
  const requesterRole = record.requesterRole ?? "staff";
  const independentTime =
    record.requesterReviewedAt ??
    (record.financeReviewerRole === "manager"
      ? record.managerApprovedAt
      : record.financeReviewerRole === "director"
        ? record.directorApprovedAt
        : undefined);
  const submitted = {
    title: "Request Submitted",
    copy: `Submitted by ${record.requesterName}`,
    state: "complete",
  };
  const manager = {
    title: requesterRole === "staff" ? "Manager Approval" : "Manager Preview",
    copy: record.managerApprovedAt
      ? `${requesterRole === "staff" ? "Approved" : "Previewed"} ${date(record.managerApprovedAt)}`
      : requesterRole === "staff"
        ? "Mandatory Manager approval"
        : "Informational preview available",
    state: record.managerApprovedAt
      ? "complete"
      : record.status === "PENDING_MANAGER_APPROVAL"
        ? "active"
        : "pending",
  };
  const director = {
    title: requesterRole === "staff" ? "Director Approval" : "Director Preview",
    copy: record.directorApprovedAt
      ? `${requesterRole === "staff" ? "Approved" : "Previewed"} ${date(record.directorApprovedAt)}`
      : requesterRole === "staff"
        ? "Mandatory Director approval after Manager"
        : "Informational preview available",
    state: record.directorApprovedAt
      ? "complete"
      : record.status === "PENDING_DIRECTOR_APPROVAL"
        ? "active"
        : "pending",
  };
  const independent = {
    title: "Independent Preview",
    copy: independentTime
      ? `Previewed ${date(independentTime)}`
      : "Informational preview available",
    state: independentTime ? "complete" : "pending",
  };
  const finance = {
    title: "Finance Processing",
    copy:
      record.status === "TRANSACTION_PROOF_UPLOADED"
        ? "Payment information verified"
        : "Finance verification and payment",
    state:
      record.financeVerifiedAt || record.status === "PAID"
        ? "complete"
        : record.status === "RETURNED_TO_STAFF"
          ? "returned"
          : "active",
  };
  const completed = {
    title: "Completed",
    copy: "Payment completed and ledger updated",
    state:
      record.status === "PAID"
        ? "complete"
        : record.status === "TRANSACTION_PROOF_UPLOADED"
          ? "active"
          : "pending",
  };
  const steps =
    requesterRole === "staff"
      ? [submitted, manager, director, finance, completed]
      : requesterRole === "manager"
        ? [submitted, director, finance, completed]
        : requesterRole === "director"
          ? [submitted, finance, completed]
          : [submitted, independent, finance, completed];
  const activeStep =
    record.status === "PAID"
      ? steps.length
      : Math.max(
          1,
          steps.findIndex(
            (step) => step.state === "active" || step.state === "returned",
          ) + 1,
        );
  return (
    <aside className={styles.progressPanel}>
      <header>
        <p>Payment progress</p>
        <span>
          Step {activeStep} of {steps.length}
        </span>
      </header>
      <ol>
        {steps.map((step) => (
          <li
            className={styles.progressStep}
            data-state={step.state}
            key={step.title}
          >
            <i aria-hidden="true">{step.state === "complete" ? "✓" : ""}</i>
            <div>
              <strong>{step.title}</strong>
              <small>
                {step.state === "active" || step.state === "returned"
                  ? `Current stage: ${step.copy}`
                  : step.copy}
              </small>
            </div>
          </li>
        ))}
      </ol>
    </aside>
  );
}

function StatePage({ title, copy }: { title: string; copy: string }) {
  return (
    <main className={styles.statePage}>
      <h1>{title}</h1>
      <p>{copy}</p>
      <Link href="/beta/finance/payment-requests/petty-cash">
        Back to Petty Cash payments
      </Link>
    </main>
  );
}
