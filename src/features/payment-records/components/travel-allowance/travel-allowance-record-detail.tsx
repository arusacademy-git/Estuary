"use client";

import Link from "next/link";
import Image from "next/image";
import completed from "../invoice-payment/invoice-payment-records.module.css";
import stateStyles from "../shared/my-request-action.module.css";
import { useEffect, useState } from "react";

import { fetchTravelAllowance } from "@/data/payment-requests/travel-allowance/api";
import {
  TRAVEL_MEAL_RATES,
  travelLineTotal,
} from "@/domain/payment-requests/travel-allowance/types";
import type {
  TravelAllowanceRecord,
  TravelAllowanceLine,
} from "@/domain/payment-requests/travel-allowance/types";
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

import styles from "./travel-allowance-records.module.css";

function money(value: number) {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(value);
}
function date(value?: string) {
  if (!value) return "Not recorded";
  const parsed = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-MY", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kuala_Lumpur",
      });
}
function canView(record: TravelAllowanceRecord, account: BetaAccount) {
  if (account.role === "staff")
    return (
      record.requesterId === account.id ||
      record.lines.some((line) => line.employeeId === account.id)
    );
  if (account.role === "manager")
    return (
      record.managerApproverId === account.id ||
      record.requesterId === account.id
    );
  if (account.role === "director")
    return record.projectDirectorId === account.id;
  return account.role === "finance";
}

