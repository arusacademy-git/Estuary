"use client";

import type { CashAdvanceRecord } from "@/domain/payment-requests/cash-advance/types";
import Link from "next/link";
import { CashAdvanceProgress } from "./cash-advance-progress";
import { CashAdvanceReviewDetails } from "./shared/cash-advance-review-details";
import styles from "./cash-advance.module.css";

const date = (value?: string) =>
  value
    ? new Intl.DateTimeFormat("en-MY", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(new Date(value))
    : "—";

export function CashAdvanceDetail({
  record,
  actions,
  backHref = "/beta/payment-records",
  embedded = false,
  railFooter,
}: {
  record: CashAdvanceRecord;
  actions?: React.ReactNode;
  backHref?: string;
  embedded?: boolean;
  railFooter?: React.ReactNode;
}) {
  return (
    <div className={styles.detailPage}>
      {!embedded && (
        <Link className={styles.backLink} href={backHref}>
          ← Back to Cash Advances
        </Link>
      )}
      <div className={styles.layout}>
        <CashAdvanceReviewDetails mode="finance" record={record} />
        <aside className={styles.rail}>
          {record.status !== "REJECTED" &&
            (record.paymentDueAt || record.reconciliationDueAt) && (
              <section className={`${styles.sideCard} ${styles.deadlineCard}`}>
                <h3>Process deadlines</h3>
                {record.paymentDueAt && (
                  <p>
                    Payment made due:{" "}
                    {new Date(record.paymentDueAt).toLocaleString("en-MY", {
                      timeZone: "Asia/Kuala_Lumpur",
                    })}{" "}
                    · 24 elapsed hours from submission
                    {record.paymentMadeAt ? " · bank approval recorded" : ""}.
                  </p>
                )}
                {record.reconciliationDueAt && (
                  <p>
                    Requester reconciliation and Finance verification must both
                    finish by{" "}
                    {new Date(record.reconciliationDueAt).toLocaleString(
                      "en-MY",
                      { timeZone: "Asia/Kuala_Lumpur" },
                    )}{" "}
                    · 30 calendar days from payment.
                  </p>
                )}
              </section>
            )}
          {record.status === "REJECTED" ? (
            <section className={styles.returnBlock}>
              <strong>Rejected and closed</strong>
              <p>{record.returnRemarks}</p>
              <p>
                Rejected requests cannot be edited. Start a new Cash Advance
                request if payment is still needed.
              </p>
              {actions}
            </section>
          ) : record.status === "RETURNED_TO_STAFF" ? (
            <section className={styles.returnBlock}>
              <div>
                <strong>Action required</strong>
                <span>Returned {date(record.returnedAt)}</span>
              </div>
              <small>Reviewer&apos;s remarks</small>
              <p>
                {record.returnRemarks ||
                  "Please review the request and submit the required corrections."}
              </p>
              <span className={styles.returnGuidance}>
                Correct the reconciliation details and resubmit to resume
                processing.
              </span>
              {actions}
            </section>
          ) : (
            actions
          )}
          {embedded ? railFooter : <CashAdvanceProgress record={record} />}
        </aside>
      </div>
    </div>
  );
}
