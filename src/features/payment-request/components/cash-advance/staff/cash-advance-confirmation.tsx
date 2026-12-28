"use client";
import { requestFeedbackHref } from "@/features/payment-request/components/shared/approval-result-banner";

import Link from "next/link";
import { useState } from "react";
import type { CashAdvanceRecord } from "@/domain/payment-requests/cash-advance/types";
import { betaAccounts } from "@/lib/auth/beta-accounts";
import styles from "../cash-advance.module.css";

const money = (value: number) =>
  new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
    minimumFractionDigits: 2,
  }).format(value);
const accountName = (id: string) =>
  betaAccounts.find((account) => account.id === id)?.name ?? id;
const date = (value: string) => {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-MY");
};

export function CashAdvanceConfirmation({
  record,
}: {
  record: CashAdvanceRecord;
}) {
  const [copied, setCopied] = useState(false);
  async function copyReference() {
    try {
      await navigator.clipboard.writeText(record.requestNumber);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <main className={styles.confirmationPage}>
      <nav className={styles.confirmationBreadcrumb} aria-label="Breadcrumb">
        <span>Payment Requests</span>
        <i>›</i>
        <span>Cash Advance</span>
        <i>›</i>
        <strong>Confirmation</strong>
      </nav>
      <section className={styles.confirmationReceipt}>
        <header className={styles.confirmationHeader}>
          <span className={styles.confirmationSuccess} aria-hidden="true">
            ✓
          </span>
          <h1>Cash Advance request submitted</h1>
          <div className={styles.confirmationReferenceRow}>
            <span className={styles.confirmationReference}>
              <small>REF ID</small>
              <strong>{record.requestNumber}</strong>
              <button type="button" onClick={copyReference}>
                {copied ? "Copied" : "Copy"}
              </button>
            </span>
            <span className={styles.confirmationStatus}>
              <i />
              Pending Director Approval
            </span>
          </div>
          <p>
            Your signed request was sent directly to{" "}
            {accountName(record.directorApproverId)} for approval. The Manager
            is notified for information only. Their acknowledgement signature is
            optional and does not delay the process.
          </p>
        </header>

        <section className={styles.confirmationSection}>
          <h2>Request summary</h2>
          <dl className={styles.confirmationGrid}>
            <div>
              <dt>Amount requested</dt>
              <dd className={styles.confirmationAmount}>
                {money(record.totalAmount)}
              </dd>
              <small>
                {record.lines.length} expense{" "}
                {record.lines.length === 1 ? "entry" : "entries"}
              </small>
            </div>
            <div>
              <dt>Project</dt>
              <dd>{record.projectName}</dd>
              <dt>Sub-project code</dt>
              <dd>{record.projectSubCode || "—"}</dd>
              <small>Submitted by {record.requesterName}</small>
            </div>
            <div>
              <dt>Request date</dt>
              <dd>{date(record.requestDate)}</dd>
              <small>Cash Advance request</small>
            </div>
            <div>
              <dt>Next reviewer</dt>
              <dd>{accountName(record.directorApproverId)}</dd>
              <small>Director reviewer</small>
            </div>
          </dl>
        </section>

        <section className={styles.confirmationSection}>
          <h2>Workflow progress</h2>
          <ol className={styles.confirmationWorkflow}>
            <ConfirmationStep
              state="complete"
              number="1"
              title="Request Submitted"
              copy={record.requesterName}
            />
            <ConfirmationStep
              state="informational"
              number="i"
              title="Manager notified"
              copy={`${accountName(record.managerApproverId)} · optional acknowledgement; never blocks processing`}
            />
            <ConfirmationStep
              state="active"
              number="3"
              title="Director approval"
              copy={`Assigned to ${accountName(record.directorApproverId)}`}
            />
            <ConfirmationStep
              number="4"
              title="Finance Processing"
              copy="Awaiting Director approval"
            />
            <ConfirmationStep
              number="5"
              title="Director bank approval"
              copy="Director confirms the processed payment in the bank"
            />
            <ConfirmationStep
              number="6"
              title="Payment transaction proof uploaded"
              copy="Awaiting Finance payment proof"
            />
            <ConfirmationStep
              number="7"
              title="Reconciliation"
              copy="After payment"
            />
            <ConfirmationStep
              number="8"
              title="Completed"
              copy="Awaiting reconciliation"
            />
          </ol>
        </section>

        <footer className={styles.confirmationActions}>
          <button
            className={styles.secondary}
            type="button"
            onClick={() =>
              window.location.assign("/beta/payment-requests/cash-advance/new")
            }
          >
            Create another Cash Advance
          </button>
          <Link
            className={styles.primary}
            href={requestFeedbackHref("CASH_ADVANCE", record.id, "submitted")}
          >
            View in My Requests
          </Link>
        </footer>
      </section>
      <p className={styles.confirmationNote}>
        Need a correction? Contact the current reviewer before the request moves
        to the next stage.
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
      <span>{state === "complete" ? "✓" : number}</span>
      <strong>{title}</strong>
      <small>{copy}</small>
    </li>
  );
}
