import { claimLineAmount } from "@/domain/payment-requests/claims/policy";
import {
  claimTypeDetails,
  type ClaimRecord,
} from "@/domain/payment-requests/claims/types";
import { standardPaymentStatusLabel } from "@/domain/payment-requests/standard-payment-status";
import { getBetaAccount } from "@/lib/auth/beta-accounts";
import { DocumentReferenceChip } from "@/shared/document-reference-chip";
import { PaymentProgressTimeline } from "@/features/payment-records/components/shared/payment-progress-timeline";
import {
  businessMinutesBetween,
  formatBusinessDuration,
} from "@/features/payment-records/components/shared/payment-progress-duration";
import type {
  PaymentProgressStage,
  PaymentProgressSummary,
} from "@/features/payment-records/components/shared/payment-progress-types";

import modalStyles from "@/features/payment-voucher/components/shared/payment-voucher-review-modal.module.css";

export function claimDate(value?: string) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-MY", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value.length === 10 ? `${value}T12:00:00` : value));
}

function money(value: number) {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
    minimumFractionDigits: 2,
  }).format(value);
}

export function claimStatusLabel(status: ClaimRecord["status"]) {
  return standardPaymentStatusLabel(status);
}

export function ClaimReviewDetails({
  record,
  userId,
}: {
  record: ClaimRecord;
  userId: string;
  contextLabel?: string;
}) {
  const managerName = record.managerApproverId
    ? (getBetaAccount(record.managerApproverId)?.name ??
      record.managerApproverId)
    : "—";
  const directorName = record.directorApproverId
    ? (getBetaAccount(record.directorApproverId)?.name ??
      record.directorApproverId)
    : "—";
  const projects = [
    ...new Set(record.lines.map((line) => line.division).filter(Boolean)),
  ];
  const formHref = `/api/v1/payment-requests/claims/${encodeURIComponent(record.claimNumber)}?form=1`;

  return (
    <article
      className={`${modalStyles.detailsCard} ${modalStyles.myRequestTypography}`}
    >
      <section className={modalStyles.section}>
        <div className={modalStyles.sectionHeading}>
          <h3>Request overview</h3>
          <span>Reference {record.claimNumber}</span>
        </div>
        <dl className={modalStyles.detailGrid}>
          <Value label="Claim date" value={claimDate(record.claimDate)} />
          <Value label="Submitted by" value={record.requesterName} />
          <Value label="Position" value={record.requesterPosition} />
          <Value
            label="Claim type"
            value={claimTypeDetails(record.claimType).label}
          />
          <Value label="Project" value={projects.join(", ") || "—"} />
          <Value label="Contact" value={record.requesterContact} />
          <Value label="Manager" value={managerName} />
          <Value label="Director (notified)" value={directorName} />
          <Value
            label="Next payment run"
            value={claimDate(nextClaimPaymentRun(record.claimDate))}
          />
        </dl>
        <div
          className={`${modalStyles.featureGrid} ${modalStyles.singleFeature}`}
        >
          <div>
            <span>Purpose and justification</span>
            <strong>
              {record.notes || "No additional notes were provided."}
            </strong>
          </div>
        </div>
      </section>

      <section className={modalStyles.section}>
        <div className={modalStyles.sectionHeading}>
          <h3>
            {record.claimType === "MILEAGE"
              ? "Trip details"
              : "Expense details"}
          </h3>
          <span>
            {record.lines.length} expenses ·{" "}
            {
              record.lines.filter(
                (line) => line.receiptDocumentId || line.receiptLink,
              ).length
            }{" "}
            receipts
          </span>
        </div>
        <div className={modalStyles.tableWrap}>
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Date</th>
                <th>Supplier</th>
                <th>Purpose</th>
                <th>Account</th>
                <th>Project</th>
                <th>Amount</th>
                <th>Receipt</th>
              </tr>
            </thead>
            <tbody>
              {record.lines.map((line, index) => (
                <tr key={line.id}>
                  <td>{index + 1}</td>
                  <td>{claimDate(line.expenseDate)}</td>
                  <td>
                    <strong>
                      {record.claimType === "MILEAGE"
                        ? `${line.from} → ${line.to}`
                        : line.supplier}
                    </strong>
                  </td>
                  <td>{line.details || "—"}</td>
                  <td>{line.accountType || "—"}</td>
                  <td>{line.division || "—"}</td>
                  <td>
                    <strong>
                      {money(claimLineAmount(record.claimType, line))}
                    </strong>
                  </td>
                  <td>
                    {line.receiptDocumentId ? (
                      <DocumentReferenceChip
                        href={`/api/v1/payment-requests/claims/documents/${encodeURIComponent(line.receiptDocumentId)}?userId=${encodeURIComponent(userId)}`}
                        value={line.receiptFileName || "Preview receipt"}
                      />
                    ) : line.receiptLink ? (
                      <DocumentReferenceChip
                        href={line.receiptLink}
                        value={line.receiptFileName || line.receiptLink}
                      />
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={6}>Total to reimburse</td>
                <td colSpan={2}>{money(record.totalAmount)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <section className={modalStyles.section}>
        <div className={modalStyles.sectionHeading}>
          <h3>Claim form</h3>
          <span>Generated from the details above</span>
        </div>
        <div className={modalStyles.documentList}>
          <a href={formHref} rel="noreferrer" target="_blank">
            Preview {record.claimNumber} claim form
          </a>
          <a href={`${formHref}&download=1`}>Download claim form (PDF)</a>
        </div>
      </section>

      {record.financeProcessedAt && (
        <section className={modalStyles.section}>
          <div className={modalStyles.sectionHeading}>
            <h3>Finance payment record</h3>
          </div>
          <dl className={modalStyles.detailGrid}>
            <Value label="Payment date" value={claimDate(record.paymentDate)} />
            <Value label="Reference" value={record.paymentReference || "—"} />
            <Value
              label="Processed"
              value={claimDate(record.financeProcessedAt)}
            />
            <Value label="Notes" value={record.paymentNotes || "—"} />
          </dl>
        </section>
      )}
    </article>
  );
}

export function ClaimWorkflow({ record }: { record: ClaimRecord }) {
  const status = String(record.status);
  const returned = record.status === "RETURNED_TO_CLAIMANT";
  const rejected = record.status === "PAYMENT_REJECTED";
  const completed = record.status === "COMPLETED";
  const proofComplete = ["TRANSACTION_PROOF_UPLOADED", "COMPLETED"].includes(
    status,
  );
  const managerName = record.managerApproverId
    ? (getBetaAccount(record.managerApproverId)?.name ??
      record.managerApproverId)
    : "Manager";
  const directorName =
    getBetaAccount(
      record.directorReviewedById ?? record.directorApproverId ?? null,
    )?.name ?? "the assigned Director";
  const financeName =
    getBetaAccount(record.financeProcessedById ?? null)?.name ?? "Finance";
  const returnedStage = returned
    ? record.returnedFromStage === "DIRECTOR"
      ? "director"
      : record.returnedFromStage === "MANAGER"
        ? "manager"
        : "finance-review"
    : null;
  const stages: PaymentProgressStage[] = [
    {
      id: "submission",
      kind: "submission",
      title: `Claim submitted by ${roleLabel(record.requesterRole)}`,
      description: "The claimant submitted the Claim and supporting receipts.",
      actorName: record.requesterName,
      actorRole: roleLabel(record.requesterRole),
      state: record.status === "DRAFT" ? "current" : "complete",
      receivedAt: record.createdAt,
      completedAt: record.status === "DRAFT" ? null : record.createdAt,
    },
  ];

  if (record.managerApproverId) {
    stages.push({
      id: "manager",
      kind: "approval",
      title: "Manager review",
      description:
        returnedStage === "manager"
          ? "The Manager returned the Claim for correction."
          : record.managerApprovedAt
            ? "The Manager approved the Claim and sent it to Finance."
            : "The Manager reviews and approves the Claim before Finance processing.",
      actorName: managerName,
      actorRole: "Manager",
      informational: false,
      state:
        returnedStage === "manager"
          ? "returned"
          : record.managerApprovedAt
            ? "complete"
            : status === "PENDING_MANAGER_APPROVAL"
              ? "current"
              : "pending",
      receivedAt: record.createdAt,
      completedAt:
        returnedStage === "manager"
          ? record.returnedAt
          : record.managerApprovedAt,
    });
  }

  const afterFinanceReview = [
    "PENDING_DIRECTOR_APPROVAL",
    "APPROVED_FOR_PAYMENT",
    "PAYMENT_PROCESSED",
    "TRANSACTION_PROOF_UPLOADED",
    "COMPLETED",
    "PAYMENT_REJECTED",
  ].includes(status);
  stages.push(
    {
      id: "finance-review",
      kind: "processing",
      title: "Finance verification",
      description:
        returnedStage === "finance-review"
          ? "Finance returned the Claim for correction."
          : afterFinanceReview
            ? "Finance verified the Claim and supporting receipts."
            : "Finance verifies the Claim, receipts and policy eligibility.",
      actorRole: "Finance",
      state:
        returnedStage === "finance-review"
          ? "returned"
          : afterFinanceReview
            ? "complete"
            : [
              "CLAIM_SUBMITTED",
              "PENDING_FINANCE_VERIFICATION",
              "PENDING_MANAGER_APPROVAL",
            ].includes(status)
              ? "current"
              : "pending",
      receivedAt: record.createdAt,
    },
    {
      id: "director",
      kind: "approval",
      title: "Director decision",
      description:
        returnedStage === "director"
          ? "The Director returned the Claim for correction."
          : rejected
            ? "The Director rejected the Claim."
            : record.directorReviewedAt
              ? "The Director approved the Claim for payment."
              : "The Director makes the final approval decision.",
      actorName: directorName,
      actorRole: "Director",
      state: rejected
        ? "rejected"
        : returnedStage === "director"
          ? "returned"
          : record.directorReviewedAt
            ? "complete"
            : record.status === "PENDING_DIRECTOR_APPROVAL"
              ? "current"
              : "pending",
      completedAt:
        returnedStage === "director" || rejected
          ? (record.returnedAt ?? record.updatedAt)
          : record.directorReviewedAt,
    },
    {
      id: "finance-payment",
      kind: "payment",
      title: "Finance payment",
      description: record.financeProcessedAt
        ? "Finance recorded and processed the Claim payment."
        : "Finance records the payment after Director approval.",
      actorName: financeName,
      actorRole: "Finance",
      state: record.financeProcessedAt
        ? "complete"
        : ["APPROVED_FOR_PAYMENT", "PAYMENT_PROCESSED"].includes(status)
          ? "current"
          : "pending",
      receivedAt: record.directorReviewedAt,
      completedAt: record.financeProcessedAt,
    },
    {
      id: "transaction-proof",
      kind: "payment",
      title: "Payment transaction proof uploaded",
      description: proofComplete
        ? "Finance uploaded the payment transaction proof."
        : "Finance uploads transaction proof after processing payment.",
      actorName: financeName,
      actorRole: "Finance",
      state: proofComplete
        ? "complete"
        : record.status === "PAYMENT_PROCESSED"
          ? "current"
          : "pending",
      receivedAt: record.financeProcessedAt,
      completedAt:
        record.status === "TRANSACTION_PROOF_UPLOADED"
          ? record.updatedAt
          : null,
    },
    {
      id: "completed",
      kind: "completion",
      title: "Claim completed",
      description: completed
        ? record.paymentReference
          ? `Payment completed under reference ${record.paymentReference}.`
          : "Payment completed and the Claim was closed."
        : rejected
          ? "The rejected Claim is retained as a final non-payment record."
          : "The Claim closes after transaction proof is recorded.",
      state: completed ? "complete" : rejected ? "rejected" : "pending",
      receivedAt:
        record.status === "TRANSACTION_PROOF_UPLOADED"
          ? record.updatedAt
          : null,
      completedAt: completed || rejected ? record.updatedAt : null,
    },
  );

  if (returned) {
    const returnedIndex = stages.findIndex(
      (stage) => stage.state === "returned",
    );
    stages.splice(returnedIndex >= 0 ? returnedIndex + 1 : 1, 0, {
      id: "claimant-correction",
      kind: "correction",
      title: "Correct and resubmit Claim",
      description:
        record.returnRemarks ||
        "Review the return remarks, correct the Claim and resubmit it.",
      actorName: record.requesterName,
      actorRole: roleLabel(record.requesterRole),
      state: "current",
      receivedAt: record.returnedAt,
    });
  }

  const summaries: PaymentProgressSummary[] = [
    {
      label: "Current update",
      value: claimStatusLabel(record.status),
      tone: completed
        ? "success"
        : returned
          ? "warning"
          : rejected
            ? "danger"
            : "active",
    },
    {
      label: completed ? "Total processing time" : "Elapsed processing time",
      value: formatBusinessDuration(
        businessMinutesBetween(
          record.createdAt,
          completed || rejected ? record.updatedAt : new Date(),
        ),
      ),
      tone: completed ? "success" : rejected ? "danger" : "neutral",
    },
  ];
  if (record.paymentDate) {
    summaries.push({
      label: "Paid on",
      value: claimDate(record.paymentDate),
      tone: "success",
    });
  }

  return <PaymentProgressTimeline stages={stages} summaries={summaries} />;
}

type ClaimReviewModalProps = {
  record: ClaimRecord;
  userId: string;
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
  onOpenReject?: () => void;
  onCancelReject?: () => void;
  onRejectReasonChange?: (value: string) => void;
  onReject?: () => void;
};

export function ClaimReviewModal({
  record,
  userId,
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
  onOpenReject,
  onCancelReject,
  onRejectReasonChange,
  onReject,
}: ClaimReviewModalProps) {
  const managerName = record.managerApproverId
    ? (getBetaAccount(record.managerApproverId)?.name ??
      record.managerApproverId)
    : "—";
  const directorName = record.directorApproverId
    ? (getBetaAccount(record.directorApproverId)?.name ??
      record.directorApproverId)
    : "—";
  const projects = [
    ...new Set(record.lines.map((line) => line.division).filter(Boolean)),
  ];
  const formHref = `/api/v1/payment-requests/claims/${encodeURIComponent(record.claimNumber)}?form=1`;
  const actionable = mode === "manager";

  return (
    <div className={modalStyles.backdrop} role="presentation">
      <section aria-modal="true" className={modalStyles.modal} role="dialog">
        <header className={modalStyles.header}>
          <span className={`${modalStyles.typeTile} ${modalStyles.claimTile}`}>
            CL
          </span>
          <div className={modalStyles.titleBlock}>
            <div>
              <h2>{record.claimNumber}</h2>
              <span className={modalStyles.statusBadge}>
                {actionable
                  ? "Pending Manager approval"
                  : "Manager approval recorded"}
              </span>
            </div>
            <p>
              {claimTypeDetails(record.claimType).label} ·{" "}
              {projects.join(", ") || "No project"} · Submitted by{" "}
              {record.requesterName}, {claimDate(record.claimDate)}
            </p>
          </div>
          <span className={modalStyles.position}>{position}</span>
          <div className={modalStyles.headerActions}>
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

        <div className={modalStyles.content}>
          <div className={modalStyles.layout}>
            <article
              className={`${modalStyles.detailsCard} ${modalStyles.myRequestTypography}`}
            >
              <section className={modalStyles.section}>
                <div className={modalStyles.sectionHeading}>
                  <h3>Request overview</h3>
                  <span>Reference {record.claimNumber}</span>
                </div>
                <dl className={modalStyles.detailGrid}>
                  <div>
                    <dt>Claim date</dt>
                    <dd>{claimDate(record.claimDate)}</dd>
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
                    <dt>Claim type</dt>
                    <dd>{claimTypeDetails(record.claimType).label}</dd>
                  </div>
                  <div>
                    <dt>Project</dt>
                    <dd>{projects.join(", ") || "—"}</dd>
                  </div>
                  <div>
                    <dt>Contact</dt>
                    <dd>{record.requesterContact}</dd>
                  </div>
                  <div>
                    <dt>Manager</dt>
                    <dd>{managerName}</dd>
                  </div>
                  <div>
                    <dt>Director (notified)</dt>
                    <dd>{directorName}</dd>
                  </div>
                  <div>
                    <dt>Next payment run</dt>
                    <dd>{claimDate(nextClaimPaymentRun(record.claimDate))}</dd>
                  </div>
                </dl>
                <div
                  className={`${modalStyles.featureGrid} ${modalStyles.singleFeature}`}
                >
                  <div>
                    <span>Purpose and justification</span>
                    <strong>
                      {record.notes || "No additional notes were provided."}
                    </strong>
                  </div>
                </div>
              </section>

              <section className={modalStyles.section}>
                <div className={modalStyles.sectionHeading}>
                  <h3>
                    {record.claimType === "MILEAGE"
                      ? "Trip details"
                      : "Expense details"}
                  </h3>
                  <span>
                    {record.lines.length} expenses ·{" "}
                    {
                      record.lines.filter(
                        (line) => line.receiptDocumentId || line.receiptLink,
                      ).length
                    }{" "}
                    receipts
                  </span>
                </div>
                <div className={modalStyles.tableWrap}>
                  <table>
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Date</th>
                        <th>Supplier</th>
                        <th>Purpose</th>
                        <th>Account</th>
                        <th>Project</th>
                        <th>Amount</th>
                        <th>Receipt</th>
                      </tr>
                    </thead>
                    <tbody>
                      {record.lines.map((line, index) => (
                        <tr key={line.id}>
                          <td>{index + 1}</td>
                          <td>{claimDate(line.expenseDate)}</td>
                          <td>
                            <strong>
                              {record.claimType === "MILEAGE"
                                ? `${line.from} → ${line.to}`
                                : line.supplier}
                            </strong>
                          </td>
                          <td>{line.details || "—"}</td>
                          <td>{line.accountType || "—"}</td>
                          <td>{line.division || "—"}</td>
                          <td>
                            <strong>
                              {money(claimLineAmount(record.claimType, line))}
                            </strong>
                          </td>
                          <td>
                            {line.receiptDocumentId ? (
                              <a
                                href={`/api/v1/payment-requests/claims/documents/${encodeURIComponent(line.receiptDocumentId)}?userId=${encodeURIComponent(userId)}`}
                                rel="noreferrer"
                                target="_blank"
                              >
                                {line.receiptFileName || "View"}
                              </a>
                            ) : line.receiptLink ? (
                              <a
                                href={line.receiptLink}
                                rel="noreferrer"
                                target="_blank"
                              >
                                {line.receiptFileName || "View"}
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
                        <td colSpan={6}>Total to reimburse</td>
                        <td colSpan={2}>{money(record.totalAmount)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </section>

              <section className={modalStyles.section}>
                <div className={modalStyles.sectionHeading}>
                  <h3>Claim form</h3>
                  <span>Generated from the details above</span>
                </div>
                <div className={modalStyles.documentList}>
                  <a href={formHref} rel="noreferrer" target="_blank">
                    Preview {record.claimNumber} claim form
                  </a>
                </div>
              </section>
            </article>

            <aside className={modalStyles.rail}>
              {actionable ? (
                <section className={modalStyles.actionCard}>
                  <p>Manager action</p>
                  <h3>
                    {rejectOpen ? "Return or reject" : "Approve or reject"}
                  </h3>
                  <span>
                    {rejectOpen
                      ? "Explain what needs correction. The requester will see these remarks."
                      : "Check the expenses and receipts. Approval sends this Claim directly to Finance and notifies the Director."}
                  </span>
                  {rejectOpen ? (
                    <div className={modalStyles.rejectPanel}>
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
                        className={modalStyles.confirmRejectButton}
                        disabled={saving || !rejectReason.trim()}
                        onClick={onReject}
                        type="button"
                      >
                        Confirm return / reject
                      </button>
                      <button
                        className={modalStyles.cancelRejectButton}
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
                        className={modalStyles.primaryButton}
                        disabled={saving}
                        onClick={onApprove}
                        type="button"
                      >
                        {saving ? "Saving…" : "Approve"}
                      </button>
                      <button
                        className={modalStyles.rejectButton}
                        disabled={saving}
                        onClick={onOpenReject}
                        type="button"
                      >
                        Return / reject
                      </button>
                    </>
                  )}
                  {error && <p className={modalStyles.error}>{error}</p>}
                </section>
              ) : (
                <section className={modalStyles.actionCard}>
                  <p>Director · for information</p>
                  <h3>With Finance</h3>
                  <span>
                    The Manager approved this Claim and Finance is processing
                    it. No Director action is required.
                  </span>
                </section>
              )}
              <ClaimApprovalTracker record={record} />
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}

function ClaimApprovalTracker({ record }: { record: ClaimRecord }) {
  const managerName = record.managerApproverId
    ? (getBetaAccount(record.managerApproverId)?.name ??
      record.managerApproverId)
    : "Manager";
  const directorName = record.directorApproverId
    ? (getBetaAccount(record.directorApproverId)?.name ??
      record.directorApproverId)
    : "Director";
  const managerDone = Boolean(record.managerApprovedAt);
  const financeDone = Boolean(record.financeProcessedAt);
  const completed = record.status === "COMPLETED";
  const returned = record.status === "RETURNED_TO_CLAIMANT";
  const stages: PaymentProgressStage[] = [
    {
      id: "submission",
      title: "Claim submitted",
      description: `Submitted ${record.lines.length} expenses with receipts.`,
      actorName: record.requesterName,
      actorRole: roleLabel(record.requesterRole),
      state: "complete",
      receivedAt: record.createdAt,
      completedAt: record.createdAt,
    },
    {
      id: "manager",
      title: "Manager approval",
      description: managerDone
        ? "Approved and sent directly to Finance."
        : "Waiting for review and approval.",
      actorName: managerName,
      actorRole: "Manager",
      state:
        returned && !managerDone
          ? "returned"
          : managerDone
            ? "complete"
            : record.status === "PENDING_MANAGER_APPROVAL"
              ? "current"
              : "pending",
      receivedAt: record.createdAt,
      completedAt: record.managerApprovedAt,
    },
    {
      id: "director",
      title: "Director notified (for info)",
      description: managerDone
        ? "Notified automatically when the Manager approved."
        : "The Director will be notified after Manager approval.",
      actorName: directorName,
      actorRole: "Director",
      informational: true,
      state: managerDone ? "complete" : "pending",
      receivedAt: record.managerApprovedAt,
      completedAt: record.managerApprovedAt,
    },
    {
      id: "finance",
      title: "Finance verifies and pays",
      description:
        "Finance verifies the receipts and processes the next payment run.",
      actorRole: "Finance team",
      state: financeDone ? "complete" : managerDone ? "current" : "pending",
      receivedAt: record.managerApprovedAt,
      completedAt: record.financeProcessedAt,
    },
    {
      id: "completed",
      title: "Claim completed",
      description: "Paid, archived and locked.",
      state: completed ? "complete" : "pending",
      receivedAt: record.financeProcessedAt,
      completedAt: completed ? record.updatedAt : undefined,
    },
  ];
  const waitingSince = record.managerApprovedAt ?? record.createdAt;
  const summaries: PaymentProgressSummary[] = [
    { label: "Waiting with", value: managerDone ? "Finance" : "Manager" },
    {
      label: "Waiting for",
      value: formatBusinessDuration(
        businessMinutesBetween(waitingSince, new Date()),
      ),
    },
  ];
  const run = nextClaimPaymentRun(record.claimDate);
  const targetMinutes = Math.max(
    1,
    businessMinutesBetween(record.createdAt, run),
  );
  return (
    <PaymentProgressTimeline
      deadlines={[
        {
          label: "Next payment run",
          dueAt: run,
          achievedAt: record.financeProcessedAt ?? null,
          startedAt: record.createdAt,
          targetBusinessMinutes: targetMinutes,
          note: "Claims are paid on the 15th and 30th. Weekend runs move to the next business day.",
        },
      ]}
      stages={stages}
      summaries={summaries}
      title="Approval progress"
      variant="approval"
    />
  );
}

function nextClaimPaymentRun(value: string) {
  const source = new Date(
    value.length === 10 ? `${value}T12:00:00+08:00` : value,
  );
  const run = new Date(source);
  run.setHours(17, 0, 0, 0);
  if (source.getDate() <= 15) {
    run.setDate(15);
  } else if (source.getDate() <= 30) {
    run.setDate(30);
  } else {
    run.setMonth(run.getMonth() + 1, 15);
  }
  while ([0, 6].includes(run.getDay())) run.setDate(run.getDate() + 1);
  return run.toISOString();
}

function roleLabel(role: ClaimRecord["requesterRole"]) {
  return role === "manager"
    ? "Manager"
    : role === "director"
      ? "Director"
      : role === "finance"
        ? "Finance"
        : "Staff";
}

function Value({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
