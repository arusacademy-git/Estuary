"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";

import { fetchInvoicePayment } from "@/data/payment-requests/invoice-payment/api";
import type {
  InvoicePaymentRequestRecord,
  PaymentRequestDocument,
  PaymentRequestStatus,
} from "@/domain/payment-requests/invoice-payment/types";
import { standardPaymentStatusLabel } from "@/domain/payment-requests/standard-payment-status";
import {
  getBetaAccount,
  readBetaSession,
  type BetaAccount,
} from "@/lib/auth/beta-accounts";
import { PaymentRecordActionCard } from "../shared/payment-record-action-card";
import { PaymentProgressTimeline } from "../shared/payment-progress-timeline";
import {
  elapsedMinutesBetween,
  formatElapsedDuration,
} from "../shared/payment-progress-duration";
import type {
  PaymentProgressStage,
  PaymentProgressSummary,
} from "../shared/payment-progress-types";

import styles from "./invoice-payment-records.module.css";
import detailStateStyles from "../shared/my-request-action.module.css";

function money(value: number) {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(value);
}
function date(value?: string) {
  if (!value) return "Not recorded";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : new Intl.DateTimeFormat("en-MY", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kuala_Lumpur",
      }).format(parsed);
}
function download(document: PaymentRequestDocument) {
  const link = window.document.createElement("a");
  link.href = document.dataUrl;
  link.download = document.fileName;
  link.click();
}
function canView(record: InvoicePaymentRequestRecord, account: BetaAccount) {
  return account.role === "staff"
    ? record.staffId === account.id
    : account.role === "manager"
      ? record.managerApproverId === account.id
      : account.role === "director"
        ? record.directorApproverId === account.id
        : true;
}

