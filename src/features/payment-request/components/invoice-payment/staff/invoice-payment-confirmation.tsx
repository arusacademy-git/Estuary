"use client";
import { requestFeedbackHref } from "@/features/payment-request/components/shared/approval-result-banner";
import { invoiceWorkflow } from "@/domain/payment-requests/invoice-payment/workflow";

import Link from "next/link";
import { useState } from "react";

import type { InvoicePaymentRequestRecord } from "@/domain/payment-requests/invoice-payment/types";
import { getBetaAccount } from "@/lib/auth/beta-accounts";

import styles from "./invoice-payment-confirmation.module.css";

type InvoicePaymentConfirmationProps = {
  request: InvoicePaymentRequestRecord;
  onCreateAnother: () => void;
};

const PAYMENT_PORTION_LABELS: Record<
  InvoicePaymentRequestRecord["paymentPortion"],
  string
> = {
  UPFRONT_50: "50% upfront payment",
  BALANCE_50: "50% balance payment",
  FULL: "Full payment",
  OTHER: "Custom payment portion",
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
    minimumFractionDigits: 2,
  }).format(value);
}

function formatDate(value: string) {
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? value
    : new Intl.DateTimeFormat("en-MY", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(parsed);
}

export function InvoicePaymentConfirmation({
  request,
  onCreateAnother,
}: InvoicePaymentConfirmationProps) {
  const workflow = invoiceWorkflow(request);
  const [copied, setCopied] = useState(false);
  const manager = getBetaAccount(request.managerApproverId);
  const director = getBetaAccount(request.directorApproverId);
  const portionLabel =
    request.paymentPortion === "OTHER" && request.paymentPortionOther
      ? request.paymentPortionOther
      : PAYMENT_PORTION_LABELS[request.paymentPortion];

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
        <i aria-hidden="true">›</i>
        <span>Invoice Payment</span>
        <i aria-hidden="true">›</i>
        <strong>Confirmation</strong>
      </nav>

      <section className={styles.card}>
        <header className={styles.successHeader}>
          <span aria-hidden="true" className={styles.successIcon}>
            ✓
          </span>
          <h1>Invoice Payment request submitted</h1>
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
              <i aria-hidden="true" />{" "}
              {workflow.managerApprovalEnabled
                ? "Pending Manager Approval"
                : "Pending Director Approval"}
            </span>
          </div>
          <p>
            {workflow.managerApprovalEnabled
              ? `Your request was sent to ${manager?.name ?? "the assigned Manager"} for approval, then it goes to the Director and Finance.`
              : `Your request was sent to ${director?.name ?? "the assigned Director"} for approval. The Manager will be notified after Director approval.`}
          </p>
        </header>

        <section className={styles.summarySection}>
          <h2>Request summary</h2>
          <dl className={styles.summaryGrid}>
            <div>
              <dt>Amount requested</dt>
              <dd className={styles.amount}>
                {formatCurrency(request.requestedAmount)}
              </dd>
              <small>
                {portionLabel} of {formatCurrency(request.invoiceTotal)}
              </small>
            </div>
            <div>
              <dt>Vendor / Payee</dt>
              <dd>{request.vendorName}</dd>
              <small>
                {request.transferType === "GIRO"
                  ? "GIRO transfer"
                  : "Instant transfer"}
              </small>
            </div>
            <div>
              <dt>Project</dt>
              <dd>{request.projectName}</dd>
              <small>
                Sub-project code: {request.projectSubCode || "Not provided"}
              </small>
              <small>Request date: {formatDate(request.requestDate)}</small>
            </div>
            <div>
              <dt>Assigned reviewer</dt>
              <dd>
                {workflow.managerApprovalEnabled
                  ? (manager?.name ?? request.managerApproverId)
                  : (director?.name ?? request.directorApproverId)}
              </dd>
              <small>
                {workflow.managerApprovalEnabled
                  ? "Manager approval first"
                  : "Director reviewer"}
              </small>
            </div>
          </dl>
        </section>

        <section className={styles.workflowSection}>
          <h2>Workflow progress</h2>
          <ol className={styles.workflow}>
            <WorkflowStep
              state="complete"
              number="✓"
              title="Invoice submitted"
              copy={request.staffName}
            />
            {workflow.managerApprovalEnabled && (
              <WorkflowStep
                state="active"
                number="2"
                title="Manager approval"
                copy={`Assigned to ${manager?.name ?? "Manager"}`}
              />
            )}
            <WorkflowStep
              state={workflow.managerApprovalEnabled ? "pending" : "active"}
              number={workflow.managerApprovalEnabled ? "3" : "2"}
              title="Director approval"
              copy={`Assigned to ${director?.name ?? "Director"}`}
            />
            {!workflow.managerApprovalEnabled && (
              <>
                <WorkflowStep
                  number="3"
                  title="Manager notification"
                  copy={`${manager?.name ?? "Manager"} · notified after Director approval; no approval required`}
                />
              </>
            )}
            <WorkflowStep
              number="4"
              title="Finance processing"
              copy="Finance checks the invoice and processes payment"
            />
            <WorkflowStep
              number="5"
              title="Director bank approval"
              copy="Waiting for approval in the bank"
            />
            <WorkflowStep
              number="6"
              title="Finance closes payment"
              copy="Finance uploads the transaction proof"
            />
            <WorkflowStep
              number="7"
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
              Create another Invoice Payment
            </button>
            <Link
              className={styles.primaryButton}
              href={requestFeedbackHref("INVOICE_PAYMENT", request.id, "submitted")}
            >
              View in My Requests
            </Link>
          </div>
        </footer>
      </section>

      <p className={styles.note}>
        This request follows the workflow saved when submitted. Finance
        processes and closes the payment after bank approval.
      </p>
    </main>
  );
}

function WorkflowStep({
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
