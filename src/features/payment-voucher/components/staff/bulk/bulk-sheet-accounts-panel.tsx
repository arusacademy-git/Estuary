"use client";
import {
  bulkManagerOptions,
  bulkManagerValue,
  type BulkSheetOptions,
} from "@/domain/payment-vouchers/bulk-google-sheet";
import { useState } from "react";
import type {
  BulkDirector,
  BulkPaymentVoucherRow,
  BulkRowValidationResult,
} from "@/domain/payment-vouchers/bulk-upload";
import {
  calculateBulkPaymentVoucherAmount,
  displayBulkPvDate,
} from "@/domain/payment-vouchers/bulk-upload";
import styles from "./bulk-sheet-workspace.module.css";
type Props = {
  rows: BulkPaymentVoucherRow[];
  validations: BulkRowValidationResult[];
  directors: BulkDirector[];
  accounts: { value: string; label: string }[];
  directory?: BulkSheetOptions | null;
  managerFor: (row: BulkPaymentVoucherRow) => string;
  onChange: (
    rowId: string,
    field: "accountCode" | "directorEmail" | "projectManagerEmail" | "projectManagerId" | "projectSubCode",
    value: string,
  ) => void;
  onReview: (selected: BulkPaymentVoucherRow[]) => void;
  onBack: () => void;
  busy?: boolean;
  onRefresh?: () => void;
  refreshing?: boolean;
  initialSelectionKeys?: string[];
};
const keyFor = (row: BulkPaymentVoucherRow) => row.sourceRowKey ?? row.rowId;
const money = (value: number) =>
  `RM ${value.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export function BulkSheetAccountsPanel({
  rows,
  validations,
  directors,
  accounts,
  managerFor,
  directory,
  onChange,
  onReview,
  onBack,
  busy,
  onRefresh,
  refreshing,
  initialSelectionKeys,
}: Props) {
  const [selected, setSelected] = useState(() => new Set(initialSelectionKeys ?? rows.map(keyFor)));
  const [account, setAccount] = useState(""),
    [director, setDirector] = useState(""),
    [manager, setManager] = useState("");
  const valid = new Map(validations.map((result) => [result.rowId, result]));
  const selectedRows = rows.filter((row) => selected.has(keyFor(row))),
    selectedReady = selectedRows.filter((row) => valid.get(row.rowId)?.isValid);
  // Offer only Managers already eligible for every selected row; never widen routing permissions.
  const commonManagers = selectedRows.length
    ? bulkManagerOptions(selectedRows[0], directory).filter((candidate) =>
        selectedRows.every((row) => bulkManagerOptions(row, directory).some((item) => item.id === candidate.id)),
      )
    : [];
  const managerAllowed = !manager || commonManagers.some((item) => item.id === manager);
  const toggle = (key: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  return (
    <section className={styles.card} aria-label="Choose accounts">
      <header className={styles.heading}>
        <div>
          <h2>{rows.length} vouchers loaded</h2>
          <p>
            Choose an account code, check the Director and select a sub-code for each
            project. Admin sub-codes take priority; unconfigured projects use the shared list.
          </p>
        </div>
      </header>
      {onRefresh && (
        <div className={styles.refreshActions}>
          <button type="button" className={styles.secondary} disabled={refreshing} onClick={onRefresh}>
            {refreshing ? "Refreshing choices…" : "Refresh Admin choices"}
          </button>
        </div>
      )}
      <div className={styles.bulkBar}>
        <label>
          <input
            type="checkbox"
            aria-label="Select all loaded vouchers"
            checked={selectedRows.length === rows.length && rows.length > 0}
            onChange={(e) => setSelected(e.target.checked ? new Set(rows.map(keyFor)) : new Set())}
          />
          {selectedRows.length} selected
        </label>
        <span>Set the same value for all selected:</span>
        <select
          aria-label="Bulk account code"
          value={account}
          onChange={(e) => setAccount(e.target.value)}
        >
          <option value="">Account code…</option>
          {accounts.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Bulk Director"
          value={director}
          onChange={(e) => setDirector(e.target.value)}
        >
          <option value="">Director…</option>
          {directors.map((item) => (
            <option key={item.id} value={item.email}>
              {item.name}
            </option>
          ))}
        </select>
        {directory?.requester?.role !== "director" && (
          <select aria-label="Bulk Project Manager" value={manager}
            disabled={busy || (!commonManagers.length && !manager)}
            onChange={(e) => setManager(e.target.value)}>
            <option value="">Project Manager…</option>
            {manager && !managerAllowed && <option value={manager}>Manager unavailable for this selection</option>}
            {commonManagers.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        )}
        <button
          type="button"
          className={styles.primary}
          disabled={busy || !selectedRows.length || (!account && !director && !manager) || !managerAllowed}
          onClick={() =>
            selectedRows.forEach((row) => {
              if (account) onChange(row.rowId, "accountCode", account);
              if (director) onChange(row.rowId, "directorEmail", director);
              if (manager && managerAllowed) onChange(row.rowId, "projectManagerId", manager);
            })
          }
        >
          Apply to {selectedRows.length}
        </button>
      </div>
      {directory?.requester?.role !== "director" && selectedRows.length > 0 && !commonManagers.length && (
        <p className={styles.warning}>No common Manager is eligible for all selected projects. Set Managers per row or select fewer rows.</p>
      )}
      <div className={styles.tableWrap}>
        <table className={`${styles.table} ${styles.selectionTable}`}>
          <thead>
            <tr>
              <th aria-label="Selected" />
              <th>#</th>
              <th>Pay to · Purpose</th>
              <th>Project · Sub-code</th>
              <th>Account code *</th>
              <th>Director *</th>
              <th className={styles.amount}>Amount</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const index = rows.indexOf(row),
                result = valid.get(row.rowId),
                status = result?.isValid
                  ? "Ready"
                  : !row.accountCode
                    ? "Needs account"
                    : "Needs attention";
              const project = directory?.projects.find((item) => item.code === row.division);
              return (
                <tr key={keyFor(row)} data-selected={selected.has(keyFor(row))}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Select loaded voucher ${index + 1}`}
                      checked={selected.has(keyFor(row))}
                      onChange={() => toggle(keyFor(row))}
                    />
                  </td>
                  <td>{index + 1}</td>
                  <td>
                    <strong>{row.recipientName || "Recipient missing"}</strong>
                    <small>
                      {displayBulkPvDate(row.pvDate)} · {row.purpose || "Purpose missing"}
                    </small>
                  </td>
                  <td>
                    {row.division}
                    <label className={styles.managerField}>
                      Project sub-code
                      <select
                        aria-label={`Project sub-code for payment ${index + 1}`}
                        value={row.projectSubCode ?? ""}
                        disabled={!project || busy}
                        data-invalid={Boolean(row.projectSubCode && !project?.subprojects.includes(row.projectSubCode))}
                        onChange={(e) => onChange(row.rowId, "projectSubCode", e.target.value)}
                      >
                        <option value="">No sub-code selected</option>
                        {row.projectSubCode && !project?.subprojects.includes(row.projectSubCode) && (
                          <option value={row.projectSubCode}>{row.projectSubCode} — unavailable</option>
                        )}
                        {project?.subprojects.map((code) => (
                          <option key={code} value={code}>{code}</option>
                        ))}
                      </select>
                      <small>
                        {!project
                          ? "Project not found in Admin. Check the project code in your Sheet or edit this row."
                          : !project.subprojects.length
                            ? "No active Admin sub-codes for this project."
                            : project.subprojectSource === "SHARED"
                              ? "Shared sub-codes — no Admin sub-codes configured yet."
                              : "Latest active Admin sub-codes for this project."}
                      </small>
                    </label>
                    {!directory?.requester && <small>PM: {managerFor(row)}</small>}
                    {directory?.requester?.role !== "director" && (
                      <label className={styles.managerField}>
                        Project Manager (notified)
                        <select
                          aria-label={`Project Manager for payment ${index + 1}`}
                          value={bulkManagerValue(row, directory)}
                          onChange={(e) => onChange(row.rowId, "projectManagerId", e.target.value)}
                        >
                          <option value="">Choose another active Manager</option>
                          {bulkManagerOptions(row, directory).map((manager) => (
                            <option key={manager.id} value={manager.id}>
                              {manager.name}
                            </option>
                          ))}
                        </select>
                        <small>Information only</small>
                      </label>
                    )}
                    {directory?.requester?.role === "director" && <small>No Manager stage</small>}
                  </td>
                  <td>
                    <select
                      aria-label={`Account code for payment ${index + 1}`}
                      value={row.accountCode}
                      data-invalid={!row.accountCode}
                      onChange={(e) => onChange(row.rowId, "accountCode", e.target.value)}
                    >
                      <option value="">Choose account code</option>
                      {row.accountCode &&
                        !accounts.some((option) => option.value === row.accountCode) && (
                          <option value={row.accountCode}>{row.accountCode} — unavailable</option>
                        )}
                      {accounts.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <select
                      aria-label={`Director for payment ${index + 1}`}
                      value={row.directorEmail}
                      onChange={(e) => onChange(row.rowId, "directorEmail", e.target.value)}
                    >
                      <option value="">Choose Director</option>
                      {row.directorEmail &&
                        !directors.some((item) => item.email === row.directorEmail) && (
                          <option value={row.directorEmail}>
                            {row.directorEmail} — unavailable
                          </option>
                        )}
                      {directors.map((item) => (
                        <option key={item.id} value={item.email}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className={styles.amount}>{money(calculateBulkPaymentVoucherAmount(row))}</td>
                  <td>
                    <span
                      className={styles.badge}
                      data-tone={result?.isValid ? "success" : "warning"}
                    >
                      {status}
                    </span>
                    {!result?.isValid && (
                      <small className={styles.error}>
                        {[...new Set(result?.errors.map((issue) => issue.message))].join(" ")}
                      </small>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className={styles.tableNote}>
        <span>
          Showing {rows.length} vouchers · scroll for more
        </span>
        <span>
          Already submitted rows are hidden. Unticked or failed rows remain available next time.
        </span>
      </div>
      <footer className={styles.footer}>
        <button type="button" className={styles.secondary} onClick={onBack}>
          ← Back
        </button>
        <div>
          <strong>
            {selectedReady.length} selected and ready ·{" "}
            {money(
              selectedReady.reduce((sum, row) => sum + calculateBulkPaymentVoucherAmount(row), 0),
            )}
          </strong>
          {selectedRows.length > selectedReady.length && (
            <small className={styles.warning}>
              {selectedRows.length - selectedReady.length} selected vouchers need attention before
              review.
            </small>
          )}
        </div>
        <button
          type="button"
          className={styles.primary}
          disabled={busy || !selectedReady.length || selectedRows.length !== selectedReady.length}
          onClick={() => onReview(selectedReady)}
        >
          Review {selectedReady.length} vouchers →
        </button>
      </footer>
    </section>
  );
}
