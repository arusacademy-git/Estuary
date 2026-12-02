"use client";

import type { InvoicePaymentRequestRecord } from "@/domain/payment-requests/invoice-payment/types";
import { betaAccounts } from "@/lib/auth/beta-accounts";
import { InvoicePaymentTracker } from "@/features/payment-request/components/invoice-payment/invoice-payment-tracker";

import styles from "@/features/payment-voucher/components/shared/payment-voucher-review-modal.module.css";

type Props = {
  record: InvoicePaymentRequestRecord;
  mode: "manager" | "director";
  position: string;
  saving?: boolean;
  rejectOpen?: boolean;
  rejectReason?: string;
  error?: string;
  previousDisabled?: boolean;
  nextDisabled?: boolean;
  onClose: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onApprove?: () => void;
  onMarkSeen?: () => void;
  onOpenReject?: () => void;
  onCancelReject?: () => void;
  onRejectReasonChange?: (value: string) => void;
  onReject?: () => void;
};

function displayDate(value?: string) {
  if (!value) return "—";
  const parsed = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-MY", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
}

function money(value: number) {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(value);
}

function personName(id?: string) {
  return betaAccounts.find((account) => account.id === id)?.name ?? id ?? "—";
}

function isImageLink(value: string) {
  return /\.(?:avif|gif|jpe?g|png|webp)(?:[?#].*)?$/i.test(value);
}

function eInvoiceName(record: InvoicePaymentRequestRecord) {
  try {
    const pathname = new URL(record.eInvoiceLink).pathname;
    const fileName = decodeURIComponent(
      pathname.split("/").filter(Boolean).at(-1) ?? "",
    );
    if (fileName && fileName.includes(".")) return fileName;
  } catch {
    // The validated request normally contains an HTTP URL; retain a useful label for legacy data.
  }
  return `e-invoice-${record.requestNumber}.pdf`;
}

export function InvoicePaymentReviewModal({
  record,
  mode,
  position,
  saving = false,
  rejectOpen = false,
  rejectReason = "",
  error,
  previousDisabled,
  nextDisabled,
  onClose,
  onPrevious,
  onNext,
  onApprove,
  onMarkSeen,
  onOpenReject,
  onCancelReject,
  onRejectReasonChange,
  onReject,
}: Props) {
  const isManager = mode === "manager";
  const managerName = personName(record.managerApproverId);
  const directorName = personName(record.directorApproverId);

  return (
    <div className={styles.backdrop} role="presentation">
      <section aria-modal="true" className={styles.modal} role="dialog">
        <header className={styles.header}>
          <span className={`${styles.typeTile} ${styles.invoiceTile}`}>
            INV
          </span>
          <div className={styles.titleBlock}>
            <div>
              <h2>{record.requestNumber}</h2>
              <span className={styles.statusBadge}>
                {record.status === "PENDING_MANAGER_REVIEW"
                  ? "Pending Manager approval"
                  : "With Finance"}
              </span>
            </div>
            <p>
              Invoice Payment · {record.vendorName} · Submitted by{" "}
              {record.staffName}, {displayDate(record.requestDate)}
            </p>
          </div>
          <span className={styles.position}>{position}</span>
          <div className={styles.headerActions}>
            <button
              aria-label="Previous request"
              disabled={previousDisabled}
              onClick={onPrevious}
              type="button"
            >
              ‹
            </button>
            <button
              aria-label="Next request"
              disabled={nextDisabled}
              onClick={onNext}
              type="button"
            >
              ›
            </button>
            <button aria-label="Close" onClick={onClose} type="button">
              ×
            </button>
          </div>
        </header>

        <div className={styles.content}>
          <div className={styles.layout}>
            <article
              className={`${styles.detailsCard} ${styles.myRequestTypography}`}
            >
              <section className={styles.section}>
                <div className={styles.sectionHeading}>
                  <h3>Request overview</h3>
                  <span>Reference {record.requestNumber}</span>
                </div>
                <dl className={styles.detailGrid}>
                  <div>
                    <dt>Request date</dt>
                    <dd>{displayDate(record.requestDate)}</dd>
                  </div>
                  <div>
                    <dt>Submitted by</dt>
                    <dd>{record.staffName}</dd>
                  </div>
                  <div>
                    <dt>Project</dt>
                    <dd>{record.projectName}</dd>
                  </div>
                  <div>
                    <dt>Vendor</dt>
                    <dd>{record.vendorName}</dd>
                  </div>
                  <div>
                    <dt>Manager</dt>
                    <dd>{managerName}</dd>
                  </div>
                  <div>
                    <dt>Director (notified)</dt>
                    <dd>{directorName}</dd>
                  </div>
                </dl>
              </section>
              <section className={styles.section}>
                <div className={styles.sectionHeading}>
                  <h3>Invoice and payment</h3>
                </div>
                <dl className={styles.detailGrid}>
                  <div>
                    <dt>Invoice number</dt>
                    <dd>{record.title}</dd>
                  </div>
                  <div>
                    <dt>Invoice date</dt>
                    <dd>{displayDate(record.requestDate)}</dd>
                  </div>
                  <div>
                    <dt>Transfer type</dt>
                    <dd>
                      {record.transferType === "GIRO"
                        ? "GIRO transfer"
                        : "Instant transfer"}
                    </dd>
                  </div>
                  <div>
                    <dt>Invoice total</dt>
                    <dd>{money(record.invoiceTotal)}</dd>
                  </div>
                  <div>
                    <dt>Tax / SST</dt>
                    <dd>{money(record.taxAmount)}</dd>
                  </div>
                  <div>
                    <dt>Amount requested</dt>
                    <dd>{money(record.requestedAmount)}</dd>
                  </div>
                </dl>
                <div
                  className={`${styles.featureGrid} ${styles.singleFeature}`}
                >
                  <div>
                    <span>Purpose</span>
                    <strong>{record.purpose}</strong>
                  </div>
                </div>
                <div className={styles.totalStrip}>
                  <strong>Total to pay vendor</strong>
                  <b>{money(record.totalAmount)}</b>
                </div>
              </section>
              <section className={styles.section}>
                <div className={styles.sectionHeading}>
                  <h3>Invoice breakdown</h3>
                  <span>1 line item</span>
                </div>
                <div className={styles.tableWrap}>
                  <table>
                    <thead>
                      <tr>
                        <th>Account</th>
                        <th>Description</th>
                        <th>Qty</th>
                        <th>Unit</th>
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>—</td>
                        <td>{record.title}</td>
                        <td>1</td>
                        <td>{money(record.requestedAmount)}</td>
                        <td>
                          <strong>{money(record.requestedAmount)}</strong>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>
              <section className={styles.section}>
                <div className={styles.sectionHeading}>
                  <h3>E-invoice</h3>
                  <span>Previewed in this review</span>
                </div>
                <div className={styles.eInvoiceDocument}>
                  <span className={styles.eInvoiceIcon} aria-hidden="true">
                    ▤
                  </span>
                  <span>
                    <strong>E-invoice</strong>
                    <small>{eInvoiceName(record)}</small>
                  </span>
                  <a
                    href={record.eInvoiceLink}
                    rel="noreferrer"
                    target="_blank"
                  >
                    Open original
                  </a>
                </div>
                <div className={styles.eInvoicePreview}>
                  {isImageLink(record.eInvoiceLink) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      alt={`E-invoice preview for ${record.requestNumber}`}
                      src={record.eInvoiceLink}
                    />
                  ) : (
                    <iframe
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      src={record.eInvoiceLink}
                      title={`E-invoice preview for ${record.requestNumber}`}
                    />
                  )}
                  <small>
                    The e-invoice is displayed here for Manager and Director
                    review. If its source blocks embedding, use Open original.
                  </small>
                </div>
              </section>
              <section className={styles.section}>
                <div className={styles.sectionHeading}>
                  <h3>Supporting documents</h3>
                  <span>Attached by the requester</span>
                </div>
                <div className={styles.documents}>
                  {record.supportingDocuments.map((document) => (
                    <div key={document.id}>
                      <span className={styles.documentIcon}>▧</span>
                      <span>
                        <strong>{document.fileName}</strong>
                        <small>
                          {Math.max(1, Math.round(document.size / 1024))} KB
                        </small>
                      </span>
                      <a download={document.fileName} href={document.dataUrl}>
                        View
                      </a>
                    </div>
                  ))}
                </div>
              </section>
            </article>

            <aside className={styles.rail}>
              {isManager && (
                <section className={styles.actionCard}>
                  <p>Manager action</p>
                  <h3>
                    {rejectOpen ? "Return or reject" : "Approve or reject"}
                  </h3>
                  <span>
                    {rejectOpen
                      ? "Explain what needs correction. The requester will see these remarks."
                      : "Check the invoice and line items. Approval sends it directly to Finance."}
                  </span>
                  {rejectOpen ? (
                    <div className={styles.rejectPanel}>
                      <label>
                        <span>Reason for returning / rejecting *</span>
                        <textarea
                          autoFocus
                          rows={4}
                          value={rejectReason}
                          onChange={(event) =>
                            onRejectReasonChange?.(event.target.value)
                          }
                        />
                      </label>
                      <button
                        className={styles.confirmRejectButton}
                        disabled={saving || !rejectReason.trim()}
                        onClick={onReject}
                        type="button"
                      >
                        Confirm return / reject
                      </button>
                      <button
                        className={styles.cancelRejectButton}
                        disabled={saving}
                        onClick={onCancelReject}
                        type="button"
                      >
                        Back to approval
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        className={styles.primaryButton}
                        disabled={saving}
                        onClick={onApprove}
                        type="button"
                      >
                        {saving ? "Saving…" : "Approve"}
                      </button>
                      <button
                        className={styles.rejectButton}
                        disabled={saving}
                        onClick={onOpenReject}
                        type="button"
                      >
                        Return / reject
                      </button>
                    </>
                  )}
                  {error && <p className={styles.error}>{error}</p>}
                </section>
              )}
              {!isManager && (
                <section className={styles.actionCard}>
                  <p>Director · for information</p>
                  <h3>With the Manager</h3>
                  <span>
                    {managerName} is responsible for approving this request.
                    After approval it goes directly to Finance.
                  </span>
                  <div className={styles.personChip}>
                    <b>{managerName.slice(0, 2).toUpperCase()}</b>
                    <span>
                      <strong>{managerName} · Manager</strong>
                      <small>
                        {record.managerReviewedAt
                          ? "Approved"
                          : "Reviewing now"}
                      </small>
                    </span>
                    <em>{record.managerReviewedAt ? "Approved" : "Pending"}</em>
                  </div>
                  <button
                    className={styles.seenButton}
                    disabled={saving}
                    onClick={onMarkSeen}
                    type="button"
                  >
                    {saving ? "Saving…" : "Mark as seen"}
                  </button>
                  {error && <p className={styles.error}>{error}</p>}
                </section>
              )}
              <InvoicePaymentTracker record={record} />
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
