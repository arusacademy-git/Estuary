"use client";

import { useEffect, useState } from "react";

import { fetchSignatureImageDataUrl } from "@/data/signatures/signature-api";
import type { CashAdvanceRecord } from "@/domain/payment-requests/cash-advance/types";
import { betaAccounts } from "@/lib/auth/beta-accounts";
import { CashAdvanceApprovalTracker } from "@/features/payment-request/components/cash-advance/cash-advance-approval-tracker";

import styles from "@/features/payment-voucher/components/shared/payment-voucher-review-modal.module.css";

type Props = {
  record: CashAdvanceRecord;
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
  onApprove: () => void;
  onOpenReject: () => void;
  onCancelReject: () => void;
  onRejectReasonChange: (value: string) => void;
  onReject: () => void;
};

function date(value?: string) {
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

function name(id?: string) {
  return betaAccounts.find((account) => account.id === id)?.name ?? id ?? "—";
}

export function CashAdvanceReviewModal({
  record,
  mode,
  position,
  signatureUrl,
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
  onOpenReject,
  onCancelReject,
  onRejectReasonChange,
  onReject,
}: Props) {
  const isManager = mode === "manager";
  const managerName = name(record.managerApproverId);
  const directorName = name(record.directorApproverId);
  const canApprove = Boolean(signatureUrl);
  const [historicalSignatures, setHistoricalSignatures] = useState<{
    recordId?: string;
    requester?: string;
    manager?: string;
    director?: string;
  }>({});
  const visibleSignatures =
    historicalSignatures.recordId === record.id ? historicalSignatures : {};

  useEffect(() => {
    let cancelled = false;

    async function loadSignature(documentId?: string, userId?: string) {
      if (!documentId || !userId) return undefined;
      return fetchSignatureImageDataUrl(documentId, userId).catch(
        () => undefined,
      );
    }

    void Promise.all([
      loadSignature(record.staffSignatureKey, record.requesterId),
      loadSignature(record.managerSignatureKey, record.managerApproverId),
      loadSignature(record.directorSignatureKey, record.directorApproverId),
    ]).then(([requester, manager, director]) => {
      if (!cancelled) {
        setHistoricalSignatures({
          recordId: record.id,
          requester,
          manager,
          director,
        });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    record.directorApproverId,
    record.directorSignatureKey,
    record.managerApproverId,
    record.managerSignatureKey,
    record.id,
    record.requesterId,
    record.staffSignatureKey,
  ]);

  return (
    <div className={styles.backdrop} role="presentation">
      <section aria-modal="true" className={styles.modal} role="dialog">
        <header className={styles.header}>
          <span className={`${styles.typeTile} ${styles.cashAdvanceTile}`}>
            CA
          </span>
          <div className={styles.titleBlock}>
            <div>
              <h2>{record.requestNumber}</h2>
              <span className={styles.statusBadge}>
                {isManager
                  ? "Pending Manager signature"
                  : "Pending Director signature"}
              </span>
            </div>
            <p>
              Cash Advance · {record.purpose} · Submitted by{" "}
              {record.requesterName}, {date(record.requestDate)}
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
                    <dd>{date(record.requestDate)}</dd>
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
                    <dt>Project</dt>
                    <dd>{record.projectName}</dd>
                  </div>
                  <div>
                    <dt>Manager</dt>
                    <dd>{managerName} (signs)</dd>
                  </div>
                  <div>
                    <dt>Director</dt>
                    <dd>{directorName} (signs)</dd>
                  </div>
                  <div>
                    <dt>Contact</dt>
                    <dd>{record.requesterContact}</dd>
                  </div>
                  <div>
                    <dt>Reconcile by</dt>
                    <dd>
                      {record.reconciliationDueDate
                        ? date(record.reconciliationDueDate)
                        : "30 days after payment"}
                    </dd>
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
              </section>
              <section className={styles.section}>
                <div className={styles.sectionHeading}>
                  <h3>Payment account</h3>
                </div>
                <dl className={styles.detailGrid}>
                  <div>
                    <dt>Account holder</dt>
                    <dd>{record.accountHolderName}</dd>
                  </div>
                  <div>
                    <dt>Bank</dt>
                    <dd>{record.bankName}</dd>
                  </div>
                  <div>
                    <dt>Account number</dt>
                    <dd>{record.bankAccountNumber}</dd>
                  </div>
                </dl>
              </section>
              <section className={styles.section}>
                <div className={styles.sectionHeading}>
                  <h3>Planned expenses</h3>
                  <span>{record.lines.length} entries</span>
                </div>
                <div className={styles.tableWrap}>
                  <table>
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Description</th>
                        <th>Purpose</th>
                        <th>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {record.lines.map((line, index) => (
                        <tr key={line.id}>
                          <td>{index + 1}</td>
                          <td>{line.description}</td>
                          <td>{line.purpose}</td>
                          <td>
                            <strong>{money(line.amount)}</strong>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colSpan={3}>Advance requested</td>
                        <td>{money(record.totalAmount)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </section>
              <section className={styles.section}>
                <div className={styles.sectionHeading}>
                  <h3>Signatures on the Cash Advance form</h3>
                  <span>
                    {1 +
                      Number(Boolean(record.managerApprovedAt)) +
                      Number(Boolean(record.directorApprovedAt))}{" "}
                    of 3 signed
                  </span>
                </div>
                <div className={styles.signatureGrid}>
                  <SignatureCard
                    imageUrl={visibleSignatures.requester}
                    label="Signature of requester"
                    name={record.requesterName}
                    signedAt={record.staffSignedAt}
                  />
                  <SignatureCard
                    active={isManager && !record.managerApprovedAt}
                    imageUrl={
                      record.managerApprovedAt
                        ? visibleSignatures.manager
                        : isManager
                          ? signatureUrl
                          : undefined
                    }
                    label="Signature of project manager"
                    name={managerName}
                    signedAt={record.managerApprovedAt}
                  />
                  <SignatureCard
                    active={!isManager && !record.directorApprovedAt}
                    imageUrl={
                      record.directorApprovedAt
                        ? visibleSignatures.director
                        : !isManager
                          ? signatureUrl
                          : undefined
                    }
                    label="Signature of director"
                    name={directorName}
                    signedAt={record.directorApprovedAt}
                  />
                </div>
              </section>
            </article>

            <aside className={styles.rail}>
              <section className={styles.actionCard}>
                <p>{isManager ? "Manager action" : "Director action"}</p>
                <h3>
                  {rejectOpen
                    ? "Return or reject"
                    : isManager
                      ? "Sign or return"
                      : "Approve or reject"}
                </h3>
                <span>
                  {rejectOpen
                    ? "Explain what needs correction. The requester will see these remarks."
                    : isManager
                      ? "Check the planned expenses. Signing adds your saved signature and forwards it to the Director."
                      : "The Manager has signed. Signing adds your saved signature and sends it to Finance."}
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
                          onRejectReasonChange(event.target.value)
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
                      disabled={saving || !canApprove}
                      onClick={onApprove}
                      type="button"
                    >
                      {saving
                        ? "Saving…"
                        : isManager
                          ? "Sign & forward to Director"
                          : "Approve & sign"}
                    </button>
                    <button
                      className={styles.rejectButton}
                      disabled={saving}
                      onClick={onOpenReject}
                      type="button"
                    >
                      Return / reject
                    </button>
                    {signatureUrl ? (
                      <div className={styles.signatureChip}>
                        <img alt="Your saved signature" src={signatureUrl} />
                        <span>Signs with your saved signature</span>
                        <a href="/beta/settings/signature">Change</a>
                      </div>
                    ) : (
                      <div className={styles.missingSignature}>
                        Upload a signature in Settings before approving.
                      </div>
                    )}
                  </>
                )}
                {error && <p className={styles.error}>{error}</p>}
              </section>
              <CashAdvanceApprovalTracker record={record} />
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}

function SignatureCard({
  label,
  name: person,
  signedAt,
  active,
  imageUrl,
}: {
  label: string;
  name: string;
  signedAt?: string;
  active?: boolean;
  imageUrl?: string;
}) {
  return (
    <div className={styles.signatureCard} data-active={active || undefined}>
      <span>{label}</span>
      {imageUrl ? (
        <img alt={`${person} signature`} src={imageUrl} />
      ) : (
        <div className={styles.signaturePlaceholder}>
          {signedAt ? "Signed" : "Signs at this stage"}
        </div>
      )}
      <strong>
        {person}
        {active ? " (you)" : ""}
      </strong>
      <small>
        {signedAt
          ? `Signed ${date(signedAt)}`
          : active
            ? "Waiting for you"
            : "Next"}
      </small>
    </div>
  );
}
