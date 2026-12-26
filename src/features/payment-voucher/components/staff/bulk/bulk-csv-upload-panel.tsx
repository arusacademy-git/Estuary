"use client";

import { useEffect, useMemo, useState } from "react";
import {
  createRowsFromCsv,
  bulkSheetAccountOptions,
  bulkManagerValue,
  paymentVoucherTemplateCopyUrl,
  validateBulkSheetOptions,
  type BulkSheetOptions,
} from "@/domain/payment-vouchers/bulk-google-sheet";
import { validateBulkPaymentVoucherRows } from "@/domain/payment-vouchers/bulk-validation";
import { type BulkPaymentVoucherRow } from "@/domain/payment-vouchers/bulk-upload";
import { readBetaSession } from "@/lib/auth/beta-accounts";
import { useActiveDirectors } from "@/features/payment-request/components/shared/use-active-directors";
import {
  projectManagersFor,
  useProjectManagerDirectory,
} from "@/features/payment-request/components/shared/use-project-manager-directory";
import { BulkSheetAccountsPanel } from "./bulk-sheet-accounts-panel";
import styles from "./bulk-payment-voucher.module.css";

type Props = {
  initialRows?: BulkPaymentVoucherRow[];
  initialSourceUrl?: string;
  onContinue: (
    rows: BulkPaymentVoucherRow[],
    sourceUrl: string,
    allPendingRows?: BulkPaymentVoucherRow[],
  ) => void;
  onLoaded?: (loaded: boolean) => void;
  initialSelectionKeys?: string[];
};
type SheetData = {
  csv: string;
  sourceUrl: string;
  rowKeys: string[];
  submittedRowKeys: string[];
  submittedCount: number;
  pendingCount: number;
};
type SheetResponse = { data?: SheetData; error?: { message?: string } };

function pendingRowsFromSheet(
  data: SheetData,
  options: BulkSheetOptions,
  previous: BulkPaymentVoucherRow[] = [],
) {
  const candidates = createRowsFromCsv(data.csv, options, {
    completeInApp: true,
    ignoreSubmissionStatus: true,
    allowEmpty: true,
  });
  if (
    !Array.isArray(data.rowKeys) ||
    data.rowKeys.length !== candidates.length ||
    !Array.isArray(data.submittedRowKeys)
  )
    throw new Error("Could not verify submitted rows. Reload the Sheet and try again.");
  const submitted = new Set(data.submittedRowKeys),
    savedChoices = new Map(previous.map((row) => [row.sourceRowKey, row]));
  const rows = candidates
    .map((row, index) => {
      const sourceRowKey = data.rowKeys[index],
        saved = savedChoices.get(sourceRowKey);
      return {
        ...row,
        ...saved,
        rowId: row.rowId,
        sourceRowKey,
      };
    })
    .filter((row) => !submitted.has(row.sourceRowKey));
  if (rows.length > 100)
    throw new Error(
      "Load up to 100 pending payments at a time. Already submitted payments are hidden.",
    );
  return { rows, summary: { submitted: data.submittedCount, pending: rows.length } };
}

const templateUrl = paymentVoucherTemplateCopyUrl(
  process.env.NEXT_PUBLIC_PAYMENT_VOUCHER_TEMPLATE_SHEET_URL?.trim() ?? "",
);

