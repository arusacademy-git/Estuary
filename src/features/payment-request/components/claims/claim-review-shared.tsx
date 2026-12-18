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
  elapsedMinutesBetween,
  formatElapsedDuration,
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
          {projects.length > 0 && <Value label="Project" value={projects.join(", ")} />}
          <Value label="Contact" value={record.requesterContact} />
          {record.managerApproverId && <Value label="Manager (notified)" value={managerName} />}
          <Value label="Director (payment approval)" value={directorName} />
          <Value
            label="Next payment run"
            value={claimDate(record.paymentRunAt ?? "")}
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
                {projects.length > 0 && <th>Project</th>}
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
                  <td>
                    {line.accountType || "—"}
                    {record.claimType === "INTERNET_COMMUTE" && (
                      <small>{line.internetCommuteKind === "COMMUTE" ? "Commute" : "Internet"}</small>
                    )}
                  </td>
                  {projects.length > 0 && (
                    <td>
                      {line.division || "—"}
                      <small>Sub-project: {line.projectSubCode || "—"}</small>
                    </td>
                  )}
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
  return <ClaimApprovalTracker record={record} />;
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
  error,
  previousDisabled,
  nextDisabled,
  onClose,
  onPrevious,
  onNext,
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
                {standardPaymentStatusLabel(record.status)}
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
                  {projects.length > 0 && (
                    <div>
                      <dt>Project</dt>
                      <dd>{projects.join(", ")}</dd>
                    </div>
                  )}
                  <div>
                    <dt>Contact</dt>
                    <dd>{record.requesterContact}</dd>
                  </div>
                  {record.managerApproverId && (
                    <div>
                      <dt>Manager (notified)</dt>
                      <dd>{managerName}</dd>
                    </div>
                  )}
                  <div>
                    <dt>Director (payment approval)</dt>
                    <dd>{directorName}</dd>
                  </div>
                  <div>
                    <dt>Next payment run</dt>
                    <dd>{claimDate(record.paymentRunAt ?? "")}</dd>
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
                        {projects.length > 0 && <th>Project</th>}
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
                          <td>
                            {line.accountType || "—"}
                            {record.claimType === "INTERNET_COMMUTE" && (
                              <small>{line.internetCommuteKind === "COMMUTE" ? "Commute" : "Internet"}</small>
                            )}
                          </td>
                          {projects.length > 0 && (
                            <td>
                              {line.division || "—"}
                              <small>
                                Sub-project: {line.projectSubCode || "—"}
                              </small>
                            </td>
                          )}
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
              <section className={modalStyles.actionCard}>
                <p>
                  {mode === "manager"
                    ? "Manager � for information"
                    : "Director � payment approval"}
                </p>
                <h3>For information only</h3>
                <span>
                  Finance verifies and processes this Claim. The Director
                  approves the processed payment through the existing Slack
                  flow. No Manager approval or rejection is required.
                </span>
                {error && <p className={modalStyles.error}>{error}</p>}
              </section>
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
  const financeDone =
    Boolean(record.financeProcessedAt) &&
    !["PENDING_FINANCE_VERIFICATION", "APPROVED_FOR_PAYMENT"].includes(
      record.status,
    );
  const completed = record.status === "COMPLETED";
  const returned = record.status === "RETURNED_TO_CLAIMANT";
  const stages: PaymentProgressStage[] = ([
    {
      id: "submission",
      title: "Claim submitted",
      description: `Submitted ${record.lines.length} ${record.claimType === "MILEAGE" ? "journeys" : "expense entries"}.`,
      actorName: record.requesterName,
      actorRole: roleLabel(record.requesterRole),
      state: "complete",
      receivedAt: record.createdAt,
      completedAt: record.createdAt,
    },
    {
      id: "manager-info",
      title: "Manager notified (for info)",
      description: "No Manager approval or rejection is required.",
      actorName: managerName,
      actorRole: "Manager",
      informational: true,
      state: "complete",
      receivedAt: record.createdAt,
      completedAt: record.createdAt,
    },
    {
      id: "finance",
      title: "Finance verifies and pays",
      description:
        "Finance verifies the receipts and processes the next payment run.",
      actorRole: "Finance team",
      state: financeDone ? "complete" : returned ? "returned" : "current",
      receivedAt: record.createdAt,
      completedAt: record.financeProcessedAt,
    },
    {
      id: "bank-approval",
      title: "Director payment approval",
      description:
        "The Director approves the processed payment or returns it to Finance through the existing Slack flow.",
      actorName: directorName,
      actorRole: "Director",
      state: record.bankApprovedAt
        ? "complete"
        : record.status === "PAYMENT_PROCESSED"
          ? "current"
          : "pending",
      completedAt: record.bankApprovedAt,
    },
    {
      id: "proof",
      title: "Finance proof upload / close",
      description:
        "Finance uploads the receipt after bank approval and closes the Claim.",
      actorRole: "Finance team",
      state: record.financeProofUploadedAt
        ? "complete"
        : record.status === "APPROVED_IN_BANK"
          ? "current"
          : "pending",
      receivedAt: record.bankApprovedAt,
      completedAt: record.financeProofUploadedAt,
    },
    {
      id: "completed",
      title: "Claim completed",
      description: "Paid, archived and locked.",
      state: completed ? "complete" : "pending",
      receivedAt: record.financeProofUploadedAt,
      completedAt: completed
        ? (record.financeProofUploadedAt ?? record.updatedAt)
        : undefined,
    },
  ] satisfies PaymentProgressStage[]).filter(
    (stage) => stage.id !== "manager-info" || Boolean(record.managerApproverId || record.managerApproverIds?.length),
  );
  // Closed historical records may predate the transition timestamps. Show the
  // final state without fabricating dates, actors, or a still-pending action.
  if (completed) {
    for (const stage of stages) {
      if (stage.state !== "complete") {
        stage.state = "complete";
        stage.receivedAt = undefined;
        stage.description = stage.informational
          ? "Historical notification timestamp is not recorded. No action is required."
          : "The Claim is completed. This historical stage timestamp is not recorded.";
        stage.badge = "Timestamp not recorded";
      }
    }
  }
  if (returned || record.status === "PAYMENT_REJECTED") {
    stages.push({
      id: "claimant-response",
      title: returned ? "Correct and resubmit Claim" : "Claim rejected",
      description:
        record.returnRemarks ?? "Review the decision recorded for this Claim.",
      actorName: record.requesterName,
      actorRole: roleLabel(record.requesterRole),
      state: returned ? "current" : "returned",
      receivedAt: record.returnedAt,
    });
  }
  const waitingSince =
    record.status === "PAYMENT_PROCESSED"
      ? (record.financeProcessedAt ?? record.createdAt)
      : record.createdAt;
  const summaries: PaymentProgressSummary[] = [
    {
      label: "Waiting with",
      value:
        record.status === "PAYMENT_PROCESSED"
          ? "Director (bank approval)"
          : returned
            ? "Requester"
            : "Finance",
    },
    {
      label: "Waiting for",
      value: formatElapsedDuration(
        elapsedMinutesBetween(waitingSince, new Date()),
      ),
    },
  ];
  const run = record.paymentRunAt ?? "";
  const targetMinutes = Math.max(
    1,
    elapsedMinutesBetween(record.createdAt, run),
  );
  return (
    <PaymentProgressTimeline
      deadlines={
        !completed && run
          ? [
            {
              label: "Next payment run",
              dueAt: run,
              achievedAt: record.bankApprovedAt ?? null,
              startedAt: record.createdAt,
              targetMinutes: targetMinutes,
              note:
                record.paymentRunCalendarWarning ??
                "Runs are on the 15th and 30th (February: month-end). Weekends and public holidays do not shift the run dates.",
            },
          ]
          : []
      }
      stages={stages}
      summaries={
        completed
          ? [
            { label: "Current status", value: "Completed" },
            {
              label: "Total lifecycle time",
              value: formatElapsedDuration(
                elapsedMinutesBetween(
                  record.createdAt,
                  record.financeProofUploadedAt ?? record.updatedAt,
                ),
              ),
            },
          ]
          : record.paymentRunCalendarWarning
            ? [
              ...summaries,
              { label: "Calendar", value: record.paymentRunCalendarWarning },
            ]
            : summaries
      }
      title="Payment progress"
      variant="approval"
    />
  );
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
