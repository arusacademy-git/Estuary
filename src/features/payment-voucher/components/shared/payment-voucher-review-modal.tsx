"use client";

import Link from "next/link";

import type { PaymentVoucherRecord } from "@/domain/payment-vouchers/types";
import { PaymentVoucherTracker } from "@/features/payment-voucher/components/payment-voucher-tracker";
import { betaAccounts } from "@/lib/auth/beta-accounts";
import { amountToMalayWords } from "@/lib/currency/amount-words";

import styles from "./payment-voucher-review-modal.module.css";

export function paymentVoucherBankStatus(
  status: string,
): { title: string; copy: string } | null {
  if (status === "PAYMENT_PROCESSED")
    return {
      title: "Awaiting bank approval via Slack",
      copy: "Finance has processed this Payment Voucher. The assigned Director records the bank decision using the payment-list buttons in Slack.",
    };
  if (status === "APPROVED_IN_BANK")
    return {
      title: "Approved in bank",
      copy: "The bank decision has been recorded. Finance can continue with PV generation and payment proof. Recipient signing and final verification follow through the existing workflow.",
    };
  if (status === "TRANSACTION_PROOF_UPLOADED")
    return {
      title: "Payment proof uploaded",
      copy: "Finance has uploaded payment proof. Follow the progress below for PV generation, signatures and final verification.",
    };
  if (["COMPLETED", "PAID", "ARCHIVED"].includes(status))
    return {
      title: "Completed",
      copy: "The Payment Voucher workflow is completed.",
    };
  if (["FINANCE_PROCESSING", "APPROVED_FOR_PAYMENT"].includes(status))
    return {
      title: "With Finance",
      copy: "Finance processes the payment before the assigned Director records the bank decision through Slack.",
    };
  if (
    [
      "AWAITING_RECIPIENT_SIGNATURE",
      "AWAITING_SIGNATURE",
      "AWAITING_SIGNED_PV_UPLOAD",
    ].includes(status)
  )
    return {
      title: "Awaiting recipient signature",
      copy: "Continue the existing recipient signing or signed-PV upload process. Bank approval does not replace the recipient signature.",
    };
  if (
    ["AWAITING_STAFF_CONFIRMATION", "AWAITING_STAFF_VERIFICATION"].includes(
      status,
    )
  )
    return {
      title: "Awaiting requester confirmation",
      copy: "The requester reviews the signed Payment Voucher through the existing confirmation flow.",
    };
  if (status === "PENDING_FINANCE_VERIFICATION")
    return {
      title: "Awaiting Finance verification",
      copy: "Finance verifies the signed Payment Voucher before completing the record.",
    };
  return null;
}

type DocumentLink = { name: string; href: string; download?: string };

type Props = {
  readOnly?: boolean;
  voucher: PaymentVoucherRecord;
  documents: DocumentLink[];
  mode: "manager" | "director";
  position: string;
  signatureUrl?: string;
  saving?: boolean;
  rejectOpen?: boolean;
  rejectReason?: string;
  error?: string;
  previousDisabled?: boolean;
  nextDisabled?: boolean;
  onClose: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onMarkSeen?: () => void;
  onApprove?: () => void;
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
  if (!id) return "—";
  return betaAccounts.find((account) => account.id === id)?.name ?? id;
}

