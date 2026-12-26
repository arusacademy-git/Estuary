"use client";

import { useEffect, useMemo, useState } from "react";

import {
  bulkManagerOptions,
  bulkManagerValue,
  validateBulkManagerRouting,
  bulkSheetAccountOptions,
  type BulkSheetOptions,
} from "@/domain/payment-vouchers/bulk-google-sheet";
import { readBetaSession } from "@/lib/auth/beta-accounts";
import {
  useActiveDirectors,
  type ActiveDirector,
} from "@/features/payment-request/components/shared/use-active-directors";

import { ManualDraftConfirmation } from "../../../../payment-request/components/shared/manual-draft-confirmation";
import { ManualDraftStatus } from "../../../../payment-request/components/shared/manual-draft-status";
import { useManualFormDraft } from "@/features/payment-request/components/shared/use-manual-form-draft";

import { amountToMalayWords } from "@/lib/currency/amount-words";

import {
  BANK_NAME_SELECT_OPTIONS,
  PROJECT_SUB_CODE_OPTIONS,
  DEFAULT_PAYMENT_VOUCHER_ACCOUNT_CODE,
  PAYMENT_METHOD_SELECT_OPTIONS,
} from "@/shared/constants/payment-options";

import {
  calculateBulkPaymentVoucherAmount,
  createEmptyBulkPaymentVoucherRow,
} from "@/domain/payment-vouchers/bulk-upload";
import { validateBulkPaymentVoucherRows } from "@/domain/payment-vouchers/bulk-validation";
import { FieldError, invalidFieldProps } from "@/features/validation/field-error";

import type {
  BulkPaymentVoucherField,
  BulkPaymentVoucherRow,
} from "@/domain/payment-vouchers/bulk-upload";

import styles from "./bulk-payment-voucher.module.css";

type BulkManualEntryPanelProps = {
  rows: BulkPaymentVoucherRow[];

  onChange: (rows: BulkPaymentVoucherRow[]) => void;

  onContinue: (rows: BulkPaymentVoucherRow[]) => void;
};

type RowUpdateFunction = (field: BulkPaymentVoucherField, value: string) => void;

type Option = {
  value: string;
  label: string;
};

type InputFieldProps = {
  field: BulkPaymentVoucherField;
  label: string;
  value: string;
  onUpdate: RowUpdateFunction;
  fullWidth?: boolean;
  required?: boolean;

  type?: "text" | "email" | "date";

  inputMode?: "numeric" | "decimal";

  errorMessage?: string;
  errorId: string;
  placeholder?: string;
};

type SelectFieldProps = {
  field: BulkPaymentVoucherField;
  label: string;
  value: string;
  options: Option[];
  onUpdate: RowUpdateFunction;
  required?: boolean;
  errorMessage?: string;
  errorId: string;
  disabled?: boolean;
  hint?: string;
};

const bankNames: Option[] = BANK_NAME_SELECT_OPTIONS;

const paymentMethods: Option[] = PAYMENT_METHOD_SELECT_OPTIONS;

const legacyAccountCodes = new Set(["5100", "5200", "5300"]);

const malaysianOptions: Option[] = [
  {
    value: "",
    label: "Select",
  },
  {
    value: "yes",
    label: "Yes",
  },
  {
    value: "no",
    label: "No",
  },
];

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(amount);
}

function InputField({
  field,
  label,
  value,
  onUpdate,
  fullWidth = false,
  required = false,
  type = "text",
  inputMode,
  errorMessage,
  errorId,
  placeholder,
}: InputFieldProps) {
  return (
    <label className={`${styles.field} ${fullWidth ? styles.fullWidth : ""}`}>
      <span>
        {label}
        {required && <em className={styles.requiredMarker}> *</em>}
      </span>

      <input
        {...invalidFieldProps(errorId, errorMessage)}
        inputMode={inputMode}
        placeholder={placeholder}
        required={required}
        type={type}
        value={value}
        onChange={(event) => onUpdate(field, event.target.value)}
      />

      <FieldError id={errorId}>{errorMessage}</FieldError>
    </label>
  );
}

