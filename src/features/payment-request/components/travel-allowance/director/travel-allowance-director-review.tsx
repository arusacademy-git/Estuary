"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  approveTravelAllowanceByDirector,
  fetchTravelAllowance,
  returnTravelAllowanceByDirector,
} from "@/data/payment-requests/travel-allowance/api";
import {
  notifyTravelAllowanceDirectorApproved,
  notifyTravelAllowanceReturned,
} from "@/features/payment-request/notifications/travel-allowance-notifications";
import {
  travelLineTotal,
  type TravelAllowanceRecord,
} from "@/domain/payment-requests/travel-allowance/types";
import { TravelAllowanceGroupedTable } from "../travel-allowance-grouped-table";
import { standardPaymentStatusLabel } from "@/domain/payment-requests/standard-payment-status";
import {
  betaAccounts,
  readBetaSession,
  type BetaAccount,
} from "@/lib/auth/beta-accounts";
import { PaymentProgressTimeline } from "@/features/payment-records/components/shared/payment-progress-timeline";
import {
  businessMinutesBetween,
  formatBusinessDuration,
} from "@/features/payment-records/components/shared/payment-progress-duration";
import type {
  PaymentProgressStage,
  PaymentProgressSummary,
} from "@/features/payment-records/components/shared/payment-progress-types";

import styles from "../travel-allowance-workflow.module.css";
import modalStyles from "@/features/payment-voucher/components/shared/payment-voucher-review-modal.module.css";

const baseHref = "/beta/director/payment-requests/travel-allowances";
function displayDate(value: string) {
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-MY");
}
function statusLabel(status: TravelAllowanceRecord["status"]) {
  return standardPaymentStatusLabel(status);
}

