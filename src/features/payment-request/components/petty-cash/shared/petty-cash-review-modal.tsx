"use client";

import type { PettyCashRecord } from "@/domain/payment-requests/petty-cash/types";
import { betaAccounts } from "@/lib/auth/beta-accounts";
import { PettyCashTracker } from "@/features/payment-request/components/petty-cash/petty-cash-tracker";

import styles from "@/features/payment-voucher/components/shared/payment-voucher-review-modal.module.css";

type Props = {
  record: PettyCashRecord;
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
  return betaAccounts.find((account) => account.id === id)?.name ?? id ?? "—";
}

export function PettyCashReviewModal({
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
  onMarkSeen,
  onApprove,
  onOpenReject,
  onCancelReject,
  onRejectReasonChange,
  onReject,
}: Props) {
  const isDirector = mode === "director";
  const directorName = personName(record.directorApproverId);
  const managerName = personName(record.managerApproverId);
  const projectNames = [...new Set(record.lines.map((line) => line.division))];
  const purpose = record.notes?.trim() || record.lines[0]?.details || "—";

  return (
    <div className={styles.backdrop} role="presentation">
      <section aria-modal="true" className={styles.modal} role="dialog">
        <header className={styles.header}>
          <span className={`${styles.typeTile} ${styles.pettyCashTile}`}>
            PC
          </span>
          <div className={styles.titleBlock}>
            <div>
              <h2>{record.requestNumber}</h2>
              <span className={styles.statusBadge}>
                Pending Director approval
              </span>
            </div>
            <p>
              Petty Cash · Reimbursement ·{" "}
              {record.location === "PENANG" ? "Penang" : "KL"} office ·
              Submitted by {record.requesterName},{" "}
              {displayDate(record.requestDate)}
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
                    <dd>{record.requesterName}</dd>
                  </div>
                  <div>
                    <dt>Position</dt>
                    <dd>{record.requesterPosition}</dd>
                  </div>
                  <div>
                    <dt>Office fund</dt>
                    <dd>
                      {record.location === "PENANG"
                        ? "Penang petty cash"
                        : "KL petty cash"}
                    </dd>
                  </div>
                  <div>
                    <dt>Project</dt>
                    <dd>{projectNames.join(", ") || "—"}</dd>
                  </div>
                  <div>
                    <dt>Contact</dt>
                    <dd>{record.requesterContact}</dd>
                  </div>
                  <div>
                    <dt>Manager (notified)</dt>
                    <dd>{managerName}</dd>
                  </div>
                  <div>
                    <dt>Director</dt>
                    <dd>{directorName}</dd>
                  </div>
                  <div>
                    <dt>Type</dt>
                    <dd>Reimbursement</dd>
                  </div>
                </dl>
                <div
                  className={`${styles.featureGrid} ${styles.singleFeature}`}
                >
                  <div>
                    <span>Purpose</span>
                    <strong>{purpose}</strong>
                  </div>
                </div>
              </section>
              <section className={styles.section}>
                <div className={styles.sectionHeading}>
                  <h3>Expenses paid by staff</h3>
                  <span>
                    {record.lines.length}{" "}
                    {record.lines.length === 1 ? "receipt" : "receipts"}
                  </span>
                </div>
                <div className={styles.tableWrap}>
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Supplier</th>
                        <th>Description</th>
                        <th>Account</th>
                        <th>Amount</th>
                        <th>Receipt</th>
                      </tr>
                    </thead>
                    <tbody>
                      {record.lines.map((line) => (
                        <tr key={line.id}>
                          <td>{displayDate(line.expenseDate)}</td>
                          <td>{line.supplier}</td>
                          <td>{line.details}</td>
                          <td>{line.accountType}</td>
                          <td>
                            <strong>{money(line.amount)}</strong>
                          </td>
                          <td>
                            {line.proofLink ? (
                              <a
                                href={line.proofLink}
                                target="_blank"
                                rel="noreferrer"
                              >
                                View receipt
                              </a>
                            ) : (
                              "—"
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colSpan={5}>Amount to reimburse</td>
                        <td>{money(record.totalAmount)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </section>
            </article>

            <aside className={styles.rail}>
              <section className={styles.actionCard}>
                <p>
                  {isDirector ? "Director action" : "Manager · for information"}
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
                      ? "Explain what needs correction. The requester will see these remarks."
                      : "Check the expenses and receipts. Approval sends this request directly to Finance."
                    : `You were notified when ${record.requesterName} submitted this request. ${directorName} approves it and sends it to Finance.`}
                </span>
                {isDirector ? (
                  rejectOpen ? (
                    <div className={styles.rejectPanel}>
                      <label>
                        <span>Reason for returning / rejecting *</span>
                        <textarea
                          autoFocus
                          placeholder="Explain what the requester needs to correct"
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
              <PettyCashTracker record={record} />
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
