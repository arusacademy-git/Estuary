"use client";

import {
  bulkManagerOptions,
  bulkManagerValue,
  validateBulkManagerRouting,
  type BulkSheetOptions,
} from "@/domain/payment-vouchers/bulk-google-sheet";
import { useEffect, useMemo, useState } from "react";

import {
  calculateBulkPaymentVoucherAmount,
  displayBulkPvDate,
  validateBulkPaymentVoucherRows,
} from "@/domain/payment-vouchers/bulk-upload";

import type { BulkPaymentVoucherRow, BulkDirector } from "@/domain/payment-vouchers/bulk-upload";

import styles from "./bulk-payment-voucher.module.css";

type BulkPreviewPanelProps = {
  rows: BulkPaymentVoucherRow[];
  directors: BulkDirector[];

  source: "spreadsheet" | "manual";

  onBack: () => void;

  onConfirm: (selectedRows: BulkPaymentVoucherRow[]) => void | Promise<void>;

  onSaveDraft: (selectedRows: BulkPaymentVoucherRow[]) => void | Promise<void>;
};

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(amount);
}

export function BulkPreviewPanel({
  rows,
  directors,
  onBack,
  onConfirm,
  onSaveDraft,
}: BulkPreviewPanelProps) {
  const [directory, setDirectory] = useState<BulkSheetOptions | null>(null);
  const [directoryError, setDirectoryError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/v1/payment-vouchers/bulk/google-sheet/options", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not verify payment routing. Go back and reload.");
        const data = (await response.json()) as BulkSheetOptions;
        if (!controller.signal.aborted) setDirectory(data);
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setDirectoryError(error instanceof Error ? error.message : "Could not verify routing.");
      });
    return () => controller.abort();
  }, []);
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(new Set());

  const [isSubmitting, setIsSubmitting] = useState(false);

  const [errorMessage, setErrorMessage] = useState("");

  const validations = useMemo(
    () =>
      validateBulkPaymentVoucherRows(rows, directors).map((result, index) => {
        const issues = directory ? validateBulkManagerRouting(rows[index], directory) : [];
        return {
          ...result,
          errors: [...result.errors, ...issues],
          isValid: result.isValid && issues.length === 0,
        };
      }),
    [rows, directors, directory],
  );

  const validationByRowId = useMemo(
    () => new Map(validations.map((validation) => [validation.rowId, validation])),
    [validations],
  );

  const validRows = useMemo(
    () =>
      rows.filter((row) => {
        return validationByRowId.get(row.rowId)?.isValid === true;
      }),
    [rows, validationByRowId],
  );

  const invalidRows = useMemo(
    () =>
      rows.filter((row) => {
        return validationByRowId.get(row.rowId)?.isValid !== true;
      }),
    [rows, validationByRowId],
  );

  /*
   * Select all valid rows when the preview
   * is first opened. Invalid rows remain
   * unselected and disabled.
   */
  useEffect(() => {
    setSelectedRowIds(new Set(validRows.map((row) => row.rowId)));
  }, [validRows]);

  const selectedRows = useMemo(
    () => rows.filter((row) => selectedRowIds.has(row.rowId)),
    [rows, selectedRowIds],
  );

  const selectedAmount = useMemo(
    () => selectedRows.reduce((total, row) => total + calculateBulkPaymentVoucherAmount(row), 0),
    [selectedRows],
  );

  const allValidSelected =
    validRows.length > 0 && validRows.every((row) => selectedRowIds.has(row.rowId));

  function toggleRow(rowId: string) {
    const validation = validationByRowId.get(rowId);

    if (!validation?.isValid) {
      return;
    }

    setSelectedRowIds((currentSelection) => {
      const nextSelection = new Set(currentSelection);

      if (nextSelection.has(rowId)) {
        nextSelection.delete(rowId);
      } else {
        nextSelection.add(rowId);
      }

      return nextSelection;
    });

    setErrorMessage("");
  }

  function toggleAllValidRows() {
    if (allValidSelected) {
      setSelectedRowIds(new Set());

      return;
    }

    setSelectedRowIds(new Set(validRows.map((row) => row.rowId)));
  }

  async function handleConfirm() {
    setErrorMessage("");

    if (selectedRows.length === 0) {
      setErrorMessage("Select at least one valid Payment Voucher.");

      return;
    }

    setIsSubmitting(true);

    try {
      await onConfirm(selectedRows);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to create the draft Payment Vouchers.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSaveDraft() {
    setErrorMessage("");
    if (!directory || directoryError) {
      setErrorMessage(directoryError || "Payment routing is still loading.");
      return;
    }
    if (selectedRows.length === 0) {
      setErrorMessage("Select at least one valid Payment Voucher.");
      return;
    }
    setIsSubmitting(true);
    try {
      await onSaveDraft(selectedRows);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to save the Payment Voucher batch draft.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className={styles.bulkReviewPage}>
      <header className={styles.bulkReviewPageHeader}>
        <div>
          <p className={styles.bulkBreadcrumb}>
            Payment Request › Payment Voucher › Multiple vouchers
          </p>
          <h1>Review {rows.length} Payment Vouchers</h1>
          <p>
            Check each voucher, then submit. Each selected voucher becomes its own PV and goes to
            the Director for approval.
          </p>
        </div>

        <ol className={styles.bulkReviewSteps} aria-label="Submission progress">
          <li data-state="complete">
            <span>✓</span>Enter
          </li>
          <li data-state="active">
            <span>2</span>Review
          </li>
          <li>
            <span>3</span>Submit
          </li>
        </ol>
      </header>

      {errorMessage && (
        <div className={styles.notice} role="alert">
          {errorMessage}
        </div>
      )}

      <section className={styles.bulkReviewCard}>
        <div className={styles.compactReviewToolbar}>
          <div className={styles.reviewCounts}>
            <strong>
              {rows.length} {rows.length === 1 ? "voucher" : "vouchers"}
            </strong>
            <span data-tone="ready">{validRows.length} ready</span>
            {invalidRows.length > 0 && (
              <span data-tone="warning">{invalidRows.length} needs fixing</span>
            )}
          </div>

          <div className={styles.compactReviewToolbarActions}>
            <button className={styles.secondaryButton} onClick={onBack} type="button">
              + Add voucher
            </button>
            <button className={styles.changeBulkMethodButton} onClick={onBack} type="button">
              Change method
            </button>
          </div>
        </div>

        <div className={styles.previewTableWrapper}>
          <table className={`${styles.previewTable} ${styles.compactReviewTable}`}>
            <thead>
              <tr>
                <th>
                  <input
                    aria-label="Select all valid vouchers"
                    checked={allValidSelected}
                    disabled={validRows.length === 0 || isSubmitting || !directory}
                    onChange={toggleAllValidRows}
                    type="checkbox"
                  />
                </th>
                <th>Recipient</th>
                <th>PV date</th>
                <th>Project</th>
                <th>Sub-project code</th>
                <th>Director</th>
                <th>Purpose</th>
                <th>Amount</th>
                <th>Status</th>
                <th aria-label="Edit" />
              </tr>
            </thead>

            <tbody>
              {rows.map((row, index) => {
                const validation = validationByRowId.get(row.rowId);
                const isValid = validation?.isValid === true;
                const isSelected = selectedRowIds.has(row.rowId);
                const director = directors.find(
                  (account) =>
                    account.email.toLowerCase() === row.directorEmail.trim().toLowerCase(),
                );

                return (
                  <tr data-valid={isValid} key={row.rowId}>
                    <td>
                      <input
                        aria-label={`Select voucher row ${index + 1}`}
                        checked={isSelected}
                        disabled={!isValid || isSubmitting || !directory}
                        onChange={() => toggleRow(row.rowId)}
                        type="checkbox"
                      />
                    </td>
                    <td>
                      <strong>{row.recipientName || "Missing recipient"}</strong>
                      <small>{row.recipientEmail || "No email"}</small>
                    </td>
                    <td>{displayBulkPvDate(row.pvDate) || "—"}</td>
                    <td>
                      {row.division || "—"}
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
                    <td>{row.projectSubCode || "—"}</td>
                    <td>
                      <strong>{director?.name ?? "Director not found"}</strong>
                      <small>{row.directorEmail || "No email"}</small>
                    </td>
                    <td title={row.purpose}>{row.purpose || "—"}</td>
                    <td>
                      <strong>{formatCurrency(calculateBulkPaymentVoucherAmount(row))}</strong>
                    </td>
                    <td>
                      <span
                        className={styles.reviewStatusBadge}
                        data-tone={isValid ? "ready" : "warning"}
                      >
                        {isValid ? "Ready" : "Needs fixing"}
                      </span>
                      {!isValid && (
                        <small className={styles.reviewErrorText}>
                          {validation?.errors[0]?.message ?? "Complete the missing information"}
                        </small>
                      )}
                    </td>
                    <td>
                      <button
                        aria-label={`Edit ${row.recipientName || `voucher ${index + 1}`}`}
                        className={styles.editVoucherButton}
                        onClick={onBack}
                        type="button"
                      >
                        ✎
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <footer className={styles.bulkReviewActionBar}>
        <div>
          <strong>
            {selectedRows.length} selected · {formatCurrency(selectedAmount)}
          </strong>
          <p>
            {invalidRows.length > 0
              ? `${invalidRows.length} voucher ${invalidRows.length === 1 ? "needs" : "need"} fixing and will not be submitted.`
              : "All selected vouchers are ready to submit."}
          </p>
        </div>

        <div className={styles.bulkReviewActionButtons}>
          <button
            className={styles.textButton}
            disabled={isSubmitting}
            onClick={onBack}
            type="button"
          >
            Back
          </button>
          <button
            className={styles.secondaryButton}
            disabled={
              selectedRows.length === 0 || isSubmitting || !directory || Boolean(directoryError)
            }
            onClick={handleSaveDraft}
            type="button"
          >
            {isSubmitting ? "Saving…" : "Save as draft"}
          </button>
          <button
            className={styles.primaryButton}
            disabled={
              selectedRows.length === 0 || isSubmitting || !directory || Boolean(directoryError)
            }
            onClick={handleConfirm}
            type="button"
          >
            {isSubmitting
              ? "Submitting…"
              : `Submit ${selectedRows.length} ${selectedRows.length === 1 ? "voucher" : "vouchers"}`}
          </button>
        </div>
      </footer>
    </section>
  );
}
