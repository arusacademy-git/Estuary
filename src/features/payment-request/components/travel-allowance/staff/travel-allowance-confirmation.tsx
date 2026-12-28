"use client";
import { requestFeedbackHref } from "@/features/payment-request/components/shared/approval-result-banner";

import Link from "next/link";
import { useState } from "react";

import type { TravelAllowanceRecord } from "@/domain/payment-requests/travel-allowance/types";
import { getBetaAccount } from "@/lib/auth/beta-accounts";

import styles from "./travel-allowance-confirmation.module.css";

type Props = {
  request: TravelAllowanceRecord;
  onCreateAnother: () => void;
};

function money(value: number) {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
    minimumFractionDigits: 2,
  }).format(value);
}

function date(value: string) {
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-MY");
}

export function TravelAllowanceConfirmation({
  request,
  onCreateAnother,
}: Props) {
  const [copied, setCopied] = useState(false);
  const manager = request.managerApproverId
    ? getBetaAccount(request.managerApproverId)
    : null;
  const director = getBetaAccount(request.projectDirectorId);
  const employees = [
    ...new Set(request.lines.map((line) => line.employeeName)),
  ].filter(Boolean);
  const firstTravelDate = [...request.lines].sort((a, b) =>
    a.travelDate.localeCompare(b.travelDate),
  )[0]?.travelDate;
  const isManagerRequest = request.requesterRole === "manager";

  async function copyReference() {
    try {
      await navigator.clipboard.writeText(request.requestNumber);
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
        <span>Travel Allowance</span>
        <i>›</i>
        <strong>Confirmation</strong>
      </nav>

      <section className={styles.card}>
        <header className={styles.successHeader}>
          <span aria-hidden="true" className={styles.successIcon}>
            ✓
          </span>
          <h1>Travel Allowance request submitted</h1>
          <p>
            Payment must be made one calendar day before the earliest travel
            date, including weekends and public holidays.
          </p>
          <div className={styles.referenceRow}>
            <span className={styles.referenceBox}>
              <small>REF ID</small>
              <strong>{request.requestNumber}</strong>
              <button
                aria-label="Copy request reference"
                type="button"
                onClick={copyReference}
              >
                {copied ? "Copied" : "Copy"}
              </button>
            </span>
            <span className={styles.statusBadge}>
              <i />
              Pending Director Approval
            </span>
          </div>
          <p>
            {isManagerRequest
              ? `The request was created on behalf of Staff and routed directly to ${director?.name ?? "the Project Director"}.`
              : `${manager?.name ?? "The assigned Manager"} was notified for information. The request was routed to ${director?.name ?? "the Project Director"} for approval.`}
          </p>
        </header>

        <section className={styles.summarySection}>
          <h2>Request summary</h2>
          <dl className={styles.summaryGrid}>
            <div>
              <dt>Total allowance</dt>
              <dd className={styles.amount}>{money(request.totalAmount)}</dd>
              <small>
                {request.lines.length} travel{" "}
                {request.lines.length === 1 ? "entry" : "entries"}
              </small>
            </div>
            <div>
              <dt>Employee(s)</dt>
              <dd>{employees.join(", ") || "Not available"}</dd>
              <small>Submitted by {request.requesterName}</small>
            </div>
            <div>
              <dt>First travel date</dt>
              <dd>
                {firstTravelDate ? date(firstTravelDate) : "Not available"}
              </dd>
              <small>Payment target: {date(request.paymentDueDate)}</small>
            </div>
            <div>
              <dt>Next reviewer</dt>
              <dd>{director?.name ?? request.projectDirectorId}</dd>
              <small>Project Director</small>
            </div>
          </dl>
        </section>

        <section className={styles.workflowSection}>
          <h2>Workflow progress</h2>
          <ol
            className={styles.workflow}
            data-count={isManagerRequest ? "6" : "7"}
          >
            <Step
              state="complete"
              number="✓"
              title={
                isManagerRequest
                  ? "Manager Request Submitted"
                  : "Request Submitted"
              }
              copy={request.requesterName}
            />
            {!isManagerRequest && (
              <Step
                state="informational"
                number="i"
                title="Manager notified"
                copy={`${manager?.name ?? "Manager"} · for information only`}
              />
            )}
            <Step
              state="active"
              number={isManagerRequest ? "2" : "3"}
              title="Director Approval"
              copy={`Assigned to ${director?.name ?? "Director"}`}
            />
            <Step
              number={isManagerRequest ? "3" : "4"}
              title="Finance Processing"
              copy="Finance checks and processes the allowance"
            />
            <Step
              number={isManagerRequest ? "4" : "5"}
              title="Director Bank Approval"
              copy="Waiting for approval in the bank"
            />
            <Step
              number={isManagerRequest ? "5" : "6"}
              title="Finance Closes Payment"
              copy="Finance uploads the transaction proof"
            />
            <Step
              number={isManagerRequest ? "6" : "7"}
              title="Completed"
              copy="Receipt sent, archived and locked"
            />
          </ol>
        </section>

        <footer className={styles.actions}>
          <div>
            <button
              className={styles.secondaryButton}
              type="button"
              onClick={onCreateAnother}
            >
              Create another Travel Allowance
            </button>
            <Link
              className={styles.primaryButton}
              href={requestFeedbackHref("TRAVEL_ALLOWANCE", request.id, "submitted")}
            >
              View in My Requests
            </Link>
          </div>
        </footer>
      </section>

      <p className={styles.note}>
        The Manager is kept informed, the Director approves the allowance, and
        Finance processes and closes payment after bank approval.
      </p>
    </main>
  );
}

function Step({
  state = "pending",
  number,
  title,
  copy,
}: {
  state?: "complete" | "active" | "pending" | "informational";
  number: string;
  title: string;
  copy: string;
}) {
  return (
    <li className={`${styles.workflowStep} ${styles[state]}`}>
      <span aria-hidden="true">{number}</span>
      <strong>{title}</strong>
      <small>{copy}</small>
    </li>
  );
}