export function BulkCsvUploadPanel({
  initialRows = [],
  initialSourceUrl = "",
  onContinue,
  onLoaded,
  initialSelectionKeys,
}: Props) {
  const [account] = useState(() => readBetaSession());
  const { directors, directorDirectoryError } = useActiveDirectors(account);
  const projects = useProjectManagerDirectory();
  const [sheetUrl, setSheetUrl] = useState(initialSourceUrl);
  const [loadedUrl, setLoadedUrl] = useState(initialSourceUrl);
  const [rows, setRows] = useState(initialRows);
  const [directory, setDirectory] = useState<BulkSheetOptions | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState<{ submitted: number; pending: number } | null>(null);

  useEffect(() => {
    onLoaded?.(rows.length > 0);
  }, [rows.length, onLoaded]);

  useEffect(() => {
    if (!initialRows.length || !initialSourceUrl) return;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    void Promise.all([
      fetch("/api/v1/payment-vouchers/bulk/google-sheet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: initialSourceUrl }),
        signal: controller.signal,
      }),
      fetch("/api/v1/payment-vouchers/bulk/google-sheet/options", {
        cache: "no-store",
        signal: controller.signal,
      }),
    ])
      .then(async ([response, optionsResponse]) => {
        const body = (await response.json()) as SheetResponse;
        if (!response.ok || !body.data)
          throw new Error(body.error?.message ?? "Could not verify submitted payments.");
        if (!optionsResponse.ok) throw new Error("Could not refresh payment choices.");
        const options = (await optionsResponse.json()) as BulkSheetOptions;
        const pending = pendingRowsFromSheet(body.data, options, initialRows);
        if (!controller.signal.aborted) {
          setRows(pending.rows);
          setSummary(pending.summary);
          setDirectory(options);
          setLoadedUrl(body.data.sourceUrl);
        }
      })
      .catch((cause) => {
        if (!controller.signal.aborted) {
          setRows([]);
          setDirectory(null);
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not verify submitted payments. Reload the Sheet.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [initialRows, initialSourceUrl]);

  const validations = useMemo(
    () =>
      validateBulkPaymentVoucherRows(rows, directors).map((result, index) => {
        if (!directory) return result;
        const issues = validateBulkSheetOptions(rows[index], directory).filter(
          (issue) =>
            issue.field !== "directorEmail" ||
            !account?.developer ||
            !directors.some((d) => d.email === rows[index].directorEmail && d.id !== account?.id),
        );
        const errors = [...result.errors, ...issues];
        return { ...result, errors, isValid: errors.length === 0 };
      }),
    [rows, directors, directory, account?.developer, account?.id],
  );
  const codes = bulkSheetAccountOptions(directory);

  async function loadSheet() {
    setError("");
    setSummary(null);
    setRows([]);
    setDirectory(null);
    setLoadedUrl("");
    setLoading(true);
    try {
      const [response, optionsResponse] = await Promise.all([
        fetch("/api/v1/payment-vouchers/bulk/google-sheet", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: sheetUrl.trim() }),
        }),
        fetch("/api/v1/payment-vouchers/bulk/google-sheet/options", { cache: "no-store" }),
      ]);
      const body = (await response.json()) as SheetResponse;
      if (!response.ok || !body.data)
        throw new Error(body.error?.message ?? "Could not load your Sheet.");
      if (!optionsResponse.ok)
        throw new Error("Could not load the project and account choices. Please try again.");
      const options = (await optionsResponse.json()) as BulkSheetOptions;
      const pending = pendingRowsFromSheet(body.data, options);
      setSummary(pending.summary);
      setRows(pending.rows);
      setDirectory(options);
      setLoadedUrl(body.data.sourceUrl);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load your Sheet.");
    } finally {
      setLoading(false);
    }
  }
  async function refreshAdminChoices() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/v1/payment-vouchers/bulk/google-sheet/options", {
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Could not refresh Admin choices. Please try again.");
      setDirectory((await response.json()) as BulkSheetOptions);
    } catch (cause) {
      setDirectory(null);
      setError(cause instanceof Error ? cause.message : "Could not refresh Admin choices.");
    } finally {
      setLoading(false);
    }
  }

  function update(
    rowId: string,
    field: "accountCode" | "directorEmail" | "projectManagerEmail" | "projectManagerId" | "projectSubCode",
    value: string,
  ) {
    setRows((current) =>
      current.map((row) => (row.rowId === rowId ? { ...row, [field]: field === "projectSubCode" ? value || undefined : value } : row)),
    );
  }

  return (
    <section className={`${styles.panel} ${styles.googleLinkPanel}`}>
      {rows.length === 0 && (
        <div className={styles.googleImportLayout}>
          <section className={styles.googleImportCard} aria-label="Google Sheet import">
            <div className={styles.googleImportStep}>
              <span className={styles.googleStepTile} aria-hidden="true">
                1
              </span>
              <div className={styles.googleStepBody}>
                <div className={styles.googleStepHeading}>
                  <div>
                    <h2>Make a copy of the template</h2>
                    <p>
                      Opens Google&apos;s “Make a copy” screen. Fill in the{" "}
                      <strong>Payment Vouchers</strong> tab, one voucher per row, with the project
                      name. Choose its sub-project code in Estuary after loading.
                    </p>
                  </div>
                  {templateUrl ? (
                    <a
                      className={styles.googleTemplateButton}
                      href={templateUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <svg viewBox="0 0 18 18" width="15" height="15" aria-hidden="true">
                        <rect
                          x="3"
                          y="2"
                          width="12"
                          height="14"
                          rx="2"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                        />
                        <path
                          d="M3 6h12M3 10h12M8 6v10"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.2"
                        />
                      </svg>
                      Open PV template sheet ↗
                    </a>
                  ) : (
                    <span role="status">Template link not configured</span>
                  )}
                </div>
              </div>
            </div>
            <div className={styles.googleImportStep}>
              <span className={styles.googleStepTile} aria-hidden="true">
                2
              </span>
              <div className={styles.googleStepBody}>
                <h2>Paste your copy&apos;s link</h2>
                <p>
                  Use the link of <strong>your own copy</strong>, opened on the Payment Vouchers
                  tab.
                </p>
                <div className={styles.googleCompactLinkRow}>
                  <label className={styles.googleCompactLink}>
                    <span className={styles.googleScreenReaderOnly}>
                      Your copied Google Sheets link
                    </span>
                    <span className={styles.googleLinkGlyph} aria-hidden="true">
                      ↗
                    </span>
                    <input
                      type="url"
                      value={sheetUrl}
                      disabled={loading}
                      placeholder="https://docs.google.com/spreadsheets/d/.../edit?gid=..."
                      onChange={(event) => {
                        setSheetUrl(event.target.value);
                        setRows([]);
                        setLoadedUrl("");
                        setDirectory(null);
                        setSummary(null);
                        setError("");
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    aria-label="Load Google Sheet"
                    className={styles.primary}
                    disabled={loading || !sheetUrl.trim()}
                    onClick={loadSheet}
                  >
                    {loading ? "Loading…" : "Load sheet"}
                  </button>
                </div>
                <small className={styles.googleSharingHint}>
                  Share your copy as <strong>Anyone with the link · Viewer</strong> so Estuary can
                  read it.
                </small>
                {(error || directorDirectoryError) && (
                  <p className={styles.notice} role="alert">
                    {error || directorDirectoryError}
                  </p>
                )}
              </div>
            </div>
          </section>
          <aside className={styles.googleImportAside} aria-label="Requester and Sheet checklist">
            <section>
              <h2>Submitting as</h2>
              <div className={styles.googleRequesterIdentity}>
                <span className={styles.googleRequesterAvatar} aria-hidden="true">
                  {(account?.name || "Requester")
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((word) => word[0])
                    .join("")
                    .toUpperCase()}
                </span>
                <div>
                  <strong>{account?.name || "Requester"}</strong>
                  <label>
                    <span className={styles.googleScreenReaderOnly}>Requester email</span>
                    <input type="email" value={account?.email ?? ""} readOnly />
                  </label>
                </div>
              </div>
              <p>Every voucher in the sheet is submitted under your signed-in account.</p>
            </section>
            <section>
              <h2>Columns the Sheet needs</h2>
              <ul className={styles.googleSheetChecklist}>
                {[
                  "Pay to (name)",
                  "Bank and account number",
                  "Amount (RM)",
                  "Purpose",
                  "Project Name (choose sub-code in Estuary after loading)",
                ].map((item) => (
                  <li key={item}>
                    <span aria-hidden="true">✓</span>
                    {item}
                  </li>
                ))}
              </ul>
              <p>Account codes are chosen after the sheet loads.</p>
            </section>
          </aside>
        </div>
      )}
      {summary && (
        <p role="status" className={styles.copy}>
          {summary.submitted > 0
            ? `${summary.submitted} already submitted ${summary.submitted === 1 ? "payment hidden" : "payments hidden"}. `
            : ""}
          {summary.pending === 0
            ? summary.submitted > 0
              ? "All payments in this Sheet are already submitted. No pending payments."
              : "No payment rows found in this Sheet."
            : `${summary.pending} pending or previously failed ${summary.pending === 1 ? "payment" : "payments"} available.`}
        </p>
      )}
      {rows.length > 0 && (
        <BulkSheetAccountsPanel
          rows={rows}
          validations={validations}
          directors={directors.filter((director) => director.id !== account?.id)}
          accounts={codes}
          directory={directory}
          busy={loading || !directory || Boolean(directorDirectoryError)}
          onChange={update}
          onRefresh={refreshAdminChoices}
          refreshing={loading}
          managerFor={(row) =>
            projectManagersFor(projects, [row.division])
              .map((manager) => manager.name)
              .join(", ") ||
            directory?.projects.find((project) => project.code === row.division)?.managerEmail ||
            "Not assigned"
          }
          onBack={() => {
            setRows([]);
            setSummary(null);
            setLoadedUrl("");
          }}
          initialSelectionKeys={loadedUrl === initialSourceUrl ? initialSelectionKeys : undefined}
          onReview={(selected) =>
            onContinue(
              selected.map((row) => ({
                ...row,
                projectManagerId: bulkManagerValue(row, directory) || undefined,
                projectManagerEmail: "",
              })),
              loadedUrl,
              rows,
            )
          }
        />
      )}
    </section>
  );
}
