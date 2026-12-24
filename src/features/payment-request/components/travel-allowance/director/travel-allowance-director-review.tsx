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
import type { TravelAllowanceRecord } from "@/domain/payment-requests/travel-allowance/types";
import { TravelAllowanceGroupedTable } from "../travel-allowance-grouped-table";
import { TravelAllowanceReviewDetails } from "../shared/travel-allowance-review-details";
import { standardPaymentStatusLabel } from "@/domain/payment-requests/standard-payment-status";
import { betaAccounts, readBetaSession } from "@/lib/auth/beta-accounts";
import { PaymentProgressTimeline } from "@/features/payment-records/components/shared/payment-progress-timeline";
import {
  elapsedMinutesBetween,
  formatElapsedDuration,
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

export function travelAllowanceBankStatus(
  status: string,
): { title: string; copy: string } | null {
  if (["REJECTED", "RETURNED_TO_STAFF"].includes(status))
    return {
      title: "Rejected and closed",
      copy: "Rejected requests cannot be amended. The requester must submit a new form if payment is still needed.",
    };
  if (status === "PAYMENT_PROCESSED")
    return {
      title: "Awaiting bank approval via Slack",
      copy: "Finance has processed this Travel Allowance. The assigned Director records the bank decision using the payment-list buttons in Slack.",
    };
  if (status === "APPROVED_IN_BANK")
    return {
      title: "Approved in bank",
      copy: "The bank decision has been recorded. Finance can continue with transaction proof and payment completion.",
    };
  if (status === "TRANSACTION_PROOF_UPLOADED")
    return {
      title: "Payment proof uploaded",
      copy: "Finance has uploaded proof of payment. Follow the progress below for completion.",
    };
  if (["COMPLETED", "PAID", "ARCHIVED"].includes(status))
    return {
      title: "Completed",
      copy: "The Travel Allowance payment is completed.",
    };
  if (
    [
      "PENDING_FINANCE_VERIFICATION",
      "PENDING_FINANCE_PROCESSING",
      "PENDING_FINANCE_REVIEW",
      "PENDING_FINANCE_PAYMENT",
      "APPROVED_FOR_PAYMENT",
    ].includes(status)
  )
    return {
      title: "With Finance",
      copy: "Follow the payment progress below. Bank decisions are recorded through the Slack payment list after Finance processes the allowance.",
    };
  return null;
}

export function TravelAllowanceDirectorReview({
  requestId,
}: {
  requestId: string;
}) {
  const [account] = useState(() => readBetaSession());
  const [record, setRecord] = useState<TravelAllowanceRecord | null>(null);
  const [checked, setChecked] = useState(false);
  const [remarks, setRemarks] = useState("");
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
        const value = await fetchTravelAllowance(requestId);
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
              : "Travel Allowance could not be refreshed.",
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
        "The Travel Allowance was rejected and closed. The requester must submit a new form.",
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

  const bankStatus = travelAllowanceBankStatus(record.status);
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
            {bankStatus && (
              <>
                <h2>{bankStatus.title}</h2>
                <span>{bankStatus.copy}</span>
                <span>
                  Status updates automatically after the Slack decision is
                  recorded.
                </span>
              </>
            )}
            {canAct ? (
              <>
                <span>
                  Approve this allowance for Finance verification, or return it
                  with a rejection reason.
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
                  <span>Reason for rejection</span>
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
                  Reject request
                </button>
              </>
            ) : (
              !bankStatus && (
                <span>This request is now {statusLabel(record.status)}.</span>
              )
            )}
          </section>
          <Progress record={record} />
        </aside>
      </div>
    </main>
  );
}

