"use client";
import { Fragment, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import {
  calculateBulkPaymentVoucherAmount,
  displayBulkPvDate,
  type BulkDirector,
  type BulkPaymentVoucherRow,
} from "@/domain/payment-vouchers/bulk-upload";
import { validateBulkPaymentVoucherRows } from "@/domain/payment-vouchers/bulk-validation";
import {
  validateBulkSheetOptions,
  bulkSheetAccountOptions,
  bulkManagerOptions,
  bulkManagerValue,
  type BulkSheetOptions,
} from "@/domain/payment-vouchers/bulk-google-sheet";
import { BulkVoucherRowEditor } from "./bulk-voucher-row-editor";
import styles from "./bulk-sheet-workspace.module.css";
type Props = {
  rows: BulkPaymentVoucherRow[];
  directors: BulkDirector[];
  onRowsChange: (rows: BulkPaymentVoucherRow[]) => void;
  onSelectionChange: (keys: string[]) => void;
  onBack: () => void;
  onConfirm: (rows: BulkPaymentVoucherRow[]) => Promise<void>;
  onSaveDraft: (rows: BulkPaymentVoucherRow[]) => Promise<void>;
};
const keyFor = (row: BulkPaymentVoucherRow) => row.sourceRowKey ?? row.rowId;
const money = (value: number) =>
  `RM ${value.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export function BulkSheetReviewPanel({
  rows,
  directors,
  onRowsChange,
  onSelectionChange,
  onBack,
  onConfirm,
  onSaveDraft,
}: Props) {
  const [selected, setSelected] = useState(() => new Set(rows.map(keyFor))),
    [editing, setEditing] = useState<string | null>(null);
  const [directory, setDirectory] = useState<BulkSheetOptions | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    onSelectionChange([...selected]);
  }, [selected, onSelectionChange]);
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/v1/payment-vouchers/bulk/google-sheet/options", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok)
          throw new Error(
            "Could not verify current payment choices. Go back and load the sheet again.",
          );
        const data = (await response.json()) as BulkSheetOptions;
        if (!controller.signal.aborted) setDirectory(data);
      })
      .catch((cause) => {
        if (!controller.signal.aborted)
          setError(cause instanceof Error ? cause.message : "Could not verify payment choices.");
      });
    return () => controller.abort();
  }, []);
  const validations = useMemo(
    () =>
      validateBulkPaymentVoucherRows(rows, directors).map((result, index) => {
        const issues = directory
          ? validateBulkSheetOptions(rows[index], directory).filter(
              (issue) =>
                issue.field !== "directorEmail" ||
                !directors.some((director) => director.email === rows[index].directorEmail),
            )
          : [];
        return {
          ...result,
          errors: [...result.errors, ...issues],
          isValid: result.isValid && !issues.length,
        };
      }),
    [rows, directors, directory],
  );
  const accounts = bulkSheetAccountOptions(directory);
  const chosen = rows.filter((row) => selected.has(keyFor(row))),
    ready = chosen.filter((row) => validations[rows.indexOf(row)].isValid);
  const total = chosen.reduce((sum, row) => sum + calculateBulkPaymentVoucherAmount(row), 0),
    directorCount = new Set(chosen.map((row) => row.directorEmail)).size;
  async function submit(draft: boolean) {
    if (!chosen.length || ready.length !== chosen.length || !directory || editing) return;
    setBusy(true);
    setError("");
    try {
      await (draft ? onSaveDraft(chosen) : onConfirm(chosen));
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not submit these vouchers. Please retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={styles.card} aria-label="Review vouchers">
      <header className={styles.heading}>
        <div>
          <h2>Review {rows.length} vouchers</h2>
          <p>
            Each ticked voucher becomes its own PV and goes to its Director for approval. Untick any
            you want to keep for later.
          </p>
        </div>
        <div className={styles.pills}>
          <span className={styles.badge} data-tone="success">
            {ready.length} ready
          </span>
          <span className={styles.badge}>{directorCount} Directors</span>
        </div>
      </header>
      <p className={styles.info}>
        Use Edit to correct a row here. Please also update your own Google Sheet so both copies stay
        in sync.
      </p>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <div className={`${styles.tableWrap} ${styles.reviewTableWrap}`}>
        <table className={`${styles.table} ${styles.reviewTable}`}>
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  aria-label="Select all review vouchers"
                  checked={chosen.length === rows.length && rows.length > 0}
                  disabled={busy}
                  onChange={(event) =>
                    setSelected(event.target.checked ? new Set(rows.map(keyFor)) : new Set())
                  }
                />
              </th>
              <th>#</th>
              <th>Pay to · Purpose</th>
              <th>Project · Sub-code</th>
              <th>Account code</th>
              <th>Director</th>
              <th className={styles.amount}>Amount</th>
              <th aria-label="Edit" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <Fragment key={keyFor(row)}>
                <tr data-selected={selected.has(keyFor(row))}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Select voucher row ${index + 1}`}
                      checked={selected.has(keyFor(row))}
                      disabled={busy}
                      onChange={() =>
                        setSelected((current) => {
                          const next = new Set(current);
                          if (next.has(keyFor(row))) next.delete(keyFor(row));
                          else next.add(keyFor(row));
                          return next;
                        })
                      }
                    />
                  </td>
                  <td>{index + 1}</td>
                  <td>
                    <strong>{row.recipientName}</strong>
                    <small>
                      {displayBulkPvDate(row.pvDate)} · {row.purpose}
                    </small>
                    {!validations[index].isValid && (
                      <small className={styles.error}>
                        {validations[index].errors.map((issue) => issue.message).join(" ")}
                      </small>
                    )}
                  </td>
                  <td>
                    {row.division}
                    <small>{row.projectSubCode || "No sub-code"}</small>
                    {directory?.requester?.role !== "director" && (
                      <small>
                        PM:{" "}
                        {bulkManagerOptions(row, directory).find(
                          (manager) => manager.id === bulkManagerValue(row, directory),
                        )?.name || "Choose Manager"}{" "}
                        · notified only
                      </small>
                    )}
                  </td>
                  <td>
                    {accounts.find((option) => option.value === row.accountCode)?.label ??
                      row.accountCode}
                  </td>
                  <td>
                    {directors.find((director) => director.email === row.directorEmail)?.name ??
                      row.directorEmail}
                  </td>
                  <td className={styles.amount}>{money(calculateBulkPaymentVoucherAmount(row))}</td>
                  <td>
                    <button
                      type="button"
                      className={styles.iconButton}
                      title="Edit"
                      aria-label={`Edit voucher row ${index + 1}`}
                      aria-expanded={editing === keyFor(row)}
                      disabled={busy || !directory}
                      onClick={() => setEditing(editing === keyFor(row) ? null : keyFor(row))}
                    >
                      <Image src="/assets/icons/edit.svg" alt="" width={16} height={16} />
                    </button>
                  </td>
                </tr>
                {editing === keyFor(row) && directory && (
                  <tr>
                    <td colSpan={8}>
                      <BulkVoucherRowEditor
                        row={row}
                        directory={directory}
                        directors={directors}
                        accounts={accounts}
                        onCancel={() => setEditing(null)}
                        onSave={(updated) => {
                          onRowsChange(
                            rows.map((item) => (keyFor(item) === keyFor(row) ? updated : item)),
                          );
                          setEditing(null);
                        }}
                      />
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <footer className={styles.footer}>
        <button type="button" className={styles.secondary} onClick={onBack} disabled={busy}>
          ← Back
        </button>
        <div>
          <strong>
            {chosen.length} selected · {money(total)}
          </strong>
          <small>
            Each voucher follows the existing Director approval workflow. Managers are notified.
          </small>
        </div>
        <button
          type="button"
          className={styles.secondary}
          disabled={
            busy ||
            !directory ||
            !chosen.length ||
            ready.length !== chosen.length ||
            Boolean(editing)
          }
          onClick={() => void submit(true)}
        >
          Save as draft
        </button>
        <button
          type="button"
          className={styles.primary}
          disabled={
            busy ||
            !directory ||
            !chosen.length ||
            ready.length !== chosen.length ||
            Boolean(editing)
          }
          onClick={() => void submit(false)}
        >
          {busy
            ? "Submitting…"
            : `Submit ${chosen.length} ${chosen.length === 1 ? "voucher" : "vouchers"}`}
        </button>
      </footer>
    </section>
  );
}