export function PaymentVoucherReviewDetails({
  voucher,
  documents = [],
}: {
  voucher: PaymentVoucherRecord;
  documents?: DocumentLink[];
}) {
  const managerName = personName(voucher.projectManagerId);
  const directorName = personName(voucher.directorId);

  return (
    <article className={`${styles.detailsCard} ${styles.myRequestTypography}`}>
      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <h3>Payment details</h3>
          <span>Reference {voucher.voucherNumber}</span>
        </div>
        <dl className={styles.detailGrid}>
          <div>
            <dt>PV date</dt>
            <dd>{displayDate(voucher.pvDate)}</dd>
          </div>
          <div>
            <dt>Submitted by</dt>
            <dd>{personName(voucher.submitterId)}</dd>
          </div>
          <div>
            <dt>Project name</dt>
            <dd>{voucher.division}</dd>
          </div>
          <div>
            <dt>Organisation</dt>
            <dd>{voucher.organizationId}</dd>
          </div>
          <div>
            <dt>Director</dt>
            <dd>{directorName}</dd>
          </div>
          <div>
            <dt>Manager (notified)</dt>
            <dd>{managerName}</dd>
          </div>
        </dl>
        <div className={styles.featureGrid}>
          <div>
            <span>Purpose of payment</span>
            <strong>{voucher.purpose}</strong>
          </div>
          <div>
            <span>Amount in words</span>
            <strong>{amountToMalayWords(voucher.amount)}</strong>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <h3>Recipient</h3>
          <span>Check these before processing</span>
        </div>
        <dl className={styles.detailGrid}>
          <div>
            <dt>Recipient name</dt>
            <dd>{voucher.recipientName}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{voucher.recipientEmail}</dd>
          </div>
          <div>
            <dt>Payment method</dt>
            <dd>{voucher.paymentMethod}</dd>
          </div>
          <div>
            <dt>IC / identity number</dt>
            <dd>{voucher.recipientIc ?? "—"}</dd>
          </div>
          <div>
            <dt>Bank</dt>
            <dd>{voucher.bankName ?? "—"}</dd>
          </div>
          <div>
            <dt>Recipient reference</dt>
            <dd>{voucher.recipientReference}</dd>
          </div>
          <div>
            <dt>Malaysian</dt>
            <dd>{voucher.recipientIsMalaysian ? "Yes" : "No"}</dd>
          </div>
          <div>
            <dt>Account number</dt>
            <dd>{voucher.bankAccountNumber ?? "—"}</dd>
          </div>
        </dl>
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <h3>Payment breakdown</h3>
          <span>
            {voucher.lines.length} line{" "}
            {voucher.lines.length === 1 ? "item" : "items"}
          </span>
        </div>
        <div className={styles.tableWrap}>
          <table>
            <thead>
              <tr>
                <th>Account</th>
                <th>Description</th>
                <th>Qty</th>
                <th>Unit</th>
                <th>Tax</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {voucher.lines.map((line, index) => (
                <tr key={`${line.accountCode}-${index}`}>
                  <td>{line.accountCode}</td>
                  <td>{line.description}</td>
                  <td>{line.quantity}</td>
                  <td>{money(line.unitAmount)}</td>
                  <td>{money(line.taxAmount)}</td>
                  <td>
                    <strong>
                      {money(line.quantity * line.unitAmount + line.taxAmount)}
                    </strong>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={5}>Total to pay</td>
                <td>{money(voucher.amount)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <h3>Supporting documents</h3>
          <span>Attached by the requester</span>
        </div>
        {documents.length ? (
          <div className={styles.documents}>
            {documents.map((document, index) => (
              <div key={`${document.name}-${index}`}>
                <span className={styles.documentIcon}>▤</span>
                <strong>{document.name}</strong>
                <a
                  download={document.download}
                  href={document.href}
                  target="_blank"
                  rel="noreferrer"
                >
                  View
                </a>
              </div>
            ))}
          </div>
        ) : (
          <p className={styles.empty}>No supporting documents attached.</p>
        )}
      </section>
    </article>
  );
}

export function PaymentVoucherReviewModal({
  voucher,
  documents,
  mode,
  position,
  signatureUrl,
  saving = false,
  rejectOpen = false,
  rejectReason = "",
  error,
  previousDisabled,
  nextDisabled,
  readOnly = false,
  onClose,
  onPrevious,
  onNext,
  onMarkSeen,
  onApprove,
  onOpenReject,
  onCancelReject,
  onRejectReasonChange,
  onReject,
}: Props) {
  const bankStatus = paymentVoucherBankStatus(voucher.status);
  const isDirector = mode === "director";
  const managerName = personName(voucher.projectManagerId);
  const directorName = personName(voucher.directorId);

  return (
    <div className={styles.backdrop} role="presentation">
      <section
        aria-labelledby="pv-review-title"
        aria-modal="true"
        className={styles.modal}
        role="dialog"
      >
        <header className={styles.header}>
          <span className={styles.typeTile}>PV</span>
          <div className={styles.titleBlock}>
            <div>
              <h2 id="pv-review-title">{voucher.voucherNumber}</h2>
              <span className={styles.statusBadge}>
                {voucher.status
                  .toLowerCase()
                  .split("_")
                  .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
                  .join(" ")}
              </span>
            </div>
            <p>
              Payment Voucher · {voucher.purpose} · Submitted by{" "}
              {personName(voucher.submitterId)},{" "}
              {displayDate(voucher.createdAt)}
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
                  <h3>Payment details</h3>
                  <span>Reference {voucher.voucherNumber}</span>
                </div>
                <dl className={styles.detailGrid}>
                  <div>
                    <dt>PV date</dt>
                    <dd>{displayDate(voucher.pvDate)}</dd>
                  </div>
                  <div>
                    <dt>Submitted by</dt>
                    <dd>{personName(voucher.submitterId)}</dd>
                  </div>
                  <div>
                    <dt>Project name</dt>
                    <dd>{voucher.division}</dd>
                  </div>
                  <div>
                    <dt>Organisation</dt>
                    <dd>{voucher.organizationId}</dd>
                  </div>
                  <div>
                    <dt>Director</dt>
                    <dd>{directorName}</dd>
                  </div>
                  <div>
                    <dt>Manager (notified)</dt>
                    <dd>{managerName}</dd>
                  </div>
                </dl>
                <div className={styles.featureGrid}>
                  <div>
                    <span>Purpose of payment</span>
                    <strong>{voucher.purpose}</strong>
                  </div>
                  <div>
                    <span>Amount in words</span>
                    <strong>{amountToMalayWords(voucher.amount)}</strong>
                  </div>
                </div>
              </section>

              <section className={styles.section}>
                <div className={styles.sectionHeading}>
                  <h3>Recipient</h3>
                  <span>Check these before approving</span>
                </div>
                <dl className={styles.detailGrid}>
                  <div>
                    <dt>Recipient name</dt>
                    <dd>{voucher.recipientName}</dd>
                  </div>
                  <div>
                    <dt>Email</dt>
                    <dd>{voucher.recipientEmail}</dd>
                  </div>
                  <div>
                    <dt>Payment method</dt>
                    <dd>{voucher.paymentMethod}</dd>
                  </div>
                  <div>
                    <dt>IC / identity number</dt>
                    <dd>{voucher.recipientIc ?? "—"}</dd>
                  </div>
                  <div>
                    <dt>Bank</dt>
                    <dd>{voucher.bankName ?? "—"}</dd>
                  </div>
                  <div>
                    <dt>Recipient reference</dt>
                    <dd>{voucher.recipientReference}</dd>
                  </div>
                  <div>
                    <dt>Malaysian</dt>
                    <dd>{voucher.recipientIsMalaysian ? "Yes" : "No"}</dd>
                  </div>
                  <div>
                    <dt>Account number</dt>
                    <dd>{voucher.bankAccountNumber ?? "—"}</dd>
                  </div>
                </dl>
              </section>

              <section className={styles.section}>
                <div className={styles.sectionHeading}>
                  <h3>Payment breakdown</h3>
                  <span>
                    {voucher.lines.length} line{" "}
                    {voucher.lines.length === 1 ? "item" : "items"}
                  </span>
                </div>
                <div className={styles.tableWrap}>
                  <table>
                    <thead>
                      <tr>
                        <th>Account</th>
                        <th>Description</th>
                        <th>Qty</th>
                        <th>Unit</th>
                        <th>Tax</th>
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {voucher.lines.map((line, index) => (
                        <tr key={`${line.accountCode}-${index}`}>
                          <td>{line.accountCode}</td>
                          <td>{line.description}</td>
                          <td>{line.quantity}</td>
                          <td>{money(line.unitAmount)}</td>
                          <td>{money(line.taxAmount)}</td>
                          <td>
                            <strong>
                              {money(
                                line.quantity * line.unitAmount +
                                  line.taxAmount,
                              )}
                            </strong>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colSpan={5}>Total to pay</td>
                        <td>{money(voucher.amount)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </section>

              <section className={styles.section}>
                <div className={styles.sectionHeading}>
                  <h3>Supporting documents</h3>
                  <span>Attached by the requester</span>
                </div>
                {documents.length ? (
                  <div className={styles.documents}>
                    {documents.map((document, index) => (
                      <div key={`${document.name}-${index}`}>
                        <span className={styles.documentIcon}>▤</span>
                        <strong>{document.name}</strong>
                        <a
                          download={document.download}
                          href={document.href}
                          target="_blank"
                          rel="noreferrer"
                        >
                          View
                        </a>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className={styles.empty}>
                    No supporting documents attached.
                  </p>
                )}
              </section>
            </article>

            <aside className={styles.rail}>
              {bankStatus && (
                <section className={styles.actionCard}>
                  <p>Payment status</p>
                  <h3>{bankStatus.title}</h3>
                  <span>{bankStatus.copy}</span>
                  {voucher.status === "PAYMENT_PROCESSED" && (
                    <span>
                      Status updates automatically after the Slack decision is
                      recorded.
                    </span>
                  )}
                  {error && <p className={styles.error}>{error}</p>}
                </section>
              )}
              {!readOnly && !bankStatus && (
                <section className={styles.actionCard}>
                  <p>
                    {isDirector
                      ? "Director action"
                      : "Manager · for information"}
                  </p>
                  <h3>
                    {isDirector
                      ? rejectOpen
                        ? "Return or reject"
                        : "Approve or reject"
                      : "With the Director"}
                  </h3>
                  <span>
                    {isDirector
                      ? rejectOpen
                        ? "Explain what needs correction. The requester will see these remarks before amending the voucher."
                        : "Check the payment and recipient details. Approving adds your signature and sends it to Finance."
                      : `You were notified when this voucher was submitted. ${directorName} will approve it; it then goes to Finance.`}
                  </span>
                  {isDirector ? (
                    rejectOpen ? (
                      <div className={styles.rejectPanel}>
                        <label>
                          <span>Reason for returning / rejecting *</span>
                          <textarea
                            autoFocus
                            placeholder="The requester will see this, e.g. Not within the approved project budget"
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
                          {saving ? "Returning…" : "Confirm return / reject"}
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
                        <div className={styles.signatureBox}>
                          <div>
                            <span>Your signature</span>
                            <Link href="/beta/settings/signature">
                              Change in Settings
                            </Link>
                          </div>
                          {signatureUrl ? (
                            <img
                              alt="Your saved signature"
                              src={signatureUrl}
                            />
                          ) : (
                            <p>No signature saved</p>
                          )}
                          <small>
                            {directorName} · added to the PV when you approve
                          </small>
                        </div>
                        {!signatureUrl && (
                          <Link
                            className={styles.signatureWarning}
                            href="/beta/settings/signature"
                          >
                            Add your signature before approving
                          </Link>
                        )}
                        <button
                          className={styles.primaryButton}
                          disabled={saving || !signatureUrl}
                          onClick={onApprove}
                          type="button"
                        >
                          {saving ? "Saving…" : "Approve & sign"}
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
                    )
                  ) : (
                    <>
                      <div className={styles.personChip}>
                        <b>{directorName.slice(0, 2).toUpperCase()}</b>
                        <span>
                          <strong>{directorName} · Director</strong>
                          <small>Reviewing now</small>
                        </span>
                        <em>Pending</em>
                      </div>
                      <button
                        className={styles.seenButton}
                        disabled={saving}
                        onClick={onMarkSeen}
                        type="button"
                      >
                        {saving ? "Saving…" : "Mark as seen"}
                      </button>
                    </>
                  )}
                  {error && <p className={styles.error}>{error}</p>}
                </section>
              )}
              <PaymentVoucherTracker voucher={voucher} view="approval" />
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
