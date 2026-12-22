"use client";
import {
  invoiceCanReview,
  invoiceWorkflow,
} from "@/domain/payment-requests/invoice-payment/workflow";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  fetchInvoicePayment,
  returnInvoicePaymentByDirector,
  reviewInvoicePaymentByDirector,
} from "@/data/payment-requests/invoice-payment/api";
import { InvoicePaymentTracker } from "../invoice-payment-tracker";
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

import styles from "./invoice-payment-director.module.css";
import {
  notifyFinanceInvoicePaymentApprovedByDirector,
  notifyStaffInvoicePaymentReturned,
} from "@/features/payment-request/notifications/invoice-payment-notifications";

function money(value: number) {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(value);
}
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

import { invoiceBankStatus } from "../shared/invoice-payment-review-modal";

export function InvoicePaymentDirectorReview({
  requestId,
}: {
  requestId: string;
}) {
  const [account] = useState<BetaAccount | null>(() => readBetaSession());
  const [record, setRecord] = useState<InvoicePaymentRequestRecord | null>(
    null,
  );
  const bankStatus = record ? invoiceBankStatus(record.status) : null;
  const [checked, setChecked] = useState(false);
  const [returnRemarks, setReturnRemarks] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let active = true,
      busy = false,
      lastStatus = "";
    async function refresh() {
      if (busy) return;
      busy = true;
      try {
        const value = await fetchInvoicePayment(requestId);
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
            error instanceof Error
              ? error.message
              : "Could not refresh Invoice Payment.",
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
  }, [requestId]);
  async function approve() {
    if (!record || !account) return;
    setError("");
    setIsSaving(true);
    try {
      const updated = await reviewInvoicePaymentByDirector(
        record.id,
        account.id,
      );
      notifyFinanceInvoicePaymentApprovedByDirector(updated, account);
      setRecord(updated);
      setSuccess("The Invoice Payment was approved and forwarded to Finance.");
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "The request could not be approved.",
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
      const updated = await returnInvoicePaymentByDirector(
        record.id,
        account.id,
        returnRemarks,
      );
      notifyStaffInvoicePaymentReturned(updated, account, "Director");
      setRecord(updated);
      setSuccess(
        "The Invoice Payment was rejected and closed. The requester must submit a new form.",
      );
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
  if (!account || account.role !== "director")
    return (
      <StatePage
        title="Director access required"
        copy="This page is available only to a Director."
      />
    );
  if (!record)
    return (
      <StatePage
        title="Invoice Payment not found"
        copy="The local request could not be found in this browser."
      />
    );
  if (record.directorApproverId !== account.id)
    return (
      <StatePage
        title="Request assigned to another Director"
        copy="You cannot review this Invoice Payment."
      />
    );

  const canAct =
    account?.id !== record.staffId &&
    invoiceCanReview(record.status, "director", invoiceWorkflow(record));
  const managerName =
    getBetaAccount(record.managerApproverId)?.name ?? record.managerApproverId;
  const portion =
    record.paymentPortion === "UPFRONT_50"
      ? "50% upfront payment"
      : record.paymentPortion === "BALANCE_50"
        ? "50% balance payment"
        : record.paymentPortion === "FULL"
          ? "Full payment"
          : (record.paymentPortionOther ?? "Other");

  return (
    <main className={styles.page}>
      <div className={styles.backRow}>
        <Link href="/beta/director/pending-approvals?type=INV">
          ← Back to Pending Approvals
        </Link>
      </div>
      {error && (
        <div className={styles.errorNotice} role="alert">
          {error}
        </div>
      )}
      {success && (
        <div className={styles.successNotice} role="status">
          {success}
        </div>
      )}
      <div className={styles.detailLayout}>
        <div className={styles.detailMain}>
          <header className={styles.detailHero}>
            <div>
              <div className={styles.detailEyebrow}>
                <span>Director review</span>
                <span
                  className={styles.detailStatusBadge}
                  data-status={record.status}
                >
                  {standardPaymentStatusLabel(record.status)}
                </span>
              </div>
              <h1>{record.requestNumber}</h1>
              <p>{record.title}</p>
            </div>
            <div className={styles.detailTotal}>
              <small>Total requested</small>
              <strong>{money(record.totalAmount)}</strong>
            </div>
          </header>
          <DetailSection title="Request Overview">
            <dl className={styles.detailGrid}>
              <Value label="Request date" value={date(record.requestDate)} />
              <Value label="Staff" value={record.staffName} />
              <Value label="Project" value={record.projectName} />
              <Value label="Manager (notified)" value={managerName} />
            </dl>
          </DetailSection>
          <DetailSection title="Invoice Details">
            <dl className={styles.detailGrid}>
              <Value label="Vendor" value={record.vendorName} />
              <Value
                label="Transfer type"
                value={
                  record.transferType === "GIRO"
                    ? "GIRO transfer"
                    : "Instant transfer"
                }
              />
              <Value label="Payment portion" value={portion} />
              <div>
                <dt>E-invoice link</dt>
                <dd>
                  <a
                    href={record.eInvoiceLink}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open e-invoice ↗
                  </a>
                </dd>
              </div>
            </dl>
            <div className={styles.longValue}>
              <span>Purpose</span>
              <p>{record.purpose}</p>
            </div>
            {record.remarks && (
              <div className={styles.longValue}>
                <span>Additional remarks</span>
                <p>{record.remarks}</p>
              </div>
            )}
          </DetailSection>
          <DetailSection title="Payment Amount">
            <dl className={styles.detailGrid}>
              <Value label="Currency" value="MYR" />
              <Value label="Invoice total" value={money(record.invoiceTotal)} />
              <Value label="Tax / SST" value={money(record.taxAmount)} />
              <Value
                label="Amount requested"
                value={money(record.requestedAmount)}
              />
            </dl>
          </DetailSection>
          <DetailSection title="Supporting Documents">
            <div className={styles.documents}>
              {record.supportingDocuments.map((document) => (
                <div key={document.id}>
                  <span aria-hidden="true" className={styles.documentIcon}>
                    ▧
                  </span>
                  <div>
                    <strong>{document.fileName}</strong>
                    <span>
                      {Math.max(1, Math.round(document.size / 1024))} KB
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadDocument(document)}
                  >
                    Download
                  </button>
                </div>
              ))}
            </div>
          </DetailSection>
        </div>
        <div className={styles.rightRail}>
          {bankStatus && (
            <aside className={styles.actionPanel}>
              <p>Bank payment status</p>
              <h2>{bankStatus.title}</h2>
              <span>{bankStatus.copy}</span>
              <span>
                Updates automatically when Estuary receives the decision.
              </span>
            </aside>
          )}
          {!bankStatus && (
            <aside className={styles.actionPanel}>
              <p>Director action</p>
              <h2>{canAct ? "Approve and forward" : "Review recorded"}</h2>
              {canAct ? (
                <>
                  <span>
                    Confirm the request is appropriate and forward it to
                    Finance. No signature is required.
                  </span>
                  <button
                    className={styles.primaryAction}
                    disabled={isSaving}
                    type="button"
                    onClick={approve}
                  >
                    Approve and forward to Finance <b aria-hidden="true">→</b>
                  </button>
                  <div className={styles.actionDivider}>
                    <span>or reject with a reason</span>
                  </div>
                  <label>
                    <span>Rejection reason</span>
                    <textarea
                      rows={4}
                      placeholder="Explain why this request is rejected. Rejection is final."
                      value={returnRemarks}
                      onChange={(event) => setReturnRemarks(event.target.value)}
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
              ) : (
                <>
                  <span>
                    This request is now:{" "}
                    <strong>{standardPaymentStatusLabel(record.status)}</strong>
                    .
                  </span>
                  {record.directorReviewedAt && (
                    <small>Reviewed {date(record.directorReviewedAt)}</small>
                  )}
                  {record.directorReturnRemarks && (
                    <div className={styles.returnedReason}>
                      <strong>Reason of rejection</strong>
                      <p>{record.directorReturnRemarks}</p>
                    </div>
                  )}
                </>
              )}
            </aside>
          )}
          <Progress record={record} managerName={managerName} />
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
}) {
  return <InvoicePaymentTracker record={record} />;
}
function DetailSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className={styles.detailSection}>
      <h2>{title}</h2>
      {children}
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
function StatePage({ title, copy }: { title: string; copy: string }) {
  return (
    <main className={styles.statePage}>
      <h1>{title}</h1>
      <p>{copy}</p>
      <Link href="/beta/director/pending-approvals?type=INV">
        Back to Pending Approvals
      </Link>
    </main>
  );
}
