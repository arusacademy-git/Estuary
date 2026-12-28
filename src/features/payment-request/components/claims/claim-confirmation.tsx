"use client";
import { requestFeedbackHref } from "@/features/payment-request/components/shared/approval-result-banner";

import Link from "next/link";
import { useState, type CSSProperties } from "react";

import {
  claimTypeDetails,
  type ClaimRecord,
} from "@/domain/payment-requests/claims/types";
import { standardPaymentStatusLabel } from "@/domain/payment-requests/standard-payment-status";
import { getBetaAccount } from "@/lib/auth/beta-accounts";

import styles from "./claim-confirmation.module.css";

type WorkflowStage =
  | "submitted"
  | "managerNotified"
  | "financeProcessing"
  | "directorBankApproval"
  | "financeClose"
  | "completed";
type WorkflowState =
  | "complete"
  | "active"
  | "returned"
  | "pending"
  | "informational";

function formatDate(value: string) {
  const parsed = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(parsed.getTime())
    ? value
    : new Intl.DateTimeFormat("en-MY", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(parsed);
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
    minimumFractionDigits: 2,
  }).format(value);
}

function workflowStages(): WorkflowStage[] {
  return [
    "submitted",
    "managerNotified",
    "financeProcessing",
    "directorBankApproval",
    "financeClose",
    "completed",
  ];
}

function currentStage(record: ClaimRecord): WorkflowStage {
  if (
    ["PENDING_MANAGER_APPROVAL", "PENDING_DIRECTOR_APPROVAL"].includes(
      record.status,
    )
  )
    return "financeProcessing";
  if (
    ["PENDING_FINANCE_VERIFICATION", "APPROVED_FOR_PAYMENT"].includes(
      record.status,
    )
  )
    return "financeProcessing";
  if (record.status === "PAYMENT_PROCESSED") return "directorBankApproval";
  if (
    ["APPROVED_IN_BANK", "TRANSACTION_PROOF_UPLOADED"].includes(record.status)
  )
    return "financeClose";
  if (record.status === "COMPLETED") return "completed";
  if (record.status === "RETURNED_TO_CLAIMANT") {
    if (record.returnedFromStage === "FINANCE") return "financeProcessing";
    return "financeProcessing";
  }
  return "submitted";
}

function stageState(
  record: ClaimRecord,
  stages: WorkflowStage[],
  stage: WorkflowStage,
): WorkflowState {
  if (stage === "managerNotified" && record.status !== "DRAFT")
    return "informational";
  if (stage === "directorBankApproval" && record.status === "PAYMENT_REJECTED")
    return "returned";
  const selectedStage = currentStage(record);
  const selectedIndex = stages.indexOf(selectedStage);
  const stageIndex = stages.indexOf(stage);

  if (record.status === "RETURNED_TO_CLAIMANT" && stage === selectedStage)
    return "returned";
  if (record.status === "COMPLETED" || stageIndex < selectedIndex)
    return "complete";
  if (stage === selectedStage) return "active";
  return "pending";
}

function statusLabel(record: ClaimRecord) {
  return standardPaymentStatusLabel(record.status);
}