export function TravelAllowanceRecordDetail({
  requestId,
  embedded = false,
  onClose,
}: {
  requestId: string;
  embedded?: boolean;
  onClose?: () => void;
}) {
  const [account] = useState<BetaAccount | null>(() => readBetaSession());
  const [record, setRecord] = useState<TravelAllowanceRecord | null>(null);
  const [checked, setChecked] = useState(() => !account);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!account) return;

    let cancelled = false;

    fetchTravelAllowance(requestId)
      .then((value) => {
        if (!cancelled) setRecord(value);
      })
      .catch(
        (caught: unknown) =>
          !cancelled &&
          setError(
            caught instanceof Error
              ? caught.message
              : "The record could not be loaded.",
          ),
      )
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
        title="Loading Travel Allowance"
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
        onClose={onClose}
        title="Travel Allowance not found"
        copy={error || "The record could not be found in the database."}
      />
    );
  if (!canView(record, account))
    return (
      <State
        onClose={onClose}
        title="Record access required"
        copy="This Travel Allowance is not available to your account."
      />
    );

  if (record.status === "COMPLETED")
    return (
      <CompletedTravelAllowanceDetails
        record={record}
        embedded={embedded}
        onClose={onClose}
      />
    );
  const manager = record.managerApproverId
    ? (getBetaAccount(record.managerApproverId)?.name ??
      record.managerApproverId)
    : "Skipped";
  const director =
    getBetaAccount(record.projectDirectorId)?.name ?? record.projectDirectorId;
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
    record.status === "RETURNED_TO_STAFF" && record.requesterId === account.id;
  const formHref = `/api/v1/payment-requests/travel-allowance/${encodeURIComponent(record.id)}/form`;

  return (
    <main
      className={`${completed.completedPage} ${completed.activeShell} ${embedded ? completed.completedEmbedded : ""}`}
    >
      <TravelHeader record={record} onClose={onClose} />
      <div className={completed.completedBody}>
        <div className={completed.activeLayout}>
          <section
            className={`${styles.detailMain} ${completed.activeContent}`}
          >
            <Section title="Request Overview">
              <dl className={styles.detailGrid}>
                <Value label="Request date" value={date(record.requestDate)} />
                <Value label="Submitted by" value={record.requesterName} />
                <Value
                  label="Request path"
                  value={
                    record.requesterRole === "manager"
                      ? "Manager on behalf of Staff"
                      : "Staff self-request"
                  }
                />
                <Value label="Manager" value={manager} />
                <Value label="Project Director" value={director} />
                <Value
                  label="Payment target"
                  value={date(record.paymentDueDate)}
                />
              </dl>
            </Section>
            <Section title="TA Form">
              <div className={styles.taFormCard}>
                <span className={styles.taFormIcon} aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                  >
                    <path d="M14 2.75H6.75A1.75 1.75 0 0 0 5 4.5v15A1.75 1.75 0 0 0 6.75 21h10.5A1.75 1.75 0 0 0 19 19.5V7.75L14 2.75Z" />
                    <path d="M14 2.75v5h5M8.5 13h7M8.5 16.5h7" />
                  </svg>
                </span>
                <div className={styles.taFormCopy}>
                  <strong>Travel Allowance Form (PDF)</strong>
                  <span>Generated automatically upon Director approval</span>
                </div>
                <div className={styles.taFormActions}>
                  <a href={formHref} target="_blank" rel="noreferrer">
                    Preview TA Form
                  </a>
                  <a href={`${formHref}?download=1`}>Download TA Form (PDF)</a>
                </div>
              </div>
            </Section>
            <Section title="Travel Entries">
              <TravelEmployeeTable lines={record.lines} />
            </Section>
            {record.financePaymentReference && (
              <Section title="Finance Payment">
                <dl className={styles.detailGrid}>
                  <Value
                    label="Payment date"
                    value={date(record.financePaymentDate)}
                  />
                  <Value
                    label="Payment reference"
                    value={record.financePaymentReference}
                  />
                  <Value
                    label="Finance remarks"
                    value={record.financeRemarks ?? "None"}
                  />
                </dl>
              </Section>
            )}
            <Section title="Supporting Documents">
              <div className={styles.documents}>
                {record.supportingDocuments.length ? (
                  record.supportingDocuments.map((document) => (
                    <a
                      download={document.fileName}
                      href={document.dataUrl}
                      key={document.id}
                    >
                      {document.fileName}
                    </a>
                  ))
                ) : (
                  <p>No supporting documents.</p>
                )}
              </div>
            </Section>
          </section>
          <aside className={styles.detailRail}>
            <PaymentRecordActionCard
              account={account}
              directorApproverId={record.projectDirectorId}
              managerApproverId={record.managerApproverId}
              paymentType="TA"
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
                  Please review and update the meals, amounts, or justification
                  notes before resubmitting.
                </p>
                {canCorrect && (
                  <Link
                    className={styles.returnNoticeAction}
                    href={`/beta/payment-requests/travel-allowance/${record.id}/edit`}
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

function Progress({
  record,
  manager,
  director,
  beforeSummaries,
}: {
  record: TravelAllowanceRecord;
  manager: string;
  director: string;
  beforeSummaries?: React.ReactNode;
}) {
  const detailRecord = record as TravelRecordDetails;
  const managerPath = record.requesterRole === "staff";
  const directorReturned =
    record.status === "RETURNED_TO_STAFF" && Boolean(record.directorReturnedAt);
  const financeReturned =
    record.status === "RETURNED_TO_STAFF" && Boolean(record.financeReturnedAt);
  const proofUploaded =
    Boolean(record.financeTransactionProof) ||
    ["TRANSACTION_PROOF_UPLOADED", "COMPLETED"].includes(record.status);
  const completed = record.status === "COMPLETED";
  const financeName = record.financeVerifiedById
    ? (getBetaAccount(record.financeVerifiedById)?.name ??
      record.financeVerifiedById)
    : "Finance";
  const stages: PaymentProgressStage[] = [
    {
      id: "submission",
      kind: "submission",
      title: managerPath ? "Request submitted" : "Manager request submitted",
      description: managerPath
        ? "Staff submitted the Travel Allowance directly for Director approval."
        : "The Manager submitted the Travel Allowance directly for Director review.",
      actorName: record.requesterName,
      actorRole: managerPath ? "Staff" : "Manager",
      state: "complete",
      receivedAt: record.createdAt,
      completedAt: record.createdAt,
    },
  ];

  if (managerPath) {
    stages.push({
      id: "manager-review",
      kind: "approval",
      title: "Manager recorded (for info)",
      description:
        "The Manager can refer to team activity. No approval is required.",
      informational: true,
      actorName: manager,
      actorRole: "Manager",
      state: "complete",
      receivedAt: record.createdAt,
      completedAt: record.managerReturnedAt ?? record.managerReviewedAt,
    });
  }

  stages.push(
    {
      id: "director-review",
      kind: "approval",
      title: "Director review",
      description: directorReturned
        ? "The Director returned this allowance for correction."
        : record.directorReviewedAt
          ? "The Director reviewed and approved the allowance."
          : "The request goes directly to the Director after submission.",
      actorName: director,
      actorRole: "Director",
      state: directorReturned
        ? "returned"
        : record.status === "PENDING_DIRECTOR_APPROVAL"
          ? "current"
          : record.directorReviewedAt
            ? "complete"
            : "pending",
      receivedAt: record.createdAt,
      completedAt: record.directorReturnedAt ?? record.directorReviewedAt,
    },
    {
      id: "finance-verification",
      kind: "processing",
      title: "Finance verification and payment",
      description: financeReturned
        ? "Finance returned this allowance for correction."
        : record.financeVerifiedAt
          ? "Finance verified the allowance and recorded its payment."
          : "Finance verifies the allowance and records payment details.",
      actorName: financeName,
      actorRole: "Finance",
      state: financeReturned
        ? "returned"
        : record.status === "PENDING_FINANCE_VERIFICATION"
          ? "current"
          : record.financePaymentDate
            ? "complete"
            : "pending",
      receivedAt: record.directorReviewedAt,
      completedAt:
        record.financeReturnedAt ??
        detailRecord.financeProcessedAt ??
        record.financeVerifiedAt,
    },
    {
      id: "bank-approval",
      kind: "approval",
      title: "Director bank approval",
      description:
        "The Director confirms bank approval or returns the payment to Finance.",
      actorName: director,
      actorRole: "Director",
      state: record.bankApprovedAt
        ? "complete"
        : record.status === "PAYMENT_PROCESSED"
          ? "current"
          : "pending",
      completedAt: record.bankApprovedAt,
    },
    {
      id: "transaction-proof",
      kind: "payment",
      title: "Payment transaction proof uploaded",
      description: proofUploaded
        ? "Finance uploaded the payment transaction proof for the requester."
        : "Finance uploads transaction proof after verifying the payment.",
      actorName: financeName,
      actorRole: "Finance",
      state: proofUploaded
        ? "complete"
        : record.status === "APPROVED_IN_BANK"
          ? "current"
          : "pending",
      receivedAt: record.bankApprovedAt,
      completedAt:
        detailRecord.financeProofUploadedAt ??
        (record.status === "TRANSACTION_PROOF_UPLOADED"
          ? record.updatedAt
          : undefined),
    },
    {
      id: "completed",
      kind: "completion",
      title: "Travel Allowance completed",
      description: completed
        ? record.financePaymentReference
          ? `Payment completed under reference ${record.financePaymentReference}.`
          : "Payment completed and the request was closed."
        : "The request closes after Finance records transaction proof.",
      state: completed ? "complete" : "pending",
      receivedAt:
        record.status === "TRANSACTION_PROOF_UPLOADED"
          ? record.updatedAt
          : null,
      completedAt: completed ? record.updatedAt : null,
    },
  );

  if (completed)
    for (const stage of stages)
      if (stage.state !== "complete") {
        stage.state = "complete";
        stage.receivedAt = undefined;
        stage.description =
          "The record is completed. This historical stage timestamp is not recorded.";
        stage.badge = "Timestamp not recorded";
      }
  if (record.status === "RETURNED_TO_STAFF") {
    const returnedAt =
      record.financeReturnedAt ??
      record.directorReturnedAt ??
      record.managerReturnedAt;
    const returnedIndex = stages.findIndex(
      (stage) => stage.state === "returned",
    );
    stages.splice(returnedIndex >= 0 ? returnedIndex + 1 : 1, 0, {
      id: "requester-correction",
      kind: "correction",
      title: "Correct and resubmit Travel Allowance",
      description:
        record.financeReturnRemarks ??
        record.directorReturnRemarks ??
        record.managerReturnRemarks ??
        "Review the return remarks, correct the allowance and resubmit it.",
      actorName: record.requesterName,
      actorRole: managerPath ? "Staff" : "Manager",
      state: "current",
      receivedAt: returnedAt,
    });
  }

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
      label: completed ? "Total lifecycle time" : "Elapsed processing time",
      value: formatElapsedDuration(
        elapsedMinutesBetween(
          record.createdAt,
          completed ? record.updatedAt : new Date(),
        ),
      ),
      tone: completed ? "success" : "neutral",
    },
  ];

  if (!completed && record.financePaymentDate) {
    summaries.push({
      label: "Paid on",
      value: date(record.financePaymentDate),
      tone: "success",
    });
  }

  return (
    <PaymentProgressTimeline
      beforeSummaries={beforeSummaries}
      variant={completed ? "approval" : "default"}
      deadlines={
        !completed && record.paymentDueAt
          ? [
              {
                label: "Payment made due",
                dueAt: record.paymentDueAt,
                achievedAt: record.paymentMadeAt ?? null,
                startedAt: record.createdAt,
                note:
                  record.paymentCalendarWarning ??
                  "One calendar day before earliest travel; weekends and public holidays are included.",
              },
            ]
          : []
      }
      stages={stages}
      summaries={summaries}
    />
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
  return (
    <main className={stateStyles.recordState}>
      {onClose && (
        <button
          className={stateStyles.recordStateClose}
          onClick={onClose}
          type="button"
          aria-label="Close Travel Allowance details"
        >
          ×
        </button>
      )}
      <div className={stateStyles.recordStateContent} role="status">
        {title.startsWith("Loading") && (
          <span className={stateStyles.recordSpinner} aria-hidden="true" />
        )}
        <h1>{title}</h1>
        <p>{copy}</p>
        {!onClose && (
          <Link href="/beta/payment-records">Back to Payment Records</Link>
        )}
      </div>
    </main>
  );
}

type TravelRecordDetails = TravelAllowanceRecord & {
  financeProcessedAt?: string;
  financeProcessedById?: string;
  financeProofUploadedAt?: string;
};
function namedAccount(id?: string) {
  return id ? (getBetaAccount(id)?.name ?? id) : "Not recorded";
}
function travelDates(record: TravelAllowanceRecord) {
  return [
    ...new Set(record.lines.map((line) => line.travelDate).filter(Boolean)),
  ].sort();
}
function TravelHeader({
  record,
  onClose,
}: {
  record: TravelAllowanceRecord;
  onClose?: () => void;
}) {
  return (
    <header className={completed.completedHeader}>
      <span className={`${completed.completedType} ${styles.completedTaType}`}>
        TA
      </span>
      <div>
        <div className={completed.completedTitle}>
          <h1>{record.requestNumber}</h1>
          <span
            className={`${completed.statusBadge} ${styles.recordStatus}`}
            data-completed={record.status === "COMPLETED"}
          >
            {record.status === "COMPLETED"
              ? "Completed"
              : standardPaymentStatusLabel(record.status)}
          </span>
        </div>
        <p>
          Travel Allowance ·{" "}
          {travelDates(record).length === 1
            ? "One travel date"
            : "Several dates"}{" "}
          · {money(record.totalAmount)} · Request details and progress
        </p>
      </div>
      {onClose && (
        <button
          className={completed.completedClose}
          onClick={onClose}
          type="button"
          aria-label="Close Travel Allowance details"
        >
          ×
        </button>
      )}
    </header>
  );
}
function documentUrl(value?: string) {
  if (!value) return undefined;
  if (
    /^data:(application\/pdf|image\/(png|jpeg|gif|webp));base64,[a-zA-Z0-9+/=\s]+$/.test(
      value,
    )
  )
    return value;
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}
function TravelDocument({
  name,
  url,
  icon = "document-tile.png",
  meta,
}: {
  name: string;
  url: string;
  icon?: string;
  meta?: string;
}) {
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function download() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error();
      const blob = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = blob;
      anchor.download = name;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(blob), 1000);
    } catch {
      setError("Download unavailable. Use View to open the original document.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={styles.completedDocumentGroup}>
      <div className={completed.completedDocument}>
        <Image src={`/assets/icons/${icon}`} width={36} height={36} alt="" />
        <div>
          <strong>{name}</strong>
          <small>{meta || "Travel Allowance document"}</small>
        </div>
        <button type="button" onClick={() => setOpen(!open)}>
          {open ? "Hide" : "View"}
        </button>
        <button type="button" onClick={download} disabled={busy}>
          {busy ? "Downloading…" : "Download"}
        </button>
      </div>
      {error && <p role="status">{error}</p>}
      {open && (
        <div className={styles.completedPreview}>
          <a href={url} target="_blank" rel="noreferrer">
            Open original document
          </a>
          {/^data:image\//.test(url) ||
          /\.(png|jpe?g|gif|webp)$/i.test(name) ? (
            <Image src={url} alt={name} width={900} height={650} unoptimized />
          ) : (
            <iframe title={name} src={url} />
          )}
        </div>
      )}
    </div>
  );
}
export function groupCompletedTravelLines(lines: TravelAllowanceLine[]) {
  const groups = new Map<
    string,
    { name: string; lines: TravelAllowanceLine[] }
  >();
  for (const line of lines) {
    const key = line.employeeId || `name:${line.employeeName}`;
    const group = groups.get(key);
    if (group) group.lines.push(line);
    else groups.set(key, { name: line.employeeName, lines: [line] });
  }
  return [...groups.values()].map((group) => ({
    ...group,
    lines: [...group.lines].sort((a, b) =>
      a.travelDate.localeCompare(b.travelDate),
    ),
  }));
}
export function CompletedTravelAllowanceDetails({
  record,
  embedded = false,
  onClose,
}: {
  record: TravelRecordDetails;
  embedded?: boolean;
  onClose?: () => void;
}) {
  const dates = travelDates(record),
    groups = groupCompletedTravelLines(record.lines);
  const personDays = groups.reduce(
    (sum, group) =>
      sum + new Set(group.lines.map((line) => line.travelDate)).size,
    0,
  );
  const proof = record.financeTransactionProof,
    proofUrl = documentUrl(proof?.dataUrl);
  const formUrl = `/api/v1/payment-requests/travel-allowance/${encodeURIComponent(record.id)}/form`;
  const projects = [
    ...new Set(record.lines.map((line) => line.projectName).filter(Boolean)),
  ];
  const reasons = [
    ...new Set(record.lines.map((line) => line.reason).filter(Boolean)),
  ];
  const files = record.supportingDocuments.filter((file) =>
    documentUrl(file.dataUrl),
  );
  const links = (record.supportingDocumentLinks ?? [])
    .map(documentUrl)
    .filter((url): url is string => Boolean(url));
  const paid = record.paymentMadeAt ?? record.bankApprovedAt;
  const target = record.paymentDueAt;
  const outcome =
    paid && target
      ? Date.parse(paid) <= Date.parse(target)
        ? "Met"
        : "Late"
      : "Timing unavailable";
  const value = (label: string, text?: string) => (
    <Value key={label} label={label} value={text || "Not recorded"} />
  );
  return (
    <main
      className={`${completed.completedPage} ${embedded ? completed.completedEmbedded : ""}`}
    >
      {!embedded && (
        <Link
          className={completed.completedBack}
          href="/beta/payment-records/travel-allowances"
        >
          ← Back to Travel Allowance records
        </Link>
      )}
      <TravelHeader record={record} onClose={onClose} />
      <div className={completed.completedBody}>
        <section className={completed.completedBanner}>
          <span className={completed.completedCheck}>
            <Image
              src="/assets/icons/completed-check-white.png"
              width={24}
              height={24}
              alt=""
            />
          </span>
          <div>
            <span>Current next action</span>
            <h2>Travel Allowance completed</h2>
            <p>
              Finance uploaded the transaction proof for{" "}
              {money(record.totalAmount)}. Payment target: one calendar day
              before{" "}
              {dates.length === 1
                ? "the travel date"
                : "the earliest travel date"}
              . The record is closed.
            </p>
          </div>
          <a
            className={styles.completedDownload}
            href={`${formUrl}?download=1`}
          >
            <span>Download TA form</span>
          </a>
        </section>
        <div className={completed.completedLayout}>
          <article className={completed.completedCard}>
            <section className={completed.detailSection}>
              <h2>
                Request overview{" "}
                <small className={completed.completedReference}>
                  Reference {record.requestNumber}
                </small>
              </h2>
              <dl className={completed.detailGrid}>
                {value("Request date", date(record.requestDate))}
                {value("Submitted by", record.requesterName)}
                {value(
                  "Request path",
                  record.requesterRole === "manager"
                    ? "Manager on behalf of staff"
                    : "Staff self-request",
                )}
                {value(
                  "Manager",
                  record.managerApproverId
                    ? namedAccount(record.managerApproverId)
                    : record.requesterRole === "manager"
                      ? record.requesterName
                      : "Not recorded",
                )}
                {value("Director", namedAccount(record.projectDirectorId))}
                {value(
                  "Payment target",
                  target
                    ? date(target)
                    : record.paymentDueDate
                      ? date(record.paymentDueDate)
                      : undefined,
                )}
                {value("Project", projects.join(", "))}
                {value(
                  "Staff",
                  `${groups.length} ${groups.length === 1 ? "employee" : "employees"}`,
                )}
                {value(
                  "Type",
                  dates.length === 1
                    ? "One travel date"
                    : dates.length
                      ? "Several dates"
                      : "Travel date not recorded",
                )}
              </dl>
              <div className={styles.completedFeatures}>
                <div>
                  <span>Purpose</span>
                  <p>
                    {reasons.join("; ") || record.remarks || "Not recorded"}
                  </p>
                </div>
                <div>
                  <span>Travel days</span>
                  <p>
                    {dates.length ? dates.map(date).join(", ") : "Not recorded"}
                  </p>
                  <small>
                    {dates.length} unique{" "}
                    {dates.length === 1 ? "date" : "dates"} · {personDays}{" "}
                    employee travel {personDays === 1 ? "day" : "days"}
                  </small>
                </div>
              </div>
            </section>
            <section className={completed.detailSection}>
              <h2>
                Travel entries{" "}
                <small className={completed.completedReference}>
                  {groups.length} employees · {dates.length} dates
                </small>
              </h2>
              <TravelEmployeeTable lines={record.lines} />
              <div className={completed.completedTotal}>
                <strong>Total allowance</strong>
                <b>{money(record.totalAmount)}</b>
              </div>
              {dates.length > 1 && (
                <details className={styles.dailyBreakdown}>
                  <summary>Daily breakdown</summary>
                  {record.lines.map((line) => (
                    <p key={line.id}>
                      {date(line.travelDate)} · {line.employeeName} ·{" "}
                      {line.projectName} · {line.reason} ·{" "}
                      {line.meals
                        .map(
                          (meal) =>
                            `${meal.toLowerCase()} ${money(TRAVEL_MEAL_RATES[meal])}`,
                        )
                        .join(", ") || "No meals"}{" "}
                      · Special {money(line.specialAllowance)}
                      {line.specialAllowanceReason
                        ? ` (${line.specialAllowanceReason})`
                        : ""}{" "}
                      · Total {money(travelLineTotal(line))}
                    </p>
                  ))}
                </details>
              )}
            </section>
            <section className={completed.detailSection}>
              <h2>
                Finance and document record{" "}
                <span className={completed.completedPaidBadge}>
                  Paid and closed
                </span>
              </h2>
              <dl className={completed.detailGrid}>
                {value(
                  "Paid on",
                  record.financePaymentDate
                    ? date(record.financePaymentDate)
                    : paid
                      ? date(paid)
                      : undefined,
                )}
                {value("Bank reference", record.financePaymentReference)}
                {value(
                  "Bank approved",
                  record.bankApprovedAt
                    ? date(record.bankApprovedAt)
                    : undefined,
                )}
                {value("Amount paid", money(record.totalAmount))}
                {value("Finance remarks", record.financeRemarks || "None")}
                {value(
                  "Processed by",
                  namedAccount(
                    record.financeProcessedById ?? record.financeVerifiedById,
                  ),
                )}
              </dl>
              <div className={completed.completedDocuments}>
                <p className={completed.completedLabel}>
                  TRANSACTION RECEIPT · UPLOADED BY FINANCE
                </p>
                {proof && proofUrl ? (
                  <TravelDocument
                    name={proof.fileName}
                    url={proofUrl}
                    icon="money-tile.png"
                    meta={`${money(record.totalAmount)} · ${proof.size ? `${Math.max(1, Math.round(proof.size / 1024))} KB` : "Size not recorded"}`}
                  />
                ) : (
                  <p>
                    No transaction receipt file is available in this record.
                  </p>
                )}
              </div>
              <div className={completed.completedDocuments}>
                <p className={completed.completedLabel}>SUPPORTING DOCUMENTS</p>
                {files.length || links.length ? (
                  <>
                    {files.map((file) => (
                      <TravelDocument
                        key={file.id}
                        name={file.fileName}
                        url={documentUrl(file.dataUrl)!}
                      />
                    ))}
                    {links.map((url, index) => (
                      <TravelDocument
                        key={url}
                        name={`Supporting document ${index + 1}`}
                        url={url}
                      />
                    ))}
                  </>
                ) : (
                  <p className={styles.emptyDocuments}>
                    No supporting documents attached.
                  </p>
                )}
              </div>
            </section>
          </article>
          <aside>
            <Progress
              record={record}
              manager={namedAccount(record.managerApproverId)}
              director={namedAccount(record.projectDirectorId)}
              beforeSummaries={
                <div className={styles.completedTiming}>
                  <div>
                    <span>Paid on</span>
                    <strong>
                      {record.financePaymentDate
                        ? date(record.financePaymentDate)
                        : paid
                          ? date(paid)
                          : "Not recorded"}
                    </strong>
                    <small>{money(record.totalAmount)}</small>
                  </div>
                  <div
                    data-late={outcome === "Late"}
                    data-unknown={outcome === "Timing unavailable"}
                  >
                    <span>Payment target</span>
                    <strong>
                      {target
                        ? date(target)
                        : record.paymentDueDate
                          ? date(record.paymentDueDate)
                          : "Not recorded"}
                    </strong>
                    <small>
                      One calendar day before earliest travel · {outcome}
                    </small>
                  </div>
                </div>
              }
            />
          </aside>
        </div>
      </div>
    </main>
  );
}

export function TravelEmployeeTable({
  lines,
}: {
  lines: TravelAllowanceLine[];
}) {
  const groups = groupCompletedTravelLines(lines);
  return (
    <div className={styles.completedTableWrap}>
      <table className={styles.completedTravelTable}>
        <thead>
          <tr>
            <th>#</th>
            <th>Employee</th>
            <th>Date</th>
            <th>Reason / project</th>
            <th>Meals</th>
            <th>Special</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((group, index) => {
            const dates = [
              ...new Set(group.lines.map((line) => line.travelDate)),
            ];
            return (
              <tr key={group.lines[0].employeeId || group.name}>
                <td>{index + 1}</td>
                <td>
                  <strong>{group.name}</strong>
                </td>
                <td>
                  <div className={styles.groupedDates}>
                    {dates.map(date).join(", ")}
                  </div>
                  <small>
                    {dates.length} {dates.length === 1 ? "day" : "days"}
                  </small>
                </td>
                <td>
                  {[
                    ...new Set(
                      group.lines.map(
                        (line) =>
                          `${line.reason || "Not recorded"} · ${line.projectName || "Not recorded"}`,
                      ),
                    ),
                  ].map((text) => (
                    <div key={text}>{text}</div>
                  ))}
                </td>
                <td>
                  {(
                    Object.keys(TRAVEL_MEAL_RATES) as Array<
                      keyof typeof TRAVEL_MEAL_RATES
                    >
                  ).map((meal) => {
                    const count = group.lines.filter((line) =>
                      line.meals.includes(meal),
                    ).length;
                    return count ? (
                      <div key={meal}>
                        {meal.charAt(0) + meal.slice(1).toLowerCase()}{" "}
                        {money(TRAVEL_MEAL_RATES[meal])}
                        {count > 1 ? ` × ${count}` : ""}
                      </div>
                    ) : null;
                  })}
                  {group.lines.every((line) => line.meals.length === 0) &&
                    "No meals"}
                </td>
                <td>
                  {money(
                    group.lines.reduce(
                      (sum, line) => sum + line.specialAllowance,
                      0,
                    ),
                  )}
                  {[
                    ...new Set(
                      group.lines
                        .map((line) => line.specialAllowanceReason)
                        .filter(Boolean),
                    ),
                  ].map((reason) => (
                    <small key={reason}>{reason}</small>
                  ))}
                </td>
                <td>
                  <strong>
                    {money(
                      group.lines.reduce(
                        (sum, line) => sum + travelLineTotal(line),
                        0,
                      ),
                    )}
                  </strong>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