type ReviewModalProps = {
  readOnly?: boolean;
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
  readOnly = false,
  onClose,
  onPrevious,
  onNext,
  onApprove,
  onOpenReject,
  onCancelReject,
  onRejectReasonChange,
  onReject,
}: ReviewModalProps) {
  const bankStatus = travelAllowanceBankStatus(record.status);
  const dates = [
    ...new Set(record.lines.map((line) => line.travelDate)),
  ].sort();
  const projects = [
    ...new Set(record.lines.map((line) => line.projectName)),
  ].sort();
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
                {statusLabel(record.status)}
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
            <TravelAllowanceReviewDetails record={record} />

            <aside className={modalStyles.rail}>
              {bankStatus && (
                <section className={modalStyles.actionCard}>
                  <p>Payment status</p>
                  <h3>{bankStatus.title}</h3>
                  <span>{bankStatus.copy}</span>
                  <span>
                    Status updates automatically after the Slack decision is
                    recorded.
                  </span>
                  {error && <p className={modalStyles.error}>{error}</p>}
                </section>
              )}
              {!readOnly &&
                !bankStatus &&
                record.status === "PENDING_DIRECTOR_APPROVAL" && (
                  <section className={modalStyles.actionCard}>
                    <p>Director action</p>
                    <h3>
                      {rejectOpen ? "Reject request" : "Approve or reject"}
                    </h3>
                    <span>
                      {rejectOpen
                        ? "Rejection closes this request. Give a reason for the audit record."
                        : "Check the travel dates, staff, projects and meals. Approval sends this request to Finance."}
                    </span>
                    {rejectOpen ? (
                      <div className={modalStyles.rejectPanel}>
                        <label>
                          <span>Reason for rejection *</span>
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
                          disabled={saving || rejectReason.trim().length < 5}
                          onClick={onReject}
                          type="button"
                        >
                          Confirm rejection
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
                          Reject request
                        </button>
                      </>
                    )}
                    {error && <p className={modalStyles.error}>{error}</p>}
                  </section>
                )}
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
  const managerDone = true;
  const directorDone = Boolean(record.directorReviewedAt);
  const financeDone = Boolean(
    record.financeVerifiedAt || record.financePaymentDate,
  );
  const complete = record.status === "COMPLETED";
  const returned = ["REJECTED", "RETURNED_TO_STAFF"].includes(record.status);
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
      title: "Manager recorded (for info)",
      description:
        "The Manager can refer to team activity. No approval is required.",
      actorName: managerName,
      actorRole: "Manager",
      informational: true,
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
      title: "Finance processes the allowance",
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
      id: "bank",
      title: "Director bank approval",
      description:
        "The assigned Director records approval in bank or returns payment to Finance using the Slack payment-list buttons.",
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
      title: "Finance uploads transaction proof",
      description:
        "Upload proof after bank approval, then close the payment record.",
      actorRole: "Finance team",
      state: record.financeTransactionProof
        ? "complete"
        : record.status === "APPROVED_IN_BANK" ||
          record.status === "TRANSACTION_PROOF_UPLOADED"
          ? "current"
          : "pending",
      receivedAt: record.bankApprovedAt,
      completedAt: record.financeVerifiedAt,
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
    {
      label: "Waiting with",
      value:
        record.status === "PAYMENT_PROCESSED"
          ? "Director (bank approval via Slack)"
          : directorDone
            ? "Finance"
            : "Director",
    },
    {
      label: "Waiting for",
      value: formatElapsedDuration(
        elapsedMinutesBetween(waitingSince, new Date()),
      ),
    },
  ];
  const dueAt =
    record.paymentDueAt ??
    (record.paymentDueDate.length === 10
      ? `${record.paymentDueDate}T17:00:00+08:00`
      : record.paymentDueDate);

  return (
    <PaymentProgressTimeline
      deadlines={[
        {
          label: "Pay by",
          dueAt,
          achievedAt: record.paymentMadeAt ?? null,
          startedAt: record.createdAt,
          startedBy: record.requesterName.split(" ")[0],
          note:
            record.paymentCalendarWarning ??
            "Payment made by the calendar day before the earliest travel date; weekends and public holidays are included.",
        },
      ]}
      stages={stages.filter((stage) => stage.id !== "manager")}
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
