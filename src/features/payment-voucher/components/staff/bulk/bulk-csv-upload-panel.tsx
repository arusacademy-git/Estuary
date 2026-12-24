"use client";

import { useMemo, useState } from "react";

import { createRowsFromCsv, validateBulkSheetOptions, type BulkSheetOptions } from "@/domain/payment-vouchers/bulk-google-sheet";
import { validateBulkPaymentVoucherRows } from "@/domain/payment-vouchers/bulk-validation";
import { readBetaSession } from "@/lib/auth/beta-accounts";
import { useActiveDirectors } from "@/features/payment-request/components/shared/use-active-directors";
import { displayBulkPvDate, type BulkPaymentVoucherRow } from "@/domain/payment-vouchers/bulk-upload";

import styles from "./bulk-payment-voucher.module.css";

type Props = {
  initialRows?: BulkPaymentVoucherRow[];
  initialSourceUrl?: string;
  onContinue: (rows: BulkPaymentVoucherRow[], sourceUrl: string) => void;
};

const paymentVoucherTemplateUrl =
  process.env.NEXT_PUBLIC_PAYMENT_VOUCHER_TEMPLATE_SHEET_URL?.trim() ?? "";

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(amount);
}

export function BulkCsvUploadPanel({
  initialRows = [],
  initialSourceUrl = "",
  onContinue,
}: Props) {
  const [account] = useState(() => readBetaSession());
  const { directors, directorDirectoryError } = useActiveDirectors(account);
  const [sheetUrl, setSheetUrl] = useState(initialSourceUrl);
  const [parsedRows, setParsedRows] =
    useState<BulkPaymentVoucherRow[]>(initialRows);
  const [isLoading, setIsLoading] = useState(false);
  const [loadedUrl, setLoadedUrl] = useState(initialSourceUrl);
  const [errorMessage, setErrorMessage] = useState("");
  const [refreshCode, setRefreshCode] = useState("");
  const [codePurpose, setCodePurpose] = useState<"options" | "transfer">("options");
  const [directory, setDirectory] = useState<BulkSheetOptions | null>(null);

  async function getRefreshCode(purpose: "options" | "transfer") {
    setErrorMessage("");
    setRefreshCode("");
    setCodePurpose(purpose);
    try {
      const response = await fetch("/api/v1/payment-vouchers/bulk/google-sheet/options", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ purpose }),
      });
      const body = (await response.json()) as { code?: string; message?: string };
      if (!response.ok || !body.code) {
        throw new Error(body.message ?? "Could not get a Sheet refresh code.");
      }
      setRefreshCode(body.code);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Could not get a Sheet refresh code.");
    }
  }

  const validations = useMemo(
    () => validateBulkPaymentVoucherRows(parsedRows, directors).map((result, index) => {
      if (!directory) return result;
      const errors = [...result.errors, ...validateBulkSheetOptions(parsedRows[index], directory)];
      return { ...result, errors, isValid: errors.length === 0 };
    }),
    [parsedRows, directors, directory],
  );
  const validationById = useMemo(
    () =>
      new Map(validations.map((validation) => [validation.rowId, validation])),
    [validations],
  );
  const validCount = validations.filter(
    (validation) => validation.isValid,
  ).length;
  const invalidCount = validations.length - validCount;
  const directoryErrors = directory
    ? parsedRows.flatMap((row, index) =>
        validateBulkSheetOptions(row, directory).map(({ message }) => `Voucher ${index + 1}: ${message}`),
      )
    : [];

  async function loadSheet() {
    setErrorMessage("");
    setParsedRows([]);
    setLoadedUrl("");
    if (!sheetUrl.trim()) {
      setErrorMessage("Paste a Google Sheets link first.");
      return;
    }
    setIsLoading(true);
    try {
      const [response, optionsResponse] = await Promise.all([fetch(
        "/api/v1/payment-vouchers/bulk/google-sheet",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: sheetUrl.trim() }),
        },
      ), fetch("/api/v1/payment-vouchers/bulk/google-sheet/options", { cache: "no-store" })]);
      const body = (await response.json()) as {
        data?: { csv: string; sourceUrl: string };
        error?: { message?: string };
      };
      if (!response.ok || !body.data) {
        throw new Error(
          body.error?.message ?? "Unable to read the Google Sheet.",
        );
      }
      if (!optionsResponse.ok) throw new Error("Could not load current Estuary dropdowns.");
      const currentDirectory = await optionsResponse.json() as BulkSheetOptions;
      setParsedRows(createRowsFromCsv(body.data.csv, currentDirectory));
      setDirectory(currentDirectory);
      setLoadedUrl(body.data.sourceUrl);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to read the Google Sheet.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <section className={styles.panel}>
      {directorDirectoryError && <div className={styles.notice} role="alert">{directorDirectoryError}</div>}
      <div className={styles.pageHeading}>
        <div>
          <p className={styles.status}>Multiple Payment Vouchers</p>
          <h1>Import from Google Sheets</h1>
          <p className={styles.copy}>
            Open the master PV template, make your working copy, then paste the
            completed sheet link for validation before any draft Payment
            Vouchers are created.
          </p>
        </div>
      </div>

      {errorMessage && (
        <div className={styles.notice} role="alert">
          {errorMessage}
        </div>
      )}
      {directoryErrors.length > 0 && (
        <div className={styles.notice} role="alert">
          <strong>Refresh the dropdowns, correct these rows, and reload the sheet.</strong>
          <ul>{directoryErrors.map((error) => <li key={error}>{error}</li>)}</ul>
        </div>
      )}

      <aside
        className={`${styles.templateSheetCallout} ${styles.numberedTemplateStep}`}
      >
        <span className={styles.sheetStepNumber}>1</span>
        <div>
          <span>Official template</span>
          <h2>Payment Voucher master sheet</h2>
          <p>
            Open the standard Google Sheet template in a new tab, make a copy
            for your batch. Enter PV dates as DD/MM/YYYY and recipient ICs as
            YYMMDD-XX-XXXX.
          </p>
        </div>
        {paymentVoucherTemplateUrl ? (
          <a href={paymentVoucherTemplateUrl} rel="noreferrer" target="_blank">
            Open PV template sheet ↗
          </a>
        ) : (
          <span className={styles.templateSheetUnavailable}>
            PV template link not configured
          </span>
        )}
      </aside>

      <div className={styles.googleSheetForm}>
        <button className={styles.secondaryButton} type="button" onClick={() => getRefreshCode("options")}>
          Get dropdown refresh code
        </button>
        <button className={styles.secondaryButton} type="button" onClick={() => getRefreshCode("transfer")}>
          Get private Sheet code
        </button>
        {refreshCode && (
          <label className={styles.googleSheetField}>
            <span>{codePurpose === "options"
              ? "Copy this code into Estuary → Refresh dropdowns in Google Sheets."
              : "Use this code in Estuary → Send private Sheet for import or Update submission status in Google Sheets."} It expires in five minutes.</span>
            <input readOnly value={refreshCode} onFocus={(event) => event.target.select()} />
          </label>
        )}
      </div>

      <section className={`${styles.formSection} ${styles.completedSheetStep}`}>
        <div className={styles.numberedSectionHeading}>
          <span className={styles.sheetStepNumber}>2</span>
          <div className={styles.sectionHeading}>
            <p>Completed working copy</p>
            <h2>Attach your completed sheet link</h2>
            <div className={styles.sheetGuidance}>
              <span>
                In your copy, use Estuary → Send private Sheet for import, then
                paste the link here. You can keep the copy restricted.
              </span>
              <span>
                After submission, use Estuary → Update submission status to mark
                rows that received a PV number.
              </span>
            </div>
          </div>
        </div>
        <div className={styles.googleSheetForm}>
          <label className={styles.googleSheetField}>
            <span>Google Sheets link</span>
            <input
              type="url"
              value={sheetUrl}
              disabled={isLoading}
              placeholder="https://docs.google.com/spreadsheets/d/.../edit?gid=0"
              onChange={(event) => {
                setSheetUrl(event.target.value);
                setParsedRows([]);
                setLoadedUrl("");
                setErrorMessage("");
              }}
            />
            <small>
              Paste the sharing link for your completed copy—not the master
              template.
            </small>
          </label>
          <button
            className={styles.loadSheetButton}
            type="button"
            disabled={isLoading || !sheetUrl.trim()}
            onClick={loadSheet}
          >
            {isLoading ? "Loading sheet…" : "Load Google Sheet"}
          </button>
        </div>
      </section>

      {parsedRows.length > 0 && (
        <section className={styles.formSection}>
          <div className={styles.sectionHeading}>
            <p>Step 3</p>
            <h2>
              {parsedRows.length} {parsedRows.length === 1 ? "row" : "rows"}{" "}
              loaded
            </h2>
            <span>
              Review the linked rows before continuing to the complete bulk
              preview.
            </span>
          </div>
          <div className={styles.summaryStats}>
            <div className={styles.summaryStat}>
              <span>Total rows</span>
              <strong>{parsedRows.length}</strong>
            </div>
            <div className={styles.summaryStat}>
              <span>Valid</span>
              <strong>{validCount}</strong>
            </div>
            <div className={styles.summaryStat}>
              <span>Need attention</span>
              <strong>{invalidCount}</strong>
            </div>
          </div>
          <div className={styles.sheetPreviewWrapper}>
            <table className={styles.sheetPreviewTable}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>PV date</th>
                  <th>Recipient</th>
                  <th>Project</th>
                  <th>Director</th>
                  <th>Purpose</th>
                  <th>Amount</th>
                  <th>Validation</th>
                </tr>
              </thead>
              <tbody>
                {parsedRows.map((row, index) => {
                  const validation = validationById.get(row.rowId);
                  return (
                    <tr key={row.rowId}>
                      <td>{index + 1}</td>
                      <td>{displayBulkPvDate(row.pvDate) || "—"}</td>
                      <td>
                        <strong>{row.recipientName || "—"}</strong>
                        <small>{row.recipientEmail}</small>
                      </td>
                      <td>{row.division || "—"}</td>
                      <td>{row.directorEmail || "—"}</td>
                      <td>{row.purpose || "—"}</td>
                      <td>{formatCurrency(validation?.amount ?? 0)}</td>
                      <td>
                        <span
                          className={
                            validation?.isValid
                              ? styles.sheetValidBadge
                              : styles.sheetInvalidBadge
                          }
                        >
                          {validation?.isValid
                            ? "Valid"
                            : `${validation?.errors.length ?? 0} issues`}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className={styles.sheetSource}>
            Source:{" "}
            <a href={loadedUrl} target="_blank" rel="noreferrer">
              Open linked Google Sheet ↗
            </a>
          </p>
          <p className={styles.copy}>
            Rows needing attention remain visible but cannot be selected when
            submitting vouchers.
          </p>
        </section>
      )}

      {parsedRows.length > 0 && (
        <footer className={styles.formActions}>
          <button
            className={styles.primary}
            disabled={isLoading || directoryErrors.length > 0}
            type="button"
            onClick={() => onContinue(parsedRows, loadedUrl)}
          >
            Continue to preview
          </button>
        </footer>
      )}
    </section>
  );
}
