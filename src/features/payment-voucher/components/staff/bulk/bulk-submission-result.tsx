"use client";
import { requestFeedbackHref } from "@/features/payment-request/components/shared/approval-result-banner";
import { useState } from "react";
import Link from "next/link";
import type { BulkVoucherResult } from "@/domain/payment-vouchers/bulk-voucher-job";
import {
  calculateBulkPaymentVoucherAmount,
  type BulkDirector,
  type BulkPaymentVoucherRow,
} from "@/domain/payment-vouchers/bulk-upload";
import { printBulkVoucherSummary } from "./print-bulk-voucher-summary";
import styles from "./bulk-sheet-workspace.module.css";
type Props = {
  batch: BulkVoucherResult;
  directors: BulkDirector[];
  fallbackRows?: BulkPaymentVoucherRow[];
  busy: boolean;
  error: string;
  onRetry: () => void;
  onCreateMore: () => void;
};
const money = (value: number) =>
  `RM ${value.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export function BulkSubmissionResult({
  batch,
  directors,
  fallbackRows = [],
  busy,
  error,
  onRetry,
  onCreateMore,
}: Props) {
  const [printError, setPrintError] = useState("");
  const submitted = batch.items.filter((item) => item.voucherId && item.voucherNumber),
    failed = batch.items.filter((item) => !item.voucherId && item.error),
    working = batch.status === "PENDING" || batch.status === "RUNNING";
  const title = working
    ? "Submitting Payment Vouchers"
    : submitted.length === batch.items.length
      ? `${submitted.length} Payment Vouchers submitted`
      : `${submitted.length} of ${batch.items.length} vouchers submitted`;
  const detailsFor = (index: number) => {
    const item = batch.items[index],
      row = fallbackRows[item.number - 1];
    return (
      item.details ??
      (row
        ? {
            pvDate: row.pvDate,
            purpose: row.purpose,
            division: row.division,
            projectSubCode: row.projectSubCode,
            directorId:
              directors.find((director) => director.email === row.directorEmail)?.id ?? "",
            amount: calculateBulkPaymentVoucherAmount(row),
          }
        : undefined)
    );
  };
  const savedDetails = batch.items.flatMap((item, index) =>
      item.voucherId && item.voucherNumber ? [detailsFor(index)] : [],
    ),
    hasTotal = savedDetails.every(Boolean);
  const total = savedDetails.reduce((sum, item) => sum + (item?.amount ?? 0), 0),
    directorCount = new Set(
      savedDetails.flatMap((item) => (item?.directorId ? [item.directorId] : [])),
    ).size;
  const printRows = batch.items.map((item, index) => {
    const details = detailsFor(index);
    return {
      number: item.voucherNumber ?? "Not created",
      recipient: item.recipientName,
      purpose: details?.purpose ?? "",
      project: details
        ? `${details.division}${details.projectSubCode ? " · " + details.projectSubCode : ""}`
        : "Not recorded",
      director:
        directors.find((director) => director.id === details?.directorId)?.name ??
        "Assigned Director",
      amount: details ? money(details.amount) : "Not recorded",
      status:
        item.voucherId && item.voucherNumber
          ? "Submitted"
          : item.error
            ? "Failed — retry"
            : "Waiting",
    };
  });
  return (
    <div className={styles.result}>
      <section className={styles.card}>
        <header className={styles.heading}>
          <div>
            <p className={styles.eyebrow}>
              PV ·{" "}
              {working
                ? "Submission in progress"
                : failed.length
                  ? "Partly submitted"
                  : "Submission confirmed"}
            </p>
            <h1>{title}</h1>
            <p>
              {working
                ? "Keep this page open while Estuary saves each voucher."
                : failed.length
                  ? "The saved vouchers have their PV numbers. Unsuccessful rows are retained in this batch for retry."
                  : "Each voucher has its own PV number and has been submitted for approval."}
            </p>
          </div>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.secondary}
              title="Print or save summary as PDF"
              onClick={() => {
                try {
                  printBulkVoucherSummary(title, printRows);
                  setPrintError("");
                } catch (cause) {
                  setPrintError(cause instanceof Error ? cause.message : "Could not open summary.");
                }
              }}
            >
              ↓ Summary PDF
            </button>
            <Link className={styles.primary} href={requestFeedbackHref("PAYMENT_VOUCHER", submitted.flatMap((item) => item.voucherId ? [item.voucherId] : []), failed.length ? "partial" : "bulk")}>
              View in My Requests
            </Link>
          </div>
        </header>
        <div className={styles.stats}>
          <div>
            <span>Submitted</span>
            <strong>
              {submitted.length} of {batch.items.length}
            </strong>
          </div>
          <div>
            <span>Total submitted</span>
            <strong>{hasTotal ? money(total) : "Not recorded"}</strong>
          </div>
          <div>
            <span>Directors assigned</span>
            <strong>{directorCount || "—"}</strong>
          </div>
          <div>
            <span>{failed.length ? "Failed · retained for retry" : "Remaining"}</span>
            <strong className={failed.length ? styles.error : undefined}>
              {failed.length || batch.items.length - submitted.length}
            </strong>
          </div>
        </div>
      </section>
      {(error || printError) && (
        <p role="alert" className={styles.failure}>
          {error || printError}
        </p>
      )}
      {failed.length > 0 && (
        <div className={styles.failure}>
          <div>
            <strong>
              {failed.length} {failed.length === 1 ? "voucher did not" : "vouchers did not"} go
              through.
            </strong>{" "}
            Successful PVs will not be created again. Retry the unfinished rows, or load the Sheet
            again to correct them.
          </div>
          {batch.canResume && (
            <button type="button" className={styles.danger} disabled={busy} onClick={onRetry}>
              Retry {failed.length} {failed.length === 1 ? "voucher" : "vouchers"}
            </button>
          )}
        </div>
      )}
      <section className={styles.card}>
        <header className={styles.heading}>
          <h2>Submitted vouchers</h2>
          <p>Each saved PV has its own number. Use it when you follow up.</p>
        </header>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>PV number</th>
                <th>Pay to · Purpose</th>
                <th>Project</th>
                <th>Director</th>
                <th className={styles.amount}>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {batch.items.map((item, index) => (
                <tr key={item.number} data-failed={Boolean(item.error && !item.voucherId)}>
                  <td>
                    {item.voucherId && item.voucherNumber ? (
                      <Link href={`/beta/payment-vouchers/${encodeURIComponent(item.voucherId)}`}>
                        {item.voucherNumber}
                      </Link>
                    ) : (
                      <strong className={item.error ? styles.error : undefined}>
                        {item.error ? "Not created" : "Waiting"}
                      </strong>
                    )}
                  </td>
                  <td>
                    <strong>{item.recipientName}</strong>
                    <small>{printRows[index].purpose}</small>
                  </td>
                  <td>{printRows[index].project}</td>
                  <td>{printRows[index].director}</td>
                  <td className={styles.amount}>{printRows[index].amount}</td>
                  <td>
                    <span
                      className={styles.badge}
                      data-tone={item.voucherId ? "purple" : item.error ? "danger" : "warning"}
                    >
                      {item.voucherId ? "Submitted" : item.error ? "Failed · retry" : "Waiting"}
                    </span>
                    {item.error && !item.voucherId && (
                      <small className={styles.error}>{item.error}</small>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <footer className={styles.footer}>
          <p>What happens next: Director review → Finance processing → request progress updates.</p>
          {working && batch.canResume && (
            <button type="button" className={styles.secondary} disabled={busy} onClick={onRetry}>
              Resume submission
            </button>
          )}
          <button type="button" className={styles.secondary} onClick={onCreateMore}>
            + Create more vouchers
          </button>
        </footer>
      </section>
    </div>
  );
}
