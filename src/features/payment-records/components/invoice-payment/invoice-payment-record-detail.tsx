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
import { InvoicePaymentTracker } from "@/features/payment-request/components/invoice-payment/invoice-payment-tracker";
import { invoiceIsRejected } from "@/domain/payment-requests/invoice-payment/workflow";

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
  if (record.managerApproverId === account.id) return true;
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
  const returnRemarks = invoiceIsRejected(record.status)
    ? (record.rejectionReason ??
      record.financeReturnRemarks ??
      record.directorReturnRemarks ??
      record.managerReturnRemarks)
    : undefined;
  const returnRole = record.financeReturnRemarks
    ? "Finance"
    : record.directorReturnRemarks
      ? "Director"
      : "Manager";
  const returnActorId =
    record.rejectedById ??
    record.financeReturnedById ??
    record.directorReturnedById ??
    record.managerReturnedById;
  const returnActor = returnActorId
    ? (getBetaAccount(returnActorId)?.name ?? returnActorId)
    : returnRole;
  const returnedAt =
    record.rejectedAt ??
    record.financeReturnedAt ??
    record.directorReturnedAt ??
    record.managerReturnedAt;
  const canRequestAgain =
    invoiceIsRejected(record.status) && record.staffId === account.id;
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
                <Value
                  label="Sub-project code"
                  value={record.projectSubCode || "Not provided"}
                />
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
              requesterId={record.staffId}
            />
            {returnRemarks && (
              <div className={styles.returnNotice}>
                <div className={styles.returnNoticeHeader}>
                  <strong>
                    <i />
                    Request closed
                  </strong>
                  <span>
                    Rejected by <b>{returnActor}</b>
                    {returnedAt ? ` · ${date(returnedAt)}` : ""}
                  </span>
                </div>
                <small>Rejected by {returnRole}</small>
                <blockquote>{returnRemarks}</blockquote>
                <p>
                  Rejected requests can’t be edited. Start a new request if the
                  payment is still needed.
                </p>
                {canRequestAgain && (
                  <Link
                    className={styles.returnNoticeAction}
                    href="/beta/payment-requests/invoice-payment/new"
                  >
                    Request again <b aria-hidden="true">→</b>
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
                <Value
                  label="Sub-project code"
                  value={record.projectSubCode || "Not provided"}
                />
                <Value label="Vendor" value={record.vendorName} />
                <Value label="Manager (notified)" value={manager} />
                <Value label="Director" value={director} />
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
}: {
  record: InvoicePaymentRequestRecord;
  manager: string;
  director: string;
}) {
  return <InvoicePaymentTracker record={record} />;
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
