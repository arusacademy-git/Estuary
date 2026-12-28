"use client";
import { publishFinanceSaved, publishFinanceFeedback } from "@/features/payment-request/components/shared/approval-result-banner";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  completeTravelAllowanceByFinance,
  fetchTravelAllowance,
  returnTravelAllowanceByFinance,
} from "@/data/payment-requests/travel-allowance/api";
import {
  notifyTravelAllowanceCompleted,
  notifyTravelAllowanceReturned,
} from "@/features/payment-request/notifications/travel-allowance-notifications";
import type {
  PaymentRequestDocument,
  TravelAllowanceRecord,
} from "@/domain/payment-requests/travel-allowance/types";
import { readBetaSession, type BetaAccount } from "@/lib/auth/beta-accounts";

import styles from "../travel-allowance-workflow.module.css";
import { TravelAllowanceReviewDetails } from "../shared/travel-allowance-review-details";
import { FinanceCurrentNextProcess } from "../../finance-pending-processing/finance-current-next-process";

const baseHref = "/beta/finance/payment-requests/travel-allowances";
function displayDate(value: string) {
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-MY");
}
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
export function TravelAllowanceFinanceReview({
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

  initialRecord?: TravelAllowanceRecord;
}) {
  const [account, setAccount] = useState<BetaAccount | null>(null);
  const [record, setRecord] = useState<TravelAllowanceRecord | null>(
    initialRecord ?? null,
  );
  const [checked, setChecked] = useState(Boolean(initialRecord));
  const [paymentDate, setPaymentDate] = useState(
    initialRecord?.financePaymentDate ?? "",
  );
  const [paymentReference, setPaymentReference] = useState(
    initialRecord?.financePaymentReference?.trim() ||
      initialRecord?.requestNumber ||
      "",
  );
  const [paymentProcessed, setPaymentProcessed] = useState(false);
  const [transactionProof, setTransactionProof] = useState<File | null>(null);
  const [financeRemarks, setFinanceRemarks] = useState(
    initialRecord?.financeRemarks ?? "",
  );
  const [returnReason, setReturnReason] = useState("");
  const [error, setErrorState] = useState("");
  function setError(value: string) {
    setErrorState(value);
    publishFinanceFeedback(null);
  }
  const [success, setSuccess] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const session = readBetaSession();
    setAccount(session);
    if (!session || session.role !== "finance") {
      setChecked(true);
      return;
    }
    if (initialRecord) {
      setRecord(initialRecord);
      setPaymentDate(initialRecord.financePaymentDate ?? "");
      setPaymentReference(
        initialRecord.financePaymentReference?.trim() ||
          initialRecord.requestNumber,
      );
      setPaymentProcessed(false);
      setFinanceRemarks(initialRecord.financeRemarks ?? "");
      setChecked(true);
      return;
    }
    fetchTravelAllowance(requestId)
      .then((item) => {
        setRecord(item);
        setPaymentDate(item.financePaymentDate ?? "");
        setPaymentReference(
          item.financePaymentReference?.trim() || item.requestNumber,
        );
        setPaymentProcessed(false);
        setFinanceRemarks(item.financeRemarks ?? "");
      })
      .catch((caught: unknown) =>
        setError(
          caught instanceof Error
            ? caught.message
            : "Request could not be loaded.",
        ),
      )
      .finally(() => setChecked(true));
  }, [initialRecord, requestId]);

  async function complete() {
    if (!record || !account) return;
    if (record.requesterId === account.id)
      return setError("Another Finance user must process this request.");
    const isProofStage = record.status === "APPROVED_IN_BANK";
    const isCompletionStage = record.status === "TRANSACTION_PROOF_UPLOADED";
    if (
      !paymentDate ||
      !paymentReference.trim() ||
      (!isProofStage && !isCompletionStage && !paymentProcessed)
    ) {
      setError(
        "Check the payment details and confirm that the payment has been processed.",
      );
      return;
    }
    if (isProofStage && !transactionProof) {
      setError("Upload the payment transaction proof before continuing.");
      return;
    }
    setError("");
    setSuccess("");
    setIsSaving(true);
    try {
      if (onPreparePayment && !isProofStage && !isCompletionStage) {
        await onPreparePayment({
          paymentDate: paymentDate,
          paymentReference: paymentReference.trim(),
          notes: financeRemarks,
        });
        setSuccess(
          "Details verified. Continue to bank payment steps below; payment is still pending.",
        );
        return;
      }
      if (transactionProof && transactionProof.size > 2.5 * 1024 * 1024) {
        throw new Error("The transaction proof must not exceed 2.5 MB.");
      }
      const proof = transactionProof
        ? await readProof(transactionProof)
        : undefined;
      const updated = await completeTravelAllowanceByFinance(
        record.id,
        account.id,
        paymentDate,
        paymentReference,
        proof,
        financeRemarks,
      );
      if (updated.status === "COMPLETED")
        notifyTravelAllowanceCompleted(updated, account);
      setRecord(updated);
      publishFinanceSaved(updated);
      window.dispatchEvent(new Event("estuary:finance-queue-changed"));
      window.dispatchEvent(new Event("estuary:action-counts-changed"));
      setSuccess(
        updated.status === "COMPLETED"
          ? "The Travel Allowance is completed and available in Payment Records."
          : updated.status === "TRANSACTION_PROOF_UPLOADED"
            ? "The proof was uploaded and the request is completed."
            : "The payment was recorded and is waiting for Director bank approval before proof can be uploaded.",
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Finance verification failed.",
      );
    } finally {
      setIsSaving(false);
    }
  }
  async function returnToRequester() {
    if (!record || !account) return;
    setError("");
    setSuccess("");
    setIsSaving(true);
    try {
      const updated = await returnTravelAllowanceByFinance(
        record.id,
        account.id,
        returnReason,
      );
      notifyTravelAllowanceReturned(updated, account, "Finance");
      setRecord(updated);
      publishFinanceSaved(updated);
      window.dispatchEvent(new Event("estuary:finance-queue-changed"));
      window.dispatchEvent(new Event("estuary:action-counts-changed"));
      setSuccess(
        "The Travel Allowance was rejected and closed. Start a new request if payment is still needed.",
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The request could not be returned.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  if (!checked)
    return (
      <State
        title="Loading Travel Allowance"
        copy="Reading the request from the database…"
      />
    );
  if (!account || account.role !== "finance")
    return (
      <State
        title="Finance access required"
        copy="Sign in using a Finance account."
      />
    );
  if (!record)
    return (
      <State
        title="Travel Allowance not found"
        copy={error || "The request could not be found."}
      />
    );
  if (
    ![
      "PENDING_FINANCE_VERIFICATION",
      "PAYMENT_PROCESSED",
      "APPROVED_IN_BANK",
      "TRANSACTION_PROOF_UPLOADED",
      "COMPLETED",
    ].includes(record.status) &&
    !record.financeReturnedAt
  )
    return (
      <State
        title="Awaiting approval"
        copy="This request will be available after Director approval."
      />
    );

  const canAct =
    record.requesterId !== account.id &&
    [
      "PENDING_FINANCE_VERIFICATION",
      "APPROVED_IN_BANK",
      "TRANSACTION_PROOF_UPLOADED",
    ].includes(record.status);
  const isProofStage = record.status === "APPROVED_IN_BANK";
  const isCompletionStage = record.status === "TRANSACTION_PROOF_UPLOADED";
  return (
    <main className={styles.page}>
      {!embedded && (
        <div className={styles.back}>
          <Link href={baseHref}>← Back to Travel Allowances</Link>
        </div>
      )}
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
        <TravelAllowanceReviewDetails record={record} />
        <aside className={styles.rail}>
          <section className={styles.actionCard}>
            <p>Finance action</p>
            {record.paymentDueAt && (
              <p>
                Payment made due:{" "}
                {new Date(record.paymentDueAt).toLocaleString("en-MY", {
                  timeZone: "Asia/Kuala_Lumpur",
                })}{" "}
                · one calendar day before the earliest travel date. Weekends and
                public holidays are included
                {record.paymentMadeAt ? " · bank approval recorded" : ""}.
              </p>
            )}
            {record.paymentCalendarWarning && (
              <p role="alert">{record.paymentCalendarWarning}</p>
            )}
            <h2>
              {isProofStage
                ? "Upload transaction proof"
                : isCompletionStage
                  ? "Complete payment record"
                  : canAct
                    ? onPreparePayment
                      ? "Verify payment details"
                      : "Mark payment as processed"
                    : record.status === "PAYMENT_PROCESSED"
                      ? "Waiting for Director bank approval"
                      : "Payment completed"}
            </h2>
            {canAct ? (
              <>
                <span>
                  {isCompletionStage
                    ? "The transaction proof is uploaded. Confirm completion to archive this request in Payment Records."
                    : isProofStage
                      ? "The payment is recorded. Upload its transaction proof now or close and return later."
                      : onPreparePayment
                        ? "Check the Travel Allowance and payment details. Verify details opens the next selected request automatically, including other payment types. After the last request, choose one-by-one or bulk bank processing."
                        : "Check the payment details, then confirm that it has been processed."}
                </span>
                <div className={styles.financeFields}>
                  <label>
                    <span>Payment date *</span>
                    <input
                      readOnly={isProofStage}
                      type="date"
                      value={paymentDate}
                      onChange={(event) => setPaymentDate(event.target.value)}
                    />
                  </label>
                  <label>
                    <span>Payment reference *</span>
                    <input readOnly value={paymentReference} />
                  </label>
                  {!isProofStage && !isCompletionStage && (
                    <label>
                      <span>Finance remarks</span>
                      <textarea
                        rows={3}
                        value={financeRemarks}
                        onChange={(event) =>
                          setFinanceRemarks(event.target.value)
                        }
                      />
                    </label>
                  )}
                </div>
                {isProofStage ? (
                  <div className={styles.uploadProofBox}>
                    <label htmlFor={`travel-proof-${record.id}`}>
                      Choose File
                    </label>
                    <span>{transactionProof?.name ?? "No file chosen"}</span>
                    <input
                      accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                      id={`travel-proof-${record.id}`}
                      onChange={(event) =>
                        setTransactionProof(
                          event.currentTarget.files?.[0] ?? null,
                        )
                      }
                      type="file"
                    />
                    <small>PDF, JPG or PNG · maximum 2.5 MB</small>
                  </div>
                ) : !isCompletionStage ? (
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
                ) : null}
                <button
                  className={styles.primary}
                  disabled={
                    isSaving ||
                    !paymentDate ||
                    !paymentReference.trim() ||
                    (!isProofStage &&
                      !isCompletionStage &&
                      !paymentProcessed) ||
                    (isProofStage && !transactionProof)
                  }
                  type="button"
                  onClick={complete}
                >
                  {isCompletionStage
                    ? "Complete and move to Payment Records →"
                    : isProofStage
                      ? "Upload proof and complete →"
                      : onPreparePayment
                        ? "Verify details →"
                        : "Mark as payment processed →"}
                </button>
                {!isProofStage && !isCompletionStage && (
                  <>
                    <div className={styles.divider}>or reject this request</div>
                    <label>
                      <span>Reason for rejection</span>
                      <textarea
                        rows={4}
                        value={returnReason}
                        onChange={(event) =>
                          setReturnReason(event.target.value)
                        }
                      />
                    </label>
                    <button
                      className={styles.returnButton}
                      disabled={isSaving || returnReason.trim().length < 5}
                      type="button"
                      onClick={returnToRequester}
                    >
                      Reject request
                    </button>
                  </>
                )}
              </>
            ) : (
              <dl className={styles.infoGrid}>
                <Value
                  label="Payment date"
                  value={displayDate(record.financePaymentDate ?? "")}
                />
                <Value
                  label="Payment reference"
                  value={record.financePaymentReference ?? "—"}
                />
              </dl>
            )}
          </section>
          {embedded ? (
            <FinanceCurrentNextProcess
              status={record.status}
              title="Finance payment"
              copy="Review the allowance entries, record payment information and complete or return the request."
            />
          ) : (
            <Progress record={record} />
          )}
        </aside>
      </div>
    </main>
  );
}

function Progress({ record }: { record: TravelAllowanceRecord }) {
  const steps = [
    "Request submitted",
    "Manager recorded (for info)",
    "Director approval",
    "Finance processing",
    "Director bank approval",
    "Finance proof upload / close",
    "Completed",
  ];
  const active =
    record.status === "COMPLETED"
      ? 7
      : ["APPROVED_IN_BANK", "TRANSACTION_PROOF_UPLOADED"].includes(
            record.status,
          )
        ? 6
        : record.status === "PAYMENT_PROCESSED"
          ? 5
          : record.status === "PENDING_FINANCE_VERIFICATION"
            ? 4
            : 3;
  return (
    <section className={styles.progress}>
      <header>
        <p>Payment progress</p>
        <span>
          Step {active} of {steps.length}
        </span>
      </header>
      <ol>
        {steps.map((title, index) => {
          const number = index + 1;
          const state =
            number < active ||
            (record.status === "COMPLETED" && number === steps.length)
              ? "complete"
              : number === active
                ? "active"
                : "pending";
          return (
            <li data-state={state} key={title}>
              <i>{state === "complete" ? "✓" : number}</i>
              <div>
                <strong>{title}</strong>
                <small>
                  {state === "active"
                    ? "Current stage"
                    : state === "complete"
                      ? "Completed"
                      : "Waiting"}
                </small>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
function Value({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
function State({ title, copy }: { title: string; copy: string }) {
  return (
    <main className={styles.state}>
      <h1>{title}</h1>
      <p>{copy}</p>
      <Link href={baseHref}>Back to Travel Allowances</Link>
    </main>
  );
}