function SelectField({
  disabled = false,
  hint,
  field,
  label,
  value,
  options,
  onUpdate,
  required = false,
  errorMessage,
  errorId,
}: SelectFieldProps) {
  return (
    <label className={styles.field}>
      <span>
        {label}
        {required && <em className={styles.requiredMarker}> *</em>}
      </span>

      <select
        disabled={disabled}
        {...invalidFieldProps(errorId, errorMessage)}
        required={required}
        value={value}
        onChange={(event) => onUpdate(field, event.target.value)}
      >
        {options.map((option) => (
          <option key={`${field}-${option.value}`} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint && <small className={styles.subProjectHint}>{hint}</small>}
      <FieldError id={errorId}>{errorMessage}</FieldError>
    </label>
  );
}

function VoucherEditor({
  row,
  directors,
  directory,
  onUpdate,
  onSupportingDocumentsChange,
  fieldErrors = {},
}: {
  row: BulkPaymentVoucherRow;
  directors: ActiveDirector[];
  directory: BulkSheetOptions | null;
  onUpdate: RowUpdateFunction;

  onSupportingDocumentsChange: (fileNames: string[]) => void;

  fieldErrors?: Partial<Record<BulkPaymentVoucherField, string>>;
}) {
  const divisions =
    directory?.projects.map((project) => ({ value: project.code, label: project.code })) ?? [];
  const accountCodes = bulkSheetAccountOptions(directory);
  const amount = calculateBulkPaymentVoucherAmount({
    ...row,
    taxAmount: "0",
  });

  const amountInWords = amountToMalayWords(amount);

  const supportingDocumentNames = row.supportingDocumentNames ?? [];

  const bankDetailsRequired = row.paymentMethod.trim().toLowerCase() === "bank transfer";

  const supportingDocumentInputId = `bulk-voucher-documents-${row.rowId}`;
  const errorId = (field: BulkPaymentVoucherField) => `${row.rowId}-${field}-error`;

  return (
    <div className={styles.voucherBody}>
      <section className={styles.manualSection}>
        <div className={styles.manualSectionHeading}>
          <span className={styles.manualSectionNumber}>1</span>
          <div>
            <h3>Recipient</h3>
            <p>Who is being paid</p>
          </div>
        </div>
        <div className={`${styles.formGrid} `}>
          <InputField
            errorId={errorId("recipientName")}
            errorMessage={fieldErrors.recipientName}
            field="recipientName"
            label="Recipient name"
            onUpdate={onUpdate}
            placeholder="Full name as in IC"
            required
            value={row.recipientName}
          />
          <InputField
            errorId={errorId("recipientIc")}
            errorMessage={fieldErrors.recipientIc}
            field="recipientIc"
            label="IC / identity number"
            onUpdate={onUpdate}
            placeholder={row.recipientIsMalaysian === "no" ? "Passport or identification number" : "e.g. 900101-14-5678"}
            required
            value={row.recipientIc}
          />
          <InputField
            errorId={errorId("recipientEmail")}
            errorMessage={fieldErrors.recipientEmail}
            field="recipientEmail"
            label="Recipient email (optional)"
            onUpdate={onUpdate}
            placeholder="name@email.com"
            type="email"
            value={row.recipientEmail}
          />
          <SelectField
            errorId={errorId("recipientIsMalaysian")}
            errorMessage={fieldErrors.recipientIsMalaysian}
            field="recipientIsMalaysian"
            label="Malaysian?"
            onUpdate={onUpdate}
            options={malaysianOptions}
            required
            value={row.recipientIsMalaysian}
          />
        </div>
      </section>
      <section className={styles.manualSection}>
        <div className={styles.manualSectionHeading}>
          <span className={styles.manualSectionNumber}>2</span>
          <div>
            <h3>Project and approval</h3>
            <p>Where the cost is charged and who approves it</p>
          </div>
        </div>
        <div className={`${styles.formGrid} `}>
          <SelectField
            errorId={errorId("division")}
            errorMessage={fieldErrors.division}
            field="division"
            label="Project Name"
            onUpdate={onUpdate}
            options={[
              {
                value: "",
                label: "Select project",
              },
              ...divisions,
            ]}
            required
            value={row.division}
          />
          <SelectField
            field="projectSubCode"
            label="Sub-project code"
            value={row.projectSubCode ?? ""}
            onUpdate={onUpdate}
            required
            disabled={!row.division}
            errorId={errorId("projectSubCode")}
            errorMessage={fieldErrors.projectSubCode}
            hint={
              row.division
                ? "6 temporary sub-projects available"
                : "Pick a project to see its sub-projects"
            }
            options={[
              {
                value: "",
                label: row.division ? "Select sub-project code" : "Select a project first",
              },
              ...PROJECT_SUB_CODE_OPTIONS.map((code) => ({
                value: code,
                label: code,
              })),
            ]}
          />
          <InputField
            errorId={errorId("pvDate")}
            errorMessage={fieldErrors.pvDate}
            field="pvDate"
            label="PV date"
            onUpdate={onUpdate}
            required
            type="date"
            value={row.pvDate}
          />
          <SelectField
            errorId={errorId("directorEmail")}
            errorMessage={fieldErrors.directorEmail}
            field="directorEmail"
            label="Assigned Director"
            onUpdate={onUpdate}
            options={[
              {
                value: "",
                label: "Select Director",
              },
              ...directors.map((director) => ({
                value: director.email,
                label: `${director.name} — ${director.position}`,
              })),
            ]}
            required
            value={row.directorEmail}
          />
          {directory?.requester?.role !== "director" && (
            <SelectField
              field="projectManagerId"
              label="Project Manager (notified only)"
              value={bulkManagerValue(row, directory)}
              onUpdate={onUpdate}
              required
              errorId={errorId("projectManagerId")}
              errorMessage={fieldErrors.projectManagerId}
              options={[
                { value: "", label: "Choose another active Manager" },
                ...bulkManagerOptions(row, directory).map((manager) => ({
                  value: manager.id,
                  label: manager.name,
                })),
              ]}
              hint="No Manager approval is required. The Manager is notified after Director approval."
            />
          )}
        </div>
      </section>
      <section className={styles.manualSection}>
        <div className={styles.manualSectionHeading}>
          <span className={styles.manualSectionNumber}>3</span>
          <div>
            <h3>Payment</h3>
            <p>Where the money goes</p>
          </div>
        </div>
        <div className={`${styles.formGrid} ${styles.manualPaymentGrid}`}>
          <SelectField
            errorId={errorId("paymentMethod")}
            errorMessage={fieldErrors.paymentMethod}
            field="paymentMethod"
            label="Payment method"
            onUpdate={onUpdate}
            options={paymentMethods}
            required
            value={row.paymentMethod}
          />
          <SelectField
            errorId={errorId("bankName")}
            errorMessage={fieldErrors.bankName}
            field="bankName"
            label="Bank name"
            onUpdate={onUpdate}
            options={[
              {
                value: "",
                label: "Select bank",
              },
              ...bankNames,
            ]}
            required={bankDetailsRequired}
            value={row.bankName}
          />
          <InputField
            errorId={errorId("bankAccountNumber")}
            errorMessage={fieldErrors.bankAccountNumber}
            field="bankAccountNumber"
            inputMode="numeric"
            label="Bank account number"
            onUpdate={onUpdate}
            placeholder="Bank account number"
            required={bankDetailsRequired}
            value={row.bankAccountNumber}
          />
        </div>
      </section>
      <section className={styles.manualSection}>
        <div className={styles.formGrid}>
          {" "}
          <label className={`${styles.field} ${styles.fullWidth}`}>
            <span>
              Purpose of payment
              <em className={styles.requiredMarker}> *</em>
            </span>

            <textarea
              {...invalidFieldProps(errorId("purpose"), fieldErrors.purpose)}
              required
              rows={3}
              value={row.purpose}
              placeholder="What is this payment for?"
              onChange={(event) => onUpdate("purpose", event.target.value)}
            />
            <FieldError id={errorId("purpose")}>{fieldErrors.purpose}</FieldError>
          </label>
          <div className={`${styles.field} ${styles.fullWidth}`}>
            <span>
              Supporting documents
              <em className={styles.optionalBadge}>Optional</em>
            </span>

            <input
              accept=".pdf,.png,.jpg,.jpeg"
              className={styles.hiddenFileInput}
              id={supportingDocumentInputId}
              multiple
              type="file"
              onChange={(event) => {
                const fileNames = Array.from(event.target.files ?? []).map((file) => file.name);

                onSupportingDocumentsChange(fileNames);
              }}
            />

            <label className={styles.compactUpload} htmlFor={supportingDocumentInputId}>
              <strong>Choose files</strong>
              <span>
                {supportingDocumentNames.length > 0
                  ? `${supportingDocumentNames.length} file${supportingDocumentNames.length === 1 ? "" : "s"} selected`
                  : "No file chosen"}
                {" · "}PDF, PNG or JPG
              </span>
            </label>

            {supportingDocumentNames.length > 0 && (
              <ul className={styles.selectedDocumentList}>
                {supportingDocumentNames.map((fileName, index) => (
                  <li key={`${fileName}-${index}`}>{fileName}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
      <section className={styles.manualLinesSection}>
        <div className={styles.manualSectionHeading}>
          <span className={styles.manualSectionNumber}>4</span>
          <div>
            <h3>
              Voucher lines <small className={styles.manualItemCount}>1 item</small>
            </h3>
            <p>The amount and accounting code for each item</p>
          </div>
        </div>
        <div className={styles.manualLinesTableWrap}>
          <table className={styles.manualLinesTable}>
            <thead>
              <tr>
                <th>
                  Account code <em className={styles.requiredMarker}>*</em>
                </th>

                <th>
                  Qty <em className={styles.requiredMarker}>*</em>
                </th>
                <th>
                  Unit price <em className={styles.requiredMarker}>*</em>
                </th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <select
                    aria-label="Account"
                    {...invalidFieldProps(errorId("accountCode"), fieldErrors.accountCode)}
                    required
                    value={row.accountCode}
                    onChange={(event) => onUpdate("accountCode", event.target.value)}
                  >
                    <option value="">Select account</option>
                    {accountCodes.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <FieldError id={errorId("accountCode")}>{fieldErrors.accountCode}</FieldError>
                </td>

                <td>
                  <input
                    aria-label="Quantity"
                    {...invalidFieldProps(errorId("quantity"), fieldErrors.quantity)}
                    inputMode="decimal"
                    required
                    type="text"
                    value={row.quantity}
                    onChange={(event) => onUpdate("quantity", event.target.value)}
                  />
                  <FieldError id={errorId("quantity")}>{fieldErrors.quantity}</FieldError>
                </td>
                <td>
                  <input
                    aria-label="Unit price"
                    {...invalidFieldProps(errorId("unitAmount"), fieldErrors.unitAmount)}
                    inputMode="decimal"
                    placeholder="0.00"
                    required
                    type="text"
                    value={row.unitAmount === "0" ? "" : row.unitAmount}
                    onChange={(event) => onUpdate("unitAmount", event.target.value)}
                  />
                  <FieldError id={errorId("unitAmount")}>{fieldErrors.unitAmount}</FieldError>
                </td>
                <td>
                  <strong>{formatCurrency(amount)}</strong>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className={styles.manualLinesSummary}>
          <div className={styles.amountInWordsBox}>
            <div className={styles.amountInWordsHeading}>
              <span>Amount in words</span>
              <small>Filled in automatically</small>
            </div>
            <output aria-label="Amount in words" className={styles.amountInWordsOutput}>
              {amountInWords}
            </output>
          </div>
          <dl>
            <div>
              <dt>Subtotal</dt>
              <dd>{formatCurrency(amount)}</dd>
            </div>
            <div>
              <dt>Grand total</dt>
              <dd>{formatCurrency(amount)}</dd>
            </div>
          </dl>
        </div>
      </section>
    </div>
  );
}

export function BulkManualEntryPanel({ rows, onChange, onContinue }: BulkManualEntryPanelProps) {
  const [account] = useState(() => readBetaSession());
  const activeDirectors = useActiveDirectors(account);
  const directors = useMemo(
    () => activeDirectors.directors.filter((director) => director.id !== account?.id),
    [activeDirectors.directors, account?.id],
  );
  const directorDirectoryError = activeDirectors.directorDirectoryError;
  const [directory, setDirectory] = useState<BulkSheetOptions | null>(null);
  const [directoryError, setDirectoryError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/v1/payment-vouchers/bulk/google-sheet/options", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok)
          throw new Error("Could not load payment routing choices. Reload this page.");
        const data = (await response.json()) as BulkSheetOptions;
        if (!controller.signal.aborted) setDirectory(data);
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setDirectoryError(
            error instanceof Error ? error.message : "Could not load payment routing choices.",
          );
      });
    return () => controller.abort();
  }, []);
  const [draftSaved, setDraftSaved] = useState(false);
  const [expandedRowId, setExpandedRowId] = useState<string | null>(rows[0]?.rowId ?? null);

  const [validationAttempted, setValidationAttempted] = useState(false);

  const [formMessage, setFormMessage] = useState("");

  const draft = useManualFormDraft<{
    creationMode: "multiple";
    manualRows: BulkPaymentVoucherRow[];
  }>({
    paymentType: "PAYMENT_VOUCHER",
    requesterId: account?.id,
    getSnapshot: () => ({
      creationMode: "multiple",
      manualRows: rows,
    }),
    restoreSnapshot: (snapshot) => {
      if (
        snapshot.creationMode === "multiple" &&
        Array.isArray(snapshot.manualRows) &&
        snapshot.manualRows.length > 0
      ) {
        onChange(snapshot.manualRows);
      }
    },
  });

  const activeExpandedRowId =
    expandedRowId === null || rows.some((row) => row.rowId === expandedRowId)
      ? expandedRowId
      : (rows[0]?.rowId ?? null);

  const normalizedRows = useMemo(
    () =>
      rows.map((row) => ({
        ...row,
        projectSubCode: row.projectSubCode ?? "",
        taxAmount: "0",
      })),
    [rows],
  );

  const validations = useMemo(
    () =>
      validateBulkPaymentVoucherRows(normalizedRows, directors).map((result, index) => {
        const issues = directory
          ? validateBulkManagerRouting(normalizedRows[index], directory)
          : [];
        return {
          ...result,
          errors: [...result.errors, ...issues],
          isValid: result.isValid && issues.length === 0,
        };
      }),
    [normalizedRows, directors, directory],
  );

  const validationByRowId = useMemo(
    () => new Map(validations.map((validation) => [validation.rowId, validation])),
    [validations],
  );

  const validCount = validations.filter((validation) => validation.isValid).length;

  const invalidCount = validations.length - validCount;

  const totalAmount = useMemo(
    () => normalizedRows.reduce((total, row) => total + calculateBulkPaymentVoucherAmount(row), 0),
    [normalizedRows],
  );

  useEffect(() => {
    if (!rows.some((row) => legacyAccountCodes.has(row.accountCode))) {
      return;
    }

    onChange(
      rows.map((row) => {
        if (!legacyAccountCodes.has(row.accountCode)) {
          return row;
        }

        return {
          ...row,
          accountCode: DEFAULT_PAYMENT_VOUCHER_ACCOUNT_CODE,
        };
      }),
    );
  }, [onChange, rows]);

  function updateRow(rowId: string, field: BulkPaymentVoucherField, value: string) {
    onChange(
      rows.map((row) => {
        if (row.rowId !== rowId) {
          return row;
        }

        return {
          ...row,
          [field]: value,
          ...(field === "division"
            ? { projectSubCode: "", projectManagerId: undefined, projectManagerEmail: "" }
            : {}),
        } as BulkPaymentVoucherRow;
      }),
    );

    setFormMessage("");
  }

  function updateSupportingDocuments(rowId: string, fileNames: string[]) {
    onChange(
      rows.map((row) => {
        if (row.rowId !== rowId) {
          return row;
        }

        return {
          ...row,

          supportingDocumentNames: fileNames,
        };
      }),
    );

    setFormMessage("");
  }

  function toggleRow(rowId: string) {
    setExpandedRowId((currentRowId) => (currentRowId === rowId ? null : rowId));
  }

  function addRow() {
    const newRow = createEmptyBulkPaymentVoucherRow();

    onChange([...rows, newRow]);

    setExpandedRowId(newRow.rowId);

    setFormMessage("");

    window.setTimeout(() => {
      document.getElementById(`bulk-voucher-${newRow.rowId}`)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 0);
  }

  function duplicateRow(sourceRow: BulkPaymentVoucherRow) {
    const emptyRow = createEmptyBulkPaymentVoucherRow();

    const duplicatedRow: BulkPaymentVoucherRow = {
      ...sourceRow,

      rowId: emptyRow.rowId,

      recipientName: "",
      recipientEmail: "",
      recipientIc: "",

      supportingDocumentNames: [],
    };

    onChange([...rows, duplicatedRow]);

    setExpandedRowId(duplicatedRow.rowId);

    setFormMessage("");

    window.setTimeout(() => {
      document.getElementById(`bulk-voucher-${duplicatedRow.rowId}`)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 0);
  }

  function removeRow(rowId: string) {
    if (rows.length === 1) {
      const emptyRow = createEmptyBulkPaymentVoucherRow();

      onChange([emptyRow]);

      setExpandedRowId(emptyRow.rowId);

      setValidationAttempted(false);

      setFormMessage("");

      return;
    }

    const remainingRows = rows.filter((row) => row.rowId !== rowId);

    onChange(remainingRows);

    if (expandedRowId === rowId) {
      setExpandedRowId(remainingRows[0]?.rowId ?? null);
    }

    setFormMessage("");
  }

  function discardEntries() {
    const hasEnteredInformation = rows.some((row) => {
      return Boolean(
        row.pvDate ||
        row.division ||
        row.recipientName ||
        row.recipientEmail ||
        row.purpose ||
        row.unitAmount ||
        row.supportingDocumentNames?.length,
      );
    });

    if (
      hasEnteredInformation &&
      !window.confirm("Discard all manually entered Payment Vouchers?")
    ) {
      return;
    }

    const emptyRow = createEmptyBulkPaymentVoucherRow();

    onChange([emptyRow]);

    setExpandedRowId(emptyRow.rowId);

    setValidationAttempted(false);
    setFormMessage("");
  }

  function handleContinue() {
    setValidationAttempted(true);
    setFormMessage("");
    if (!directory || directoryError) {
      setFormMessage(directoryError || "Payment routing choices are still loading.");
      return;
    }

    const firstInvalid = validations.find((validation) => !validation.isValid);

    if (firstInvalid) {
      setFormMessage(
        `${invalidCount} ${
          invalidCount === 1 ? "voucher needs" : "vouchers need"
        } attention. Correct the highlighted issues before continuing.`,
      );

      setExpandedRowId(firstInvalid.rowId);

      window.setTimeout(() => {
        const voucher = document.getElementById(`bulk-voucher-${firstInvalid.rowId}`);
        voucher?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
        voucher?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      }, 0);

      return;
    }

    onContinue(
      normalizedRows.map((row) => ({
        ...row,
        projectManagerId: bulkManagerValue(row, directory) || undefined,
        projectManagerEmail: "",
      })),
    );
  }

  if (draftSaved) {
    return (
      <ManualDraftConfirmation
        createHref="/beta/payment-vouchers/new?mode=multiple"
        paymentType="PAYMENT_VOUCHER"
        recordsHref="/beta/payment-vouchers?scope=mine"
      />
    );
  }

  return (
    <div className={`${styles.bulkFlow} ${styles.manualPanelGrid} ${styles.manualPrototype}`}>
      {directorDirectoryError && (
        <div className={styles.validationNotice} role="alert">
          {directorDirectoryError}
        </div>
      )}
      {formMessage && (
        <div className={styles.validationNotice} role="alert">
          {formMessage}
        </div>
      )}

      <section className={styles.overviewBar}>
        <div className={styles.overviewTitle}>
          <p>Bulk total</p>

          <strong>{formatCurrency(totalAmount)}</strong>
        </div>

        <div className={styles.overviewMetrics}>
          <div className={styles.overviewMetric}>
            <span>Vouchers</span>

            <strong>{rows.length}</strong>
          </div>

          <div className={styles.overviewMetric} data-tone="success">
            <span>Ready</span>

            <strong>{validCount}</strong>
          </div>

          <div className={styles.overviewMetric} data-tone="danger">
            <span>Need attention</span>

            <strong>{invalidCount}</strong>
          </div>
        </div>

        <div className={styles.nextStepNote}>
          <strong>What happens next</strong>
          <span>
            Valid entries are checked together in the bulk preview before submission to their
            assigned Directors.
          </span>
        </div>

        <footer className={styles.pageActions}>
          <button
            className={`${styles.dangerButton} ${styles.discardButton}`}
            onClick={discardEntries}
            type="button"
          >
            Discard all entries
          </button>

          <ManualDraftStatus message={draft.draftMessage} />

          <div className={styles.pageActionGroup}>
            <button
              className={styles.secondaryButton}
              disabled={draft.isSavingDraft}
              onClick={() => {
                setFormMessage("");
                draft
                  .saveDraft()
                  .then(() => setDraftSaved(true))
                  .catch((error) =>
                    setFormMessage(
                      error instanceof Error
                        ? error.message
                        : "The Payment Voucher draft could not be saved.",
                    ),
                  );
              }}
              type="button"
            >
              {draft.isSavingDraft ? "Saving draft…" : "Save as draft"}
            </button>

            <button className={styles.secondaryButton} onClick={addRow} type="button">
              Add another voucher
            </button>

            <button className={styles.primaryButton} onClick={handleContinue} type="button">
              Continue to preview
            </button>
          </div>
        </footer>
      </section>

      <div className={styles.voucherList}>
        {rows.map((row, index) => {
          const validation = validationByRowId.get(row.rowId);

          const amount = calculateBulkPaymentVoucherAmount(row);

          const isExpanded = activeExpandedRowId === row.rowId;

          const isValid = validation?.isValid === true;

          const recipientLabel = row.recipientName.trim() || "No recipient yet";

          const inlineFieldErrors =
            validationAttempted && validation
              ? (Object.fromEntries(
                  validation.errors.map((error) => [error.field, error.message]),
                ) as Partial<Record<BulkPaymentVoucherField, string>>)
              : {};

          return (
            <article
              className={styles.voucherCard}
              data-expanded={isExpanded}
              id={`bulk-voucher-${row.rowId}`}
              key={row.rowId}
            >
              <header className={styles.voucherCardHeader}>
                <button
                  aria-controls={`bulk-voucher-content-${row.rowId}`}
                  aria-expanded={isExpanded}
                  className={styles.accordionToggle}
                  onClick={() => toggleRow(row.rowId)}
                  type="button"
                >
                  <div className={styles.accordionIdentity}>
                    <span>Payment Voucher</span>

                    <strong>Voucher {index + 1}</strong>

                    <small>{recipientLabel}</small>
                  </div>

                  <div className={styles.accordionAmount}>
                    <span>Amount</span>

                    <strong>{formatCurrency(amount)}</strong>
                  </div>

                  <span className={styles.statusPill} data-tone={isValid ? "success" : "danger"}>
                    {isValid ? "Ready" : "Needs attention"}
                  </span>
                </button>

                <div className={styles.voucherCardActions}>
                  <button
                    className={styles.secondaryButton}
                    onClick={() => duplicateRow(row)}
                    type="button"
                  >
                    Duplicate
                  </button>

                  <button
                    className={styles.dangerButton}
                    onClick={() => removeRow(row.rowId)}
                    type="button"
                  >
                    Remove
                  </button>
                </div>
              </header>

              {isExpanded && (
                <div id={`bulk-voucher-content-${row.rowId}`}>
                  <VoucherEditor
                    directors={directors}
                    directory={directory}
                    fieldErrors={inlineFieldErrors}
                    row={row}
                    onUpdate={(field, value) => updateRow(row.rowId, field, value)}
                    onSupportingDocumentsChange={(fileNames) =>
                      updateSupportingDocuments(row.rowId, fileNames)
                    }
                  />
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