export function InvoicePaymentRecordDetail({
  requestId,
  embedded = false,
  onClose,
}: {
  requestId: string;
  embedded?: boolean;
  onClose?: () => void;
}) {
  const [account] = useState<BetaAccount | null>(() => readBetaSession());
  const [record, setRecord] = useState<InvoicePaymentRequestRecord | null>(
    null,
  );
  const [loadError, setLoadError] = useState("");
  const [checked, setChecked] = useState(() => !account);
  useEffect(() => {
    if (!account) return;
    let cancelled = false;
    fetchInvoicePayment(requestId)
      .then((value) => {
        if (!cancelled) setRecord(value);
      })
      .catch((error) => {
        if (!cancelled)
          setLoadError(
            error instanceof Error
              ? error.message
              : "Invoice record could not be loaded.",
          );
      })
      .finally(() => {
        if (!cancelled) setChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, [account, requestId]);
  if (!checked)
    return (
      <State
        onClose={onClose}
        title="Loading Invoice Payment"
        copy="Reading the payment record…"
      />
    );
  if (!account)
    return (
      <State
        onClose={onClose}
        title="Sign in required"
        copy="Sign in to view this record."
      />
    );
  if (!record)
    return (
      <State
        title="Invoice Payment not found"
        copy={loadError || "The record could not be found."}
      />
    );
  if (!canView(record, account))
    return (
      <State
        title="Record access required"
        copy="This Invoice Payment is not available to your account."
      />
    );

  const manager =
    getBetaAccount(record.managerApproverId)?.name ?? record.managerApproverId;
  const director =
    getBetaAccount(record.directorApproverId)?.name ??
    record.directorApproverId;
  const returnRemarks =
    record.status === "RETURNED_TO_STAFF"
      ? (record.financeReturnRemarks ??
        record.directorReturnRemarks ??
        record.managerReturnRemarks)
      : undefined;
  const returnRole = record.financeReturnRemarks
    ? "Finance"
    : record.directorReturnRemarks
      ? "Director"
      : "Manager";
  const returnActorId =
    record.financeReturnedById ??
    record.directorReturnedById ??
    record.managerReturnedById;
  const returnActor = returnActorId
    ? (getBetaAccount(returnActorId)?.name ?? returnActorId)
    : returnRole;
  const returnedAt =
    record.financeReturnedAt ??
    record.directorReturnedAt ??
    record.managerReturnedAt;
  const canCorrect =
    record.status === "RETURNED_TO_STAFF" &&
    account.role === "staff" &&
    record.staffId === account.id;
  if (record.status === "COMPLETED")
    return (
      <CompletedInvoiceRecordDetails
        record={record}
        manager={manager}
        director={director}
        embedded={embedded}
        onClose={onClose}
      />
    );
  return (
    <main
      className={`${styles.completedPage} ${styles.activeShell} ${embedded ? styles.completedEmbedded : ""}`}
    >
      <header className={styles.completedHeader}>
        <span className={styles.completedType}>INV</span>
        <div>
          <div className={styles.completedTitle}>
            <h1>{record.requestNumber}</h1>
            <Status status={record.status} />
          </div>
          <p>
            Invoice Payment · {record.vendorName} · {money(record.totalAmount)}{" "}
            · Request details and progress
          </p>
        </div>
        {onClose && (
          <button
            className={styles.completedClose}
            type="button"
            aria-label="Close Invoice Payment details"
            onClick={onClose}
          >
            ×
          </button>
        )}
      </header>
      <div className={styles.completedBody}>
        <div className={styles.activeLayout}>
          <div className={`${styles.detailMain} ${styles.activeContent}`}>
            <Section title="Request Overview">
              <dl className={styles.detailGrid}>
                <Value label="Request date" value={date(record.requestDate)} />
                <Value label="Staff" value={record.staffName} />
                <Value label="Project" value={record.projectName} />
                <Value label="Vendor" value={record.vendorName} />
              </dl>
            </Section>
            <Section title="Invoice & Payment">
              <dl className={styles.detailGrid}>
                <Value
                  label="Invoice total"
                  value={money(record.invoiceTotal)}
                />
                <Value label="Tax / SST" value={money(record.taxAmount)} />
                <Value
                  label="Amount requested"
                  value={money(record.requestedAmount)}
                />
                <Value
                  label="Transfer type"
                  value={
                    record.transferType === "GIRO"
                      ? "GIRO transfer"
                      : "Instant transfer"
                  }
                />
                <div>
                  <dt>E-invoice</dt>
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
            </Section>
            <Section title="Supporting Documents">
              <div className={styles.documents}>
                {record.supportingDocuments.map((document) => (
                  <div key={document.id}>
                    <span className={styles.documentIcon}>▧</span>
                    <div>
                      <strong>{document.fileName}</strong>
                      <span>
                        {Math.max(1, Math.round(document.size / 1024))} KB
                      </span>
                    </div>
                    <button type="button" onClick={() => download(document)}>
                      Download
                    </button>
                  </div>
                ))}
              </div>
            </Section>
          </div>
          <aside className={styles.detailRail}>
            <PaymentRecordActionCard
              account={account}
              directorApproverId={record.directorApproverId}
              managerApproverId={record.managerApproverId}
              paymentType="INV"
              reference={record.requestNumber}
              requestId={record.id}
              status={record.status}
            />
            {returnRemarks && (
              <div className={styles.returnNotice}>
                <div className={styles.returnNoticeHeader}>
                  <strong>
                    <i />
                    Action required
                  </strong>
                  <span>
                    Returned by <b>{returnActor}</b>
                    {returnedAt ? ` · ${date(returnedAt)}` : ""}
                  </span>
                </div>
                <small>Changes requested by {returnRole}</small>
                <blockquote>{returnRemarks}</blockquote>
                <p>
                  Please review and update the e-invoice link, amounts, or
                  justification notes before resubmitting.
                </p>
                {canCorrect && (
                  <Link
                    className={styles.returnNoticeAction}
                    href={`/beta/payment-requests/invoice-payment/${record.id}/edit`}
                  >
                    Start Corrections <b aria-hidden="true">→</b>
                  </Link>
                )}
              </div>
            )}
            <Progress record={record} manager={manager} director={director} />
          </aside>
        </div>
      </div>
    </main>
  );
}

function invoicePreviewUrl(value: string) {
  try {
    const parsed = new URL(value);
    return ["https:", "http:"].includes(parsed.protocol)
      ? parsed.href
      : undefined;
  } catch {
    return undefined;
  }
}

export function CompletedInvoiceRecordDetails({
  record,
  manager,
  director,
  embedded = false,
  onClose,
}: {
  record: InvoicePaymentRequestRecord;
  manager: string;
  director: string;
  embedded?: boolean;
  onClose?: () => void;
}) {
  const [preview, setPreview] = useState<PaymentRequestDocument | null>(null);
  const proof = record.financeTransactionProof;
  const invoiceUrl = invoicePreviewUrl(record.eInvoiceLink);
  const financeName = record.financeVerifiedById
    ? (getBetaAccount(record.financeVerifiedById)?.name ??
      record.financeVerifiedById)
    : "Not recorded";
  return (
    <main
      className={`${styles.completedPage} ${embedded ? styles.completedEmbedded : ""}`}
    >
      {!embedded && (
        <Link
          className={styles.completedBack}
          href="/beta/payment-records/invoice-payments"
        >
          ← Back to Invoice Payment records
        </Link>
      )}
      <header className={styles.completedHeader}>
        <span className={styles.completedType}>INV</span>
        <div>
          <div className={styles.completedTitle}>
            <h1>{record.requestNumber}</h1>
            <Status status={record.status} />
          </div>
          <p>
            Invoice Payment · {record.vendorName} · Request details and progress
          </p>
        </div>
        {onClose && (
          <button
            className={styles.completedClose}
            type="button"
            aria-label="Close Invoice Payment details"
            onClick={onClose}
          >
            ×
          </button>
        )}
      </header>
      <div className={styles.completedBody}>
        <section className={styles.completedBanner}>
          <span className={styles.completedCheck}>
            <Image
              src="/assets/icons/completed-check-white.png"
              width={24}
              height={24}
              alt=""
            />
          </span>
          <div>
            <span>Current next action</span>
            <h2>Invoice payment completed</h2>
            <p>
              Finance paid the vendor and uploaded the transaction receipt. The
              workflow is complete and the record is locked.
            </p>
          </div>
          {proof && (
            <button type="button" onClick={() => download(proof)}>
              ↓ Download receipt
            </button>
          )}
        </section>
        <div className={styles.completedLayout}>
          <article className={styles.completedCard}>
            <Section title="Request overview">
              <span className={styles.completedReference}>
                Reference {record.requestNumber}
              </span>
              <dl className={styles.detailGrid}>
                <Value label="Request date" value={date(record.requestDate)} />
                <Value label="Submitted by" value={record.staffName} />
                <Value label="Project" value={record.projectName} />
                <Value label="Vendor" value={record.vendorName} />
                <Value label="Manager" value={manager} />
                <Value label="Director (notified)" value={director} />
              </dl>
            </Section>
            <Section title="Invoice and payment">
              <dl className={styles.detailGrid}>
                <Value
                  label="Invoice number"
                  value={record.title || "Not recorded"}
                />
                <Value
                  label="Request / invoice date"
                  value={date(record.requestDate)}
                />
                <Value
                  label="Transfer type"
                  value={
                    record.transferType === "GIRO"
                      ? "GIRO transfer"
                      : "Instant transfer"
                  }
                />
                <Value
                  label="Invoice total"
                  value={money(record.invoiceTotal)}
                />
                <Value label="Tax / SST" value={money(record.taxAmount)} />
                <Value
                  label="Amount requested"
                  value={money(record.requestedAmount)}
                />
              </dl>
              <div className={styles.completedPurpose}>
                <span>Purpose</span>
                <p>{record.purpose}</p>
              </div>
              <div className={styles.completedTotal}>
                <strong>Total paid to vendor</strong>
                <b>{money(record.totalAmount)}</b>
              </div>
            </Section>
            <Section title="Finance and document record">
              <span className={styles.completedPaidBadge}>
                ✓ Paid and closed
              </span>
              <dl className={styles.detailGrid}>
                <Value
                  label="Finance verified"
                  value={date(record.financeVerifiedAt)}
                />
                <Value
                  label="Paid on"
                  value={date(record.financePaymentDate)}
                />
                <Value
                  label="Bank reference"
                  value={record.financePaymentReference || "Not recorded"}
                />
                <Value label="Paid to" value={record.vendorName} />
                <Value label="Paid from" value="Not recorded" />
                <Value label="Finance verified by" value={financeName} />
              </dl>
              <div className={styles.completedDocuments}>
                <p className={styles.completedLabel}>
                  Transaction receipt · uploaded by Finance
                </p>
                {proof ? (
                  <div className={styles.completedDocument}>
                    <Image
                      src="/assets/icons/receipt-tile.png"
                      alt=""
                      width={36}
                      height={36}
                    />
                    <div>
                      <strong>{proof.fileName}</strong>
                      <small>
                        {record.transferType === "GIRO"
                          ? "GIRO"
                          : "Instant transfer"}
                        {record.financePaymentReference
                          ? " · Ref " + record.financePaymentReference
                          : ""}{" "}
                        · {Math.max(1, Math.round(proof.size / 1024))} KB
                        {record.paymentProofUploadedAt
                          ? " · uploaded " + date(record.paymentProofUploadedAt)
                          : ""}
                      </small>
                    </div>
                    <button type="button" onClick={() => setPreview(proof)}>
                      View
                    </button>
                    <button type="button" onClick={() => download(proof)}>
                      Download
                    </button>
                  </div>
                ) : (
                  <p className={styles.completedMissing}>
                    No transaction receipt is available for this record.
                  </p>
                )}
                {preview && (
                  <div
                    className={styles.completedPreview}
                    ref={(node) => {
                      if (node)
                        node.scrollIntoView({
                          block: "nearest",
                          behavior: "smooth",
                        });
                    }}
                  >
                    <header>
                      <strong>{preview.fileName}</strong>
                      <button type="button" onClick={() => setPreview(null)}>
                        Close preview
                      </button>
                    </header>
                    {preview.mimeType.startsWith("image/") ? (
                      <Image
                        src={preview.dataUrl}
                        alt={preview.fileName}
                        width={1000}
                        height={1200}
                        unoptimized
                      />
                    ) : preview.mimeType === "application/pdf" ? (
                      <iframe src={preview.dataUrl} title={preview.fileName} />
                    ) : (
                      <p>
                        Preview is unavailable for this file type. Use Download
                        to save the document.
                      </p>
                    )}
                  </div>
                )}
              </div>
              <div className={styles.completedDocuments}>
                <p className={styles.completedLabel}>
                  Documents from the requester
                </p>
                {invoiceUrl ? (
                  <div className={styles.completedInvoice}>
                    <div className={styles.completedDocument}>
                      <Image
                        src="/assets/icons/document-tile.png"
                        alt=""
                        width={36}
                        height={36}
                      />
                      <div>
                        <strong>E-invoice preview</strong>
                        <small>
                          Shown from the requester’s link ·{" "}
                          {new URL(invoiceUrl).hostname}
                        </small>
                      </div>
                      <a href={invoiceUrl} target="_blank" rel="noreferrer">
                        Open in new tab ↗
                      </a>
                    </div>
                    <div className={styles.completedInvoicePreview}>
                      {/\.(?:png|jpe?g|gif|webp)(?:[?#].*)?$/i.test(
                        invoiceUrl,
                      ) ? (
                        <Image
                          src={invoiceUrl}
                          alt="E-invoice"
                          width={1000}
                          height={1200}
                          unoptimized
                        />
                      ) : (
                        <iframe
                          title="E-invoice preview"
                          src={invoiceUrl}
                          referrerPolicy="no-referrer"
                        />
                      )}
                    </div>
                    <p className={styles.completedPreviewNote}>
                      If the provider blocks embedded previews, use Open in new
                      tab.
                    </p>
                  </div>
                ) : (
                  <p className={styles.completedMissing}>
                    No valid e-invoice link is available.
                  </p>
                )}
                {record.supportingDocuments.map((document) => (
                  <div className={styles.completedDocument} key={document.id}>
                    <Image
                      src={
                        document.mimeType.startsWith("image/")
                          ? "/assets/icons/image-tile.png"
                          : "/assets/icons/document-tile.png"
                      }
                      alt=""
                      width={36}
                      height={36}
                    />
                    <div>
                      <strong>{document.fileName}</strong>
                      <small>
                        Supporting document ·{" "}
                        {Math.max(1, Math.round(document.size / 1024))} KB
                      </small>
                    </div>
                    <button type="button" onClick={() => setPreview(document)}>
                      View
                    </button>
                    <button type="button" onClick={() => download(document)}>
                      Download
                    </button>
                  </div>
                ))}
              </div>
            </Section>
          </article>
          <aside className={styles.completedRail}>
            <Progress record={record} manager={manager} director={director} />
          </aside>
        </div>
      </div>
    </main>
  );
}

function Progress({
  record,
  manager,
  director,
}: {
  record: InvoicePaymentRequestRecord;
  manager: string;
  director: string;
}) {
  const processing = record as InvoicePaymentRequestRecord & {
    financeProcessedAt?: string;
    financeProcessedById?: string;
  };
  const managerReturned =
    record.status === "RETURNED_TO_STAFF" && Boolean(record.managerReturnedAt);
  const financeReturned =
    record.status === "RETURNED_TO_STAFF" && Boolean(record.financeReturnedAt);
  const managerComplete =
    record.status === "COMPLETED" || Boolean(record.managerReviewedAt);
  const financeComplete =
    record.status === "COMPLETED" ||
    (Boolean(record.financePaymentDate) &&
      record.status !== "PENDING_FINANCE_REVIEW");
  const proofComplete = ["TRANSACTION_PROOF_UPLOADED", "COMPLETED"].includes(
    record.status,
  );
  const completed = record.status === "COMPLETED";
  const stages: PaymentProgressStage[] = [
    {
      id: "submission",
      kind: "submission",
      title: "Request Submitted",
      description: "Invoice Payment submitted for review.",
      actorName: record.staffName,
      actorRole: "Staff",
      state: record.status === "DRAFT" ? "current" : "complete",
      receivedAt: record.submittedAt ?? record.createdAt,
      completedAt:
        record.status === "DRAFT"
          ? null
          : (record.submittedAt ?? record.createdAt),
    },
    {
      id: "manager-review",
      kind: "approval",
      title: "Manager Review",
      description: managerReturned
        ? "The Manager returned this request for correction."
        : managerComplete
          ? "The Manager reviewed and approved this request."
          : "Waiting for Manager review and approval.",
      actorName: manager,
      actorRole: "Manager",
      state: managerReturned
        ? "returned"
        : record.status === "PENDING_MANAGER_REVIEW"
          ? "current"
          : managerComplete
            ? "complete"
            : "pending",
      receivedAt: record.createdAt,
      completedAt: record.managerReturnedAt ?? record.managerReviewedAt,
    },
    {
      id: "director-review",
      kind: "approval",
      title: "Director informed (for info)",
      description:
        "The Director can refer to team activity. No request approval is required.",
      informational: true,
      actorName: director,
      actorRole: "Director",
      state: managerComplete ? "complete" : "pending",
      receivedAt: record.managerReviewedAt,
      completedAt: record.managerReviewedAt,
    },
    {
      id: "finance-verification",
      kind: "processing",
      title: "Finance Verification",
      description: financeReturned
        ? "Finance returned this request for correction."
        : financeComplete
          ? "Finance verified the payment details."
          : "Finance verifies the approved invoice and payment details.",
      actorName: processing.financeProcessedById
        ? (getBetaAccount(processing.financeProcessedById)?.name ??
          processing.financeProcessedById)
        : undefined,
      actorRole: "Finance",
      state: financeReturned
        ? "returned"
        : record.status === "PENDING_FINANCE_REVIEW"
          ? "current"
          : financeComplete
            ? "complete"
            : "pending",
      receivedAt: record.managerReviewedAt,
      completedAt: record.financeReturnedAt ?? processing.financeProcessedAt,
    },
    {
      id: "bank-approval",
      kind: "approval",
      title: "Director bank approval",
      description:
        "The Director confirms approval in the bank or returns the payment to Finance.",
      actorName: director,
      actorRole: "Director",
      state:
        completed || record.bankApprovedAt
          ? "complete"
          : record.status === "PAYMENT_PROCESSED"
            ? "current"
            : "pending",
      receivedAt: processing.financeProcessedAt,
      completedAt: record.bankApprovedAt,
    },
    {
      id: "transaction-proof",
      kind: "payment",
      title: "Payment transaction proof uploaded",
      description: proofComplete
        ? "Finance uploaded the payment transaction proof for the requester."
        : "Transaction proof is uploaded after Finance verification.",
      actorRole: "Finance",
      state:
        record.status === "APPROVED_IN_BANK"
          ? "current"
          : proofComplete
            ? "complete"
            : "pending",
      receivedAt: record.bankApprovedAt,
      completedAt: record.paymentProofUploadedAt ?? null,
    },
    {
      id: "completed",
      kind: "completion",
      title: "Completed",
      description: completed
        ? "Payment verified and request successfully closed."
        : "The request closes after transaction proof is recorded.",
      state: completed ? "complete" : "pending",
      receivedAt:
        record.status === "TRANSACTION_PROOF_UPLOADED"
          ? record.updatedAt
          : null,
      completedAt: completed ? record.updatedAt : null,
    },
  ];

  if (record.status === "RETURNED_TO_STAFF") {
    const returnedAt =
      record.financeReturnedAt ??
      record.directorReturnedAt ??
      record.managerReturnedAt;
    const returnedIndex = stages.findIndex(
      (stage) => stage.state === "returned",
    );
    const correctionIndex = returnedIndex >= 0 ? returnedIndex + 1 : 1;
    stages.splice(correctionIndex, 0, {
      id: "requester-correction",
      kind: "correction",
      title: "Requester correction and resubmission",
      description:
        "The requester must amend the returned Invoice Payment and resubmit it.",
      actorName: record.staffName,
      actorRole: "Staff",
      state: "current",
      receivedAt: returnedAt,
    });
  }

  const lifecycleEnd = completed ? record.updatedAt : new Date();
  const summaries: PaymentProgressSummary[] = [
    {
      label: completed ? "Current status" : "Current update",
      value: completed
        ? "Completed"
        : standardPaymentStatusLabel(record.status),
      tone: completed
        ? "success"
        : record.status === "RETURNED_TO_STAFF"
          ? "warning"
          : "active",
    },
    {
      label: completed ? "Total processing time" : "Elapsed processing time",
      value: formatElapsedDuration(
        elapsedMinutesBetween(
          record.submittedAt ?? record.createdAt,
          lifecycleEnd,
        ),
      ),
      tone: completed ? "success" : "neutral",
    },
  ];

  if (record.financePaymentDate && !completed) {
    summaries.push({
      label: "Paid on",
      value: date(record.financePaymentDate),
      tone: "success",
    });
  }

  return (
    <PaymentProgressTimeline
      deadlines={
        record.paymentProofDueAt && !completed
          ? [
              {
                label: "Transaction proof due",
                dueAt: record.paymentProofDueAt,
                achievedAt: record.paymentProofUploadedAt ?? null,
                startedAt: record.submittedAt ?? record.createdAt,
                targetMinutes: 24 * 60,
              },
            ]
          : []
      }
      stages={stages}
      summaries={summaries}
      variant={completed ? "approval" : "default"}
    />
  );
}
function Status({ status }: { status: PaymentRequestStatus }) {
  return (
    <span className={styles.statusBadge} data-status={status}>
      {status === "COMPLETED"
        ? "Completed"
        : standardPaymentStatusLabel(status)}
    </span>
  );
}
function Section({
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
function State({
  title,
  copy,
  onClose,
}: {
  title: string;
  copy: string;
  onClose?: () => void;
}) {
  const loading = title.startsWith("Loading");
  return (
    <main
      className={detailStateStyles.recordState}
      data-loading={loading || undefined}
      aria-busy={loading}
    >
      {onClose && (
        <button
          className={detailStateStyles.recordStateClose}
          type="button"
          aria-label="Close Invoice Payment details"
          onClick={onClose}
        >
          ×
        </button>
      )}
      <div
        className={detailStateStyles.recordStateContent}
        role={loading ? "status" : undefined}
        aria-live={loading ? "polite" : undefined}
      >
        {loading && (
          <span
            className={detailStateStyles.recordSpinner}
            aria-hidden="true"
          />
        )}
        <h1>{title}</h1>
        <p>{copy}</p>
      </div>
      <Link href="/beta/payment-records">Back to Payment Records</Link>
    </main>
  );
}
