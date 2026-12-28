"use client";
import { requestFeedbackHref } from "@/features/payment-request/components/shared/approval-result-banner";

import Link from "next/link";
import { useState } from "react";

import type { PettyCashRecord } from "@/domain/payment-requests/petty-cash/types";
import { getBetaAccount } from "@/lib/auth/beta-accounts";

import styles from "../petty-cash.module.css";

function money(value: number) {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
    minimumFractionDigits: 2,
  }).format(value);
}

function date(value: string) {
  const parsed = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-MY");
}

export function PettyCashConfirmation({
  request,
  onCreateAnother,
}: {
  request: PettyCashRecord;
  onCreateAnother: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const manager = getBetaAccount(request.managerApproverId);
  const director = getBetaAccount(request.directorApproverId);
  const independentReviewer = request.financeReviewerId
    ? getBetaAccount(request.financeReviewerId)
    : undefined;
  const location = request.location === "PENANG" ? "Penang" : "Kuala Lumpur";
  const requesterRole = request.requesterRole ?? "staff";
  const nextReviewer =
    requesterRole === "staff" || requesterRole === "manager"
      ? (director?.name ?? "Director")
      : requesterRole === "finance"
        ? "Finance"
        : "Finance";
  const nextStage =
    requesterRole === "staff" || requesterRole === "manager"
      ? "Pending Director Approval"
      : requesterRole === "finance"
        ? "Finance processing"
        : "Finance processing";
  const workflow: Array<{
    title: string;
    copy: string;
    state: "complete" | "active" | "pending" | "informational";
  }> =
    requesterRole === "staff"
      ? [
          {
            title: "Manager notified",
            copy: `${manager?.name ?? "Manager"} · for information only`,
            state: "informational",
          },
          {
            title: "Director approval",
            copy: `Assigned to ${director?.name ?? "Director"}`,
            state: "active",
          },
          {
            title: "Finance processing",
            copy: "Finance checks the request and processes payment",
            state: "pending",
          },
          {
            title: "Director bank approval",
            copy: "Waiting for approval in the bank",
            state: "pending",
          },
          {
            title: "Transaction proof uploaded",
            copy: "Finance uploads the transaction proof",
            state: "pending",
          },
          {
            title: "Reconciliation",
            copy: "Requester submits receipts and returned-balance information",
            state: "pending",
          },
          {
            title: "Completed",
            copy: "Finance verifies the reconciliation and closes the request",
            state: "pending",
          },
        ]
      : requesterRole === "manager"
        ? [
            {
              title: "Director approval",
              copy: `Assigned to ${director?.name ?? "Director"}`,
              state: "active",
            },
            {
              title: "Finance processing",
              copy: "Finance checks the request and processes payment",
              state: "pending",
            },
            {
              title: "Director bank approval",
              copy: "Waiting for approval in the bank",
              state: "pending",
            },
            {
              title: "Transaction proof uploaded",
              copy: "Finance uploads the transaction proof",
              state: "pending",
            },
            {
              title: "Reconciliation",
              copy: "Requester submits receipts and returned-balance information",
              state: "pending",
            },
            {
              title: "Completed",
              copy: "Finance verifies the reconciliation and closes the request",
              state: "pending",
            },
          ]
        : requesterRole === "director"
          ? [
              {
                title: "Finance processing",
                copy: "Sent directly to Finance",
                state: "active",
              },
              {
                title: "Director bank approval",
                copy: "Waiting for approval in the bank",
                state: "pending",
              },
              {
                title: "Transaction proof uploaded",
                copy: "Finance uploads the transaction proof",
                state: "pending",
              },
              {
                title: "Reconciliation",
                copy: "Requester submits receipts and returned-balance information",
                state: "pending",
              },
              {
                title: "Completed",
                copy: "Finance verifies the reconciliation and closes the request",
                state: "pending",
              },
            ]
          : [
              {
                title: "Independent preview (for info)",
                copy: `${independentReviewer?.name ?? "Reviewer"} is notified; Finance processing can continue`,
                state: "pending",
              },
              {
                title: "Finance processing",
                copy: "Available immediately; independent preview does not block processing",
                state: "active",
              },
              {
                title: "Director bank approval",
                copy: "Waiting for approval in the bank",
                state: "pending",
              },
              {
                title: "Transaction proof uploaded",
                copy: "Finance uploads the transaction proof",
                state: "pending",
              },
              {
                title: "Reconciliation",
                copy: "Requester submits receipts and returned-balance information",
                state: "pending",
              },
              {
                title: "Completed",
                copy: "Finance verifies the reconciliation and closes the request",
                state: "pending",
              },
            ];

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
    <main className={styles.confirmationPage}>
      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <span>Payment Requests</span>
        <i>›</i>
        <span>Petty Cash</span>
        <i>›</i>
        <strong>Confirmation</strong>
      </nav>

      <section className={styles.confirmationCard}>
        <header className={styles.confirmationHeader}>
          <span aria-hidden="true" className={styles.confirmationSuccess}>
            ✓
          </span>
          <h1>Petty Cash request submitted</h1>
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
            <span className={styles.confirmationStatus}>
              <i />
              {nextStage}
            </span>
          </div>
          <p>
            {requesterRole === "staff"
              ? `The Manager was notified for information. Your request was sent to ${director?.name ?? "the assigned Director"} for approval before Finance processing.`
              : requesterRole === "manager"
                ? `Your request was sent to ${director?.name ?? "the assigned Director"} for approval before Finance processing.`
                : "Your request has entered its role-appropriate review and Finance workflow."}
          </p>
        </header>

        <section className={styles.confirmationSection}>
          <h2>Request summary</h2>
          <dl className={styles.confirmationGrid}>
            <div>
              <dt>Request total</dt>
              <dd className={styles.confirmationAmount}>
                {money(request.totalAmount)}
              </dd>
              <small>
                {request.lines.length} expense{" "}
                {request.lines.length === 1 ? "entry" : "entries"}
              </small>
            </div>
            <div>
              <dt>Requester</dt>
              <dd>{request.requesterName}</dd>
              <small>{request.requesterPosition}</small>
            </div>
            <div>
              <dt>Request date</dt>
              <dd>{date(request.requestDate)}</dd>
              <small>{location} office fund</small>
            </div>
            <div>
              <dt>Next stage</dt>
              <dd>{nextReviewer}</dd>
              <small>{nextStage}</small>
            </div>
          </dl>
        </section>

        <section className={styles.confirmationSection}>
          <h2>Workflow progress</h2>
          <ol className={styles.confirmationWorkflow}>
            <ConfirmationStep
              state="complete"
              number="✓"
              title="Request Submitted"
              copy={request.requesterName}
            />
            {workflow.map((stage, index) => (
              <ConfirmationStep
                key={stage.title}
                state={stage.state}
                number={String(index + 2)}
                title={stage.title}
                copy={stage.copy}
              />
            ))}
          </ol>
        </section>

        <footer className={styles.confirmationActions}>
          <button
            className={styles.secondaryButton}
            type="button"
            onClick={onCreateAnother}
          >
            Create another Petty Cash
          </button>
          <Link
            className={styles.primaryButton}
            href={requestFeedbackHref("PETTY_CASH", request.id, "submitted")}
          >
            View in My Requests
          </Link>
        </footer>
      </section>

      <p className={styles.confirmationNote}>
        {requesterRole === "staff" || requesterRole === "manager"
          ? "Need a correction? Contact the assigned Director before the request is approved."
          : "Need a correction? Contact Finance while the request is being processed."}
      </p>
    </main>
  );
}

function ConfirmationStep({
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
    <li className={styles.confirmationStep} data-state={state}>
      <span aria-hidden="true">{state === "informational" ? "i" : number}</span>
      <strong>{title}</strong>
      <small>{copy}</small>
    </li>
  );
}