export function ClaimConfirmation({
  record,
  onCreateAnother,
}: {
  record: ClaimRecord;
  onCreateAnother: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const isDraft = record.status === "DRAFT";
  const stages = workflowStages();
  const director = record.directorApproverId
    ? getBetaAccount(record.directorApproverId)
    : null;
  const manager = record.managerApproverId
    ? getBetaAccount(record.managerApproverId)
    : null;
  const claimType = claimTypeDetails(record.claimType).label;
  const nextReviewer = [
    "PENDING_MANAGER_APPROVAL",
    "PENDING_DIRECTOR_APPROVAL",
  ].includes(record.status)
    ? "Finance team"
    : record.status === "PENDING_FINANCE_VERIFICATION"
      ? "Finance team"
      : record.status === "PAYMENT_PROCESSED"
        ? (director?.name ?? "Assigned Director")
        : record.status === "APPROVED_FOR_PAYMENT"
          ? "Finance team"
          : ["APPROVED_IN_BANK", "TRANSACTION_PROOF_UPLOADED"].includes(
                record.status,
              )
            ? "Finance team"
            : record.status === "COMPLETED"
              ? "Completed by Finance"
              : isDraft
                ? "Not submitted"
                : "Claim workflow";
  const headerMessage = isDraft
    ? `Your ${claimType.toLowerCase()} has been saved without entering the approval workflow.`
    : ["PENDING_MANAGER_APPROVAL", "PENDING_DIRECTOR_APPROVAL"].includes(
          record.status,
        )
      ? `Your claim was sent directly to Finance. ${manager?.name ?? "The Manager"} is notified for information only; Director payment approval follows Finance processing.`
      : record.status === "PENDING_FINANCE_VERIFICATION"
        ? "Your claim was sent directly to Finance for verification and payment processing. The Manager is notified for information only."
        : record.status === "APPROVED_FOR_PAYMENT"
          ? "Finance has verified your claim and prepares its payment."
          : record.status === "PAYMENT_PROCESSED"
            ? `Finance processed the payment. It is waiting for ${director?.name ?? "the Director"} to confirm approval in the bank.`
            : record.status === "TRANSACTION_PROOF_UPLOADED"
              ? "The payment proof has been uploaded and Finance is closing the claim."
              : "Your claim has been saved in the Claims workflow.";

  async function copyReference() {
    try {
      await navigator.clipboard.writeText(record.claimNumber);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <main className={styles.page}>
      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <span>Payment Requests</span>
        <i>›</i>
        <span>Claims</span>
        <i>›</i>
        <strong>{isDraft ? "Draft saved" : "Confirmation"}</strong>
      </nav>

      <section className={styles.card}>
        <header
          className={`${styles.successHeader} ${isDraft ? styles.draftHeader : ""}`}
        >
          <span aria-hidden="true" className={styles.successIcon}>
            ✓
          </span>
          <h1>{isDraft ? "Claim draft saved" : "Claim request submitted"}</h1>
          <div className={styles.referenceRow}>
            <span className={styles.referenceBox}>
              <small>REF ID</small>
              <strong>{record.claimNumber}</strong>
              <button
                aria-label="Copy Claim reference"
                type="button"
                onClick={copyReference}
              >
                {copied ? "Copied" : "Copy"}
              </button>
            </span>
            <span
              className={`${styles.statusBadge} ${isDraft ? styles.draftBadge : ""}`}
            >
              <i aria-hidden="true" />
              {statusLabel(record)}
            </span>
          </div>
          <p>{headerMessage} You can follow it from My Requests.</p>
          {!isDraft && (
            <p>
              Payment runs are on the 15th and 30th (February: month-end).
              Weekends and public holidays do not shift the run dates
              {record.paymentRunAt
                ? ` — next eligible run ${new Date(record.paymentRunAt).toLocaleDateString("en-MY", { timeZone: "Asia/Kuala_Lumpur" })}`
                : ""}
              .
            </p>
          )}
        </header>

        <section className={styles.summarySection}>
          <h2>Request summary</h2>
          <dl className={styles.summaryGrid}>
            <div>
              <dt>Total requested</dt>
              <dd className={styles.amount}>
                {formatCurrency(record.totalAmount)}
              </dd>
              <small>
                {record.lines.length} expense{" "}
                {record.lines.length === 1 ? "item" : "items"}
              </small>
            </div>
            <div>
              <dt>Claim type</dt>
              <dd>{claimType}</dd>
              <small>Claim date: {formatDate(record.claimDate)}</small>
            </div>
            <div>
              <dt>Claimant</dt>
              <dd>{record.requesterName}</dd>
              <small>{record.requesterPosition}</small>
            </div>
            <div>
              <dt>{isDraft ? "Workflow status" : "Next reviewer"}</dt>
              <dd>{nextReviewer}</dd>
              <small>
                {isDraft
                  ? "Continue this Draft from My Requests"
                  : statusLabel(record)}
              </small>
            </div>
          </dl>
        </section>

        <section className={styles.workflowSection}>
          <h2>Workflow progress</h2>
          <ol
            className={styles.workflow}
            style={{ "--stage-count": stages.length } as CSSProperties}
          >
            {stages.map((stage, index) => (
              <WorkflowStep
                key={stage}
                state={stageState(record, stages, stage)}
                number={String(index + 1)}
                title={stageTitle(stage, isDraft)}
                copy={stageCopy(stage, record, manager?.name, director?.name)}
              />
            ))}
          </ol>
        </section>

        <footer className={styles.actions}>
          <div>
            <button
              className={styles.secondaryButton}
              type="button"
              onClick={onCreateAnother}
            >
              Create another Claim
            </button>
            <Link
              className={styles.primaryButton}
              href={requestFeedbackHref("CLAIM", record.id, isDraft ? "draft" : "submitted")}
            >
              View in My Requests
            </Link>
          </div>
        </footer>
      </section>

      <p className={styles.note}>
        {isDraft
          ? "This Draft is private to your role and can be edited before submission."
          : "The Manager is notified for information. Finance processes payment, the Director confirms payment through the existing Slack flow, then Finance uploads transaction proof and completes the Claim."}
      </p>
    </main>
  );
}

function stageTitle(stage: WorkflowStage, isDraft: boolean) {
  if (stage === "submitted") return isDraft ? "Draft Saved" : "Claim Submitted";
  if (stage === "managerNotified") return "Manager Notified";
  if (stage === "financeProcessing") return "Finance Processing";
  if (stage === "directorBankApproval") return "Director Bank Approval";
  if (stage === "financeClose") return "Finance Closes Payment";
  return "Completed";
}

function stageCopy(
  stage: WorkflowStage,
  record: ClaimRecord,
  managerName?: string,
  directorName?: string,
) {
  if (stage === "submitted")
    return `${record.requesterName} · ${formatDate(record.createdAt)}`;
  if (stage === "managerNotified")
    return `${managerName ?? "The Manager"} is notified for information only; no approval or rejection is required`;
  if (stage === "financeProcessing")
    return "Finance verifies the form, receipts and policy, then processes payment";
  if (stage === "directorBankApproval")
    return `${directorName ?? "The Director"} confirms the payment in the bank`;
  if (stage === "financeClose")
    return "Finance uploads the transaction proof and closes the payment";
  return "Claim paid and closed";
}

function WorkflowStep({
  state,
  number,
  title,
  copy,
}: {
  state: WorkflowState;
  number: string;
  title: string;
  copy: string;
}) {
  return (
    <li className={`${styles.workflowStep} ${styles[state]}`}>
      <span aria-hidden="true">
        {state === "complete"
          ? "✓"
          : state === "informational"
            ? "i"
            : state === "returned"
              ? "!"
              : number}
      </span>
      <strong>{title}</strong>
      <small>{state === "returned" ? "Returned for correction" : copy}</small>
    </li>
  );
}
