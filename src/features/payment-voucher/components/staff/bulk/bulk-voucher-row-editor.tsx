"use client";
import { useState } from "react";
import type { BulkDirector, BulkPaymentVoucherRow } from "@/domain/payment-vouchers/bulk-upload";
import { validateBulkPaymentVoucherRows } from "@/domain/payment-vouchers/bulk-validation";
import {
  validateBulkSheetOptions,
  bulkManagerOptions,
  bulkManagerValue,
  type BulkSheetOptions,
} from "@/domain/payment-vouchers/bulk-google-sheet";
import styles from "./bulk-sheet-workspace.module.css";
type Props = {
  row: BulkPaymentVoucherRow;
  directors: BulkDirector[];
  directory: BulkSheetOptions;
  accounts: { value: string; label: string }[];
  onSave: (row: BulkPaymentVoucherRow) => void;
  onCancel: () => void;
};
export function BulkVoucherRowEditor({
  row,
  directors,
  directory,
  accounts,
  onSave,
  onCancel,
}: Props) {
  const [draft, setDraft] = useState(row),
    [errors, setErrors] = useState<string[]>([]);
  const update = (field: keyof BulkPaymentVoucherRow, value: string) =>
    setDraft((current) => ({ ...current, [field]: value }));
  const project = directory.projects.find((item) => item.code === draft.division);
  return (
    <form
      className={styles.editor}
      aria-label={`Edit ${row.recipientName}`}
      onSubmit={(event) => {
        event.preventDefault();
        const issues = [
          ...validateBulkPaymentVoucherRows([draft], directors)[0].errors,
          ...validateBulkSheetOptions(draft, directory).filter(
            (issue) =>
              issue.field !== "directorEmail" ||
              !directors.some((director) => director.email === draft.directorEmail),
          ),
        ];
        if (issues.length) {
          setErrors([...new Set(issues.map((issue) => issue.message))]);
          return;
        }
        onSave({ ...draft, rowId: row.rowId, sourceRowKey: row.sourceRowKey });
      }}
    >
      <p className={styles.info}>
        Changes here apply to Estuary only. Please also update your own Google Sheet so it stays in
        sync.
      </p>
      <div className={styles.editGrid}>
        {directory.requester?.role !== "director" && (
          <label>
            Project Manager (notified)
            <select
              value={bulkManagerValue(draft, directory)}
              onChange={(e) =>
                setDraft((current) => ({
                  ...current,
                  projectManagerId: e.target.value,
                  projectManagerEmail: "",
                }))
              }
            >
              <option value="">Choose another active Manager</option>
              {bulkManagerOptions(draft, directory).map((manager) => (
                <option key={manager.id} value={manager.id}>
                  {manager.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Pay to
          <input
            value={draft.recipientName}
            onChange={(e) => update("recipientName", e.target.value)}
          />
        </label>
        <label>
          Malaysian recipient?
          <select value={draft.recipientIsMalaysian} onChange={(e) => update("recipientIsMalaysian", e.target.value)}>
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </select>
        </label>
        <label>
          IC / identity number
          <input value={draft.recipientIc} required
            inputMode={draft.recipientIsMalaysian === "no" ? "text" : "numeric"}
            placeholder={draft.recipientIsMalaysian === "no" ? "Passport or identification number" : "12-digit Malaysian IC"}
            onChange={(e) => update("recipientIc", e.target.value)} />
        </label>
        <label>
          PV date
          <input
            type="date"
            value={draft.pvDate}
            onChange={(e) => update("pvDate", e.target.value)}
          />
        </label>
        <label>
          Recipient email
          <input
            type="email"
            value={draft.recipientEmail}
            onChange={(e) => update("recipientEmail", e.target.value)}
          />
        </label>
        <label>
          Purpose
          <input
            value={draft.purpose}
            onChange={(e) => {
              update("purpose", e.target.value);
              if (draft.lineDescription === draft.purpose)
                update("lineDescription", e.target.value);
            }}
          />
        </label>
        <label>
          Project
          <select
            value={draft.division}
            onChange={(e) =>
              setDraft((current) => ({
                ...current,
                division: e.target.value,
                projectSubCode: undefined,
                projectManagerId: undefined,
                projectManagerEmail: "",
              }))
            }
          >
            {directory.projects.map((item) => (
              <option key={item.code} value={item.code}>
                {item.code}
              </option>
            ))}
          </select>
        </label>
        <label>
          Project sub-code
          <select
            value={draft.projectSubCode ?? ""}
            onChange={(e) => update("projectSubCode", e.target.value)}
          >
            <option value="">Not applicable</option>
            {project?.subprojects.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </label>
        <label>
          Account code
          <select value={draft.accountCode} onChange={(e) => update("accountCode", e.target.value)}>
            <option value="">Choose account code</option>
            {accounts.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Director
          <select
            value={draft.directorEmail}
            onChange={(e) => update("directorEmail", e.target.value)}
          >
            {directors.map((director) => (
              <option key={director.id} value={director.email}>
                {director.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Quantity
          <input
            type="number"
            min="0.01"
            step="any"
            value={draft.quantity}
            onChange={(e) => update("quantity", e.target.value)}
          />
        </label>
        <label>
          Unit amount (RM)
          <input
            type="number"
            min="0"
            step="0.01"
            value={draft.unitAmount}
            onChange={(e) => update("unitAmount", e.target.value)}
          />
        </label>
        <label>
          Tax amount (RM)
          <input
            type="number"
            min="0"
            step="0.01"
            value={draft.taxAmount}
            onChange={(e) => update("taxAmount", e.target.value)}
          />
        </label>

      </div>
      {errors.length > 0 && (
        <ul className={styles.error} role="alert">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}
      <div className={styles.actions}>
        <button type="button" className={styles.secondary} onClick={onCancel}>
          Cancel edit
        </button>
        <button type="submit" className={styles.primary}>
          Save row
        </button>
      </div>
    </form>
  );
}