export function TravelAllowanceDirectorReview({
  requestId,
}: {
  requestId: string;
}) {
  const [account, setAccount] = useState<BetaAccount | null>(null);
  const [record, setRecord] = useState<TravelAllowanceRecord | null>(null);
  const [checked, setChecked] = useState(false);
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const session = readBetaSession();
    setAccount(session);
    if (!session || session.role !== "director") {
      setChecked(true);
      return;
    }
    fetchTravelAllowance(requestId)
      .then(setRecord)
      .catch((caught: unknown) =>
        setError(
          caught instanceof Error
            ? caught.message
            : "Request could not be loaded.",
        ),
      )
      .finally(() => setChecked(true));
  }, [requestId]);

  async function approve() {
    if (!record || !account) return;
    setError("");
    setSuccess("");
    setIsSaving(true);
    try {
      const updated = await approveTravelAllowanceByDirector(
        record.id,
        account.id,
      );
      notifyTravelAllowanceDirectorApproved(updated, account);
      setRecord(updated);
      setSuccess("The Travel Allowance was approved and forwarded to Finance.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The request could not be approved.",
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
      const updated = await returnTravelAllowanceByDirector(
        record.id,
        account.id,
        remarks,
      );
      notifyTravelAllowanceReturned(updated, account, "Director");
      setRecord(updated);
      setSuccess(
        "The Travel Allowance was returned to the requester for correction.",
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
  if (!account || account.role !== "director")
    return (
      <State
        title="Director access required"
        copy="Sign in using a Director account."
      />
    );
  if (!record)
    return (
      <State
        title="Travel Allowance not found"
        copy={error || "The request could not be found."}
      />
    );
  if (record.projectDirectorId !== account.id)
    return (
      <State
        title="Assigned to another Director"
        copy="You cannot approve this Travel Allowance."
      />
    );

  const canAct = record.status === "PENDING_DIRECTOR_APPROVAL";
  return (
    <main className={styles.page}>
      <div className={styles.back}>
        <Link href={baseHref}>← Back to Travel Allowances</Link>
      </div>
      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}
      {success && (
        <div className={styles.success} role="status">
          {success}
        </div>
      )}
      <div className={styles.detailLayout}>
        <section className={styles.detailMain}>
          <header className={styles.compactRequestHeader}>
            <p>
              <b>TA</b> Travel Allowance request
            </p>
            <h1>Request overview</h1>
            <span>
              Submitted on {displayDate(record.requestDate)} by{" "}
              {record.requesterName}
            </span>
          </header>
          <InfoSection title="Request details">
            <dl className={styles.infoGrid}>
              <Value label="Requester" value={record.requesterName} />
              <Value
                label="Requester role"
                value={
                  record.requesterRole === "manager"
                    ? "Operations Manager"
                    : "Staff"
                }
              />
              <Value
                label="Programme"
                value={record.lines[0]?.projectName ?? "—"}
              />
              <Value label="Contact" value={record.contact} />
              <Value
                label="Payment target"
                value={displayDate(record.paymentDueDate)}
              />
              <Value
                label="Supporting documents"
                value={String(record.supportingDocuments.length)}
              />
              <Value label="Remarks" value={record.remarks || "—"} />
            </dl>
          </InfoSection>
          <InfoSection
            title={`Request breakdown · ${record.lines.length} entries`}
          >
            <TravelAllowanceGroupedTable lines={record.lines} />
          </InfoSection>
          {(record.remarks || record.supportingDocuments.length > 0) && (
            <InfoSection title="Supporting Information">
              {record.remarks && (
                <p className={styles.longText}>{record.remarks}</p>
              )}
              <div className={styles.documents}>
                {record.supportingDocuments.map((document) => (
                  <a
                    download={document.fileName}
                    href={document.dataUrl}
                    key={document.id}
                  >
                    {document.fileName}
                  </a>
                ))}
              </div>
            </InfoSection>
          )}
        </section>
        <aside className={styles.rail}>
          <section className={styles.actionCard}>
            <p>Director action</p>
            <h2>{canAct ? "Approve or return" : "Action recorded"}</h2>
            {canAct ? (
              <>
                <span>
                  Approve this allowance for Finance verification, or return it
                  with correction notes.
                </span>
                <button
                  className={styles.primary}
                  disabled={isSaving}
                  type="button"
                  onClick={approve}
                >
                  Approve and forward to Finance →
                </button>
                <div className={styles.divider}>or return with notes</div>
                <label>
                  <span>Reason for returning</span>
                  <textarea
                    rows={4}
                    value={remarks}
                    onChange={(event) => setRemarks(event.target.value)}
                  />
                </label>
                <button
                  className={styles.returnButton}
                  disabled={isSaving || remarks.trim().length < 5}
                  type="button"
                  onClick={returnToRequester}
                >
                  Return to requester
                </button>
              </>
            ) : (
              <span>This request is now {statusLabel(record.status)}.</span>
            )}
          </section>
          <Progress record={record} />
        </aside>
      </div>
    </main>
  );
}

type ReviewModalProps = {
  record: TravelAllowanceRecord;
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
  onApprove: () => void;
  onOpenReject: () => void;
  onCancelReject: () => void;
  onRejectReasonChange: (value: string) => void;
  onReject: () => void;
};

export function TravelAllowanceReviewModal({
  record,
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
}: ReviewModalProps) {
  const [groupBy, setGroupBy] = useState<"project" | "date">("date");
  const dates = [
    ...new Set(record.lines.map((line) => line.travelDate)),
  ].sort();
  const projects = [
    ...new Set(record.lines.map((line) => line.projectName)),
  ].sort();
  const employees = [...new Set(record.lines.map((line) => line.employeeId))];
  const managerName =
    accountName(record.managerApproverId) ||
    (record.requesterRole === "manager" ? record.requesterName : "—");
  const directorName = accountName(record.projectDirectorId);
  const projectTotals = projects.map((project) => ({
    project,
    dates: [
      ...new Set(
        record.lines
          .filter((line) => line.projectName === project)
          .map((line) => line.travelDate),
      ),
    ].sort(),
    total: record.lines
      .filter((line) => line.projectName === project)
      .reduce((sum, line) => sum + travelLineTotal(line), 0),
  }));

  return (
    <div className={modalStyles.backdrop} role="presentation">
      <section aria-modal="true" className={modalStyles.modal} role="dialog">
        <header className={modalStyles.header}>
          <span
            className={`${modalStyles.typeTile} ${modalStyles.travelAllowanceTile}`}
          >
            TA
          </span>
          <div className={modalStyles.titleBlock}>
            <div>
              <h2>{record.requestNumber}</h2>
              <span className={modalStyles.statusBadge}>
                Pending Director approval
              </span>
            </div>
            <p>
              Travel Allowance · {dates.length} travel{" "}
              {dates.length === 1 ? "date" : "dates"} ·{" "}
              {projects.length === 1
                ? projects[0]
                : `${projects.length} projects`}{" "}
              · Submitted by {record.requesterName},{" "}
              {reviewDate(record.requestDate)}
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
                  <span>Reference {record.requestNumber}</span>
                </div>
                <dl className={modalStyles.detailGrid}>
                  <div>
                    <dt>Request date</dt>
                    <dd>{reviewDate(record.requestDate)}</dd>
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
                    <dt>Travel dates</dt>
                    <dd>{travelDateSummary(dates)}</dd>
                  </div>
                  <div>
                    <dt>Project</dt>
                    <dd>
                      {projects.length === 1
                        ? projects[0]
                        : `${projects.length} projects (see below)`}
                    </dd>
                  </div>
                  <div>
                    <dt>Payment target</dt>
                    <dd>{reviewDate(record.paymentDueDate)}</dd>
                  </div>
                  <div>
                    <dt>Staff</dt>
                    <dd>
                      {employees.length}{" "}
                      {employees.length === 1 ? "employee" : "employees"}
                    </dd>
                  </div>
                  <div>
                    <dt>Manager</dt>
                    <dd>{managerName}</dd>
                  </div>
                  <div>
                    <dt>Director</dt>
                    <dd>{directorName}</dd>
                  </div>
                </dl>
                {projects.length > 1 && (
                  <div className={modalStyles.projectSummary}>
                    <span>Charged to {projects.length} projects</span>
                    {projectTotals.map((item) => (
                      <div key={item.project}>
                        <strong>{item.project}</strong>
                        <small>{item.dates.map(shortDate).join(", ")}</small>
                        <b>{money(item.total)}</b>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className={modalStyles.section}>
                <div className={modalStyles.sectionHeading}>
                  <div>
                    <h3>Travel dates and staff</h3>
                    <span>
                      {dates.length} dates · {record.lines.length} entries ·{" "}
                      {projects.length}{" "}
                      {projects.length === 1 ? "project" : "projects"}
                    </span>
                  </div>
                  {projects.length > 1 && (
                    <div
                      className={modalStyles.groupingToggle}
                      aria-label="Group travel entries"
                    >
                      <button
                        data-active={groupBy === "project" || undefined}
                        onClick={() => setGroupBy("project")}
                        type="button"
                      >
                        By project
                      </button>
                      <button
                        data-active={groupBy === "date" || undefined}
                        onClick={() => setGroupBy("date")}
                        type="button"
                      >
                        By date
                      </button>
                    </div>
                  )}
                </div>
                <TravelAllowanceGroupedTable
                  groupBy={groupBy}
                  lines={record.lines}
                />
              </section>

              {record.supportingDocuments.length > 0 && (
                <section className={modalStyles.section}>
                  <div className={modalStyles.sectionHeading}>
                    <h3>Supporting documents</h3>
                    <span>Attached by the requester</span>
                  </div>
                  <div className={modalStyles.documentList}>
                    {record.supportingDocuments.map((document) => (
                      <a
                        download={document.fileName}
                        href={document.dataUrl}
                        key={document.id}
                      >
                        {document.fileName}
                      </a>
                    ))}
                  </div>
                </section>
              )}
            </article>

            <aside className={modalStyles.rail}>
              <section className={modalStyles.actionCard}>
                <p>Director action</p>
                <h3>{rejectOpen ? "Return or reject" : "Approve or reject"}</h3>
                <span>
                  {rejectOpen
                    ? "Explain what needs correction. The requester will see these remarks."
                    : "Check the travel dates, staff, projects and meals. Approval sends this request to Finance."}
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
                          onRejectReasonChange(event.target.value)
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
              <TravelAllowanceApprovalTracker record={record} />
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}

function TravelAllowanceApprovalTracker({
  record,
}: {
  record: TravelAllowanceRecord;
}) {
  const managerName =
    accountName(record.managerApproverId) || record.requesterName;
  const directorName = accountName(record.projectDirectorId);
  const managerDone =
    record.requesterRole === "manager" || Boolean(record.managerReviewedAt);
  const directorDone = Boolean(record.directorReviewedAt);
  const financeDone = Boolean(
    record.financeVerifiedAt || record.financePaymentDate,
  );
  const complete = record.status === "COMPLETED";
  const returned = record.status === "RETURNED_TO_STAFF";
  const stages: PaymentProgressStage[] = [
    {
      id: "submission",
      title: "Travel Allowance submitted",
      description: `Submitted ${new Set(record.lines.map((line) => line.travelDate)).size} travel dates for ${new Set(record.lines.map((line) => line.employeeId)).size} staff.`,
      actorName: record.requesterName,
      actorRole: record.requesterRole === "manager" ? "Manager" : "Staff",
      state: "complete",
      receivedAt: record.createdAt,
      completedAt: record.createdAt,
    },
    {
      id: "manager",
      title:
        record.requesterRole === "manager"
          ? "Manager recorded (for info)"
          : "Manager review",
      description:
        record.requesterRole === "manager"
          ? "The Manager submitted this request. No additional action is needed."
          : managerDone
            ? "Reviewed and sent to the Director."
            : "Waiting for Manager review.",
      actorName: managerName,
      actorRole: "Manager",
      informational: record.requesterRole === "manager",
      state:
        returned && !managerDone
          ? "returned"
          : managerDone
            ? "complete"
            : record.status === "PENDING_MANAGER_REVIEW"
              ? "current"
              : "pending",
      receivedAt: record.createdAt,
      completedAt:
        record.requesterRole === "manager"
          ? record.createdAt
          : record.managerReviewedAt,
    },
    {
      id: "director",
      title: "Director approval",
      description: directorDone
        ? "Approved and sent to Finance."
        : "Waiting for review and approval.",
      actorName: directorName,
      actorRole: "Director",
      state:
        returned && managerDone
          ? "returned"
          : directorDone
            ? "complete"
            : record.status === "PENDING_DIRECTOR_APPROVAL"
              ? "current"
              : "pending",
      receivedAt: record.managerReviewedAt ?? record.createdAt,
      completedAt: record.directorReviewedAt,
    },
    {
      id: "finance",
      title: "Finance pays the allowance",
      description: "Paid before the first travel date.",
      actorRole: "Finance team",
      state: financeDone
        ? "complete"
        : directorDone || record.status === "PENDING_FINANCE_VERIFICATION"
          ? "current"
          : "pending",
      receivedAt: record.directorReviewedAt,
      completedAt: record.financePaymentDate ?? record.financeVerifiedAt,
    },
    {
      id: "completed",
      title: "Travel Allowance completed",
      description: "Archived and locked.",
      state: complete ? "complete" : "pending",
      receivedAt: record.financePaymentDate ?? record.financeVerifiedAt,
      completedAt: complete ? record.updatedAt : undefined,
    },
  ];
  const waitingSince =
    record.directorReviewedAt ?? record.managerReviewedAt ?? record.createdAt;
  const summaries: PaymentProgressSummary[] = [
    { label: "Waiting with", value: directorDone ? "Finance" : "Director" },
    {
      label: "Waiting for",
      value: formatBusinessDuration(
        businessMinutesBetween(waitingSince, new Date()),
      ),
    },
  ];
  const dueAt =
    record.paymentDueDate.length === 10
      ? `${record.paymentDueDate}T17:00:00+08:00`
      : record.paymentDueDate;

  return (
    <PaymentProgressTimeline
      deadlines={[
        {
          label: "Pay by",
          dueAt,
          achievedAt: record.financePaymentDate ?? null,
          startedAt: record.createdAt,
          startedBy: record.requesterName.split(" ")[0],
          targetBusinessMinutes: 24 * 60,
        },
      ]}
      stages={stages}
      summaries={summaries}
      title="Approval progress"
      variant="approval"
    />
  );
}

function accountName(id?: string) {
  return betaAccounts.find((account) => account.id === id)?.name ?? id ?? "";
}

function reviewDate(value: string) {
  const parsed = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-MY", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
}

function shortDate(value: string) {
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-MY", { day: "2-digit", month: "short" });
}

function travelDateSummary(dates: string[]) {
  if (dates.length === 0) return "—";
  if (dates.length <= 2) return dates.map(reviewDate).join(", ");
  return `${reviewDate(dates[0])} – ${reviewDate(dates.at(-1)!)} (${dates.length} dates)`;
}

function money(value: number) {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(value);
}

function Progress({ record }: { record: TravelAllowanceRecord }) {
  const steps =
    record.requesterRole === "manager"
      ? [
        "Request Submitted by Manager",
        "Director Review",
        "Finance Verification",
        "Completed",
      ]
      : [
        "Request Submitted",
        "Manager Review",
        "Director Review",
        "Finance Verification",
        "Completed",
      ];
  const active =
    record.status === "PENDING_MANAGER_REVIEW"
      ? 2
      : record.status === "PENDING_DIRECTOR_APPROVAL"
        ? record.requesterRole === "manager"
          ? 2
          : 3
        : record.status === "PENDING_FINANCE_VERIFICATION"
          ? record.requesterRole === "manager"
            ? 3
            : 4
          : record.status === "COMPLETED"
            ? steps.length
            : Math.min(2, steps.length);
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
function InfoSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className={styles.infoSection}>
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
function State({ title, copy }: { title: string; copy: string }) {
  return (
    <main className={styles.state}>
      <h1>{title}</h1>
      <p>{copy}</p>
      <Link href={baseHref}>Back to Travel Allowances</Link>
    </main>
  );
}
