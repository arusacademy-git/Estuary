import {
  normalizeBulkPvDate,
  normalizeBulkPaymentVoucherRow,
  type BulkPaymentVoucherField,
  type BulkPaymentVoucherRow,
  type BulkValidationError,
} from "./bulk-upload";

export type BulkSheetOptions = {
  projects: { code: string; managerEmail: string; subprojects: string[] }[];
  accounts: string[];
  directors: { name: string; email: string }[];
};

export function validateBulkSheetOptions(
  row: BulkPaymentVoucherRow,
  directory: BulkSheetOptions,
) {
  const errors: BulkValidationError[] = [];
  const project = directory.projects.find(({ code }) => code === row.division);
  if (!project)
    errors.push({ field: "division", message: "Choose an active Estuary project." });
  if (project && row.projectSubCode && !project.subprojects.includes(row.projectSubCode))
    errors.push({ field: "projectSubCode", message: "Choose an active subproject for this project." });
  if (!directory.accounts.includes(row.accountCode))
    errors.push({ field: "accountCode", message: "Choose an active Estuary account code." });
  if (!directory.directors.some(({ email }) => email.toLowerCase() === row.directorEmail))
    errors.push({ field: "directorEmail", message: "Choose an active Estuary Director." });
  return errors;
}

const requiredFields: BulkPaymentVoucherField[] = [
  "pvDate",
  "division",
  "directorEmail",
  "recipientName",
  "recipientIc",
  "recipientIsMalaysian",
  "paymentMethod",
  "purpose",
  "accountCode",
  "quantity",
  "unitAmount",
];

const headerAliases: Record<string, BulkPaymentVoucherField> = {
  "pv date": "pvDate",
  division: "division",
  "project name": "division",
  "project code": "division",
  subproject: "projectSubCode",
  "subproject code": "projectSubCode",
  "sub-project code": "projectSubCode",
  "director email": "directorEmail",
  director: "directorEmail",
  "approve by": "directorEmail",
  "approved by": "directorEmail",
  "project manager email": "projectManagerEmail",
  "recipient name": "recipientName",
  "recipient email": "recipientEmail",
  "recipient ic number": "recipientIc",
  "recipient ic": "recipientIc",
  "ic number": "recipientIc",
  "recipient is malaysian": "recipientIsMalaysian",
  "malaysia or not": "recipientIsMalaysian",
  "malaysian or not": "recipientIsMalaysian",
  "payment method": "paymentMethod",
  "bank name": "bankName",
  "bank account number": "bankAccountNumber",
  "purpose of payment": "purpose",
  purpose: "purpose",
  "account code": "accountCode",
  "line description": "lineDescription",
  description: "lineDescription",
  quantity: "quantity",
  "unit amount": "unitAmount",
  "unit price": "unitAmount",
  "tax amount": "taxAmount",
  tax: "taxAmount",
};

function normalizeHeader(value: string) {
  return value
    .replace(/^\uFEFF/, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function parseCsv(csvText: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;

  for (let index = 0; index < csvText.length; index += 1) {
    const character = csvText[index];
    const next = csvText[index + 1];
    if (character === '"') {
      if (quoted && next === '"') {
        value += '"';
        index += 1;
      } else quoted = !quoted;
    } else if (character === "," && !quoted) {
      row.push(value);
      value = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && next === "\n") index += 1;
      row.push(value);
      if (row.some((cell) => cell.trim())) rows.push(row);
      row = [];
      value = "";
    } else value += character;
  }

  if (quoted)
    throw new Error("The Google Sheet contains an unclosed quoted value.");
  row.push(value);
  if (row.some((cell) => cell.trim())) rows.push(row);
  return rows;
}

export function createRowsFromCsv(csvText: string, directory?: BulkSheetOptions) {
  const parsed = parseCsv(csvText);
  if (parsed.length < 2) {
    throw new Error(
      "The Google Sheet must contain a header row and at least one Payment Voucher row.",
    );
  }

  const [headers, ...dataRows] = parsed;
  const indexes = new Map<BulkPaymentVoucherField, number>();
  headers.forEach((header, index) => {
    const field = headerAliases[normalizeHeader(header)];
    if (field) indexes.set(field, index);
  });
  const missing = requiredFields.filter((field) => !indexes.has(field));
  if (missing.length) {
    throw new Error(
      `The Google Sheet is missing required columns: ${missing
        .map((field) => (field === "division" ? "Project Name" : field))
        .join(", ")}.`,
    );
  }

  const importStatusIndex = headers.findIndex((header) =>
    ["import status", "submission status", "estuary status"].includes(
      normalizeHeader(header),
    ),
  );
  const keyColumn = headers.findIndex((header) => normalizeHeader(header) === "estuary row key");
  const seenKeys = new Set<string>();
  const rows = dataRows
    .filter((values) => {
      if (!values.some((cell) => cell.trim())) return false;
      if (importStatusIndex < 0) return true;
      const status = String(values[importStatusIndex] ?? "")
        .trim()
        .toUpperCase();
      return !["IMPORTED", "SUBMITTED", "COMPLETED", "YES"].includes(status);
    })
    .map((values, index) => {
      const fields: Partial<Record<BulkPaymentVoucherField, unknown>> = {};
      indexes.forEach((column, field) => {
        fields[field] = values[column] ?? "";
      });
      if (!String(fields.lineDescription ?? "").trim()) fields.lineDescription = fields.purpose;
      const date = String(fields.pvDate ?? "").trim();
      const ic = String(fields.recipientIc ?? "").trim();
      if (!/^\d{2}\/\d{2}\/\d{4}$/.test(date) || !normalizeBulkPvDate(date)) {
        throw new Error(`Voucher ${index + 1}: enter a valid PV date in DD/MM/YYYY format.`);
      }
      if (!/^\d{6}-\d{2}-\d{4}$/.test(ic)) {
        throw new Error(`Voucher ${index + 1}: enter the recipient IC as YYMMDD-XX-XXXX, including both hyphens.`);
      }
      const accountLabel = String(fields.accountCode ?? "").trim();
      const possibleCode = accountLabel.split(/\s+/, 1)[0];
      if (directory && !directory.accounts.includes(accountLabel) && directory.accounts.includes(possibleCode)) {
        fields.accountCode = possibleCode;
      }
      const sourceRowKey = values[keyColumn]?.trim();
      if (!sourceRowKey) return normalizeBulkPaymentVoucherRow(fields);
      if (seenKeys.has(sourceRowKey)) {
        throw new Error(`Voucher ${index + 1} duplicates an Estuary row key. Clear the key on the copied row and edit it again in Google Sheets.`);
      }
      seenKeys.add(sourceRowKey);
      return { ...normalizeBulkPaymentVoucherRow(fields), sourceRowKey };
    });

  if (!rows.length) {
    throw new Error(
      "No unimported Payment Voucher rows were found in the Google Sheet.",
    );
  }
  return rows;
}
