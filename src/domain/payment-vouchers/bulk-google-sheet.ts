import { PAYMENT_VOUCHER_ACCOUNT_OPTIONS, PROJECT_SUB_CODE_OPTIONS } from "@/shared/constants/payment-options";
import {
  normalizeBulkPvDate,
  normalizeBulkPaymentVoucherRow,
  type BulkPaymentVoucherField,
  type BulkPaymentVoucherRow,
  type BulkValidationError,
} from "@/domain/payment-vouchers/bulk-upload";

/** Only a completely unconfigured project uses the shared list; inactive rows still count. */
export function resolveBulkSubprojectOptions(rows: ReadonlyArray<{ suffix: string; is_active: boolean }>) {
  return {
    source: rows.length ? "ADMIN" as const : "SHARED" as const,
    subprojects: rows.length
      ? rows.filter((row) => row.is_active).map((row) => row.suffix)
      : [...PROJECT_SUB_CODE_OPTIONS],
  };
}

export type BulkSheetOptions = {
  projects: {
    code: string;
    managerEmail: string;
    managerId?: string;
    managerName?: string;
    managerCount?: number;
    subprojects: string[];
    subprojectSource?: "ADMIN" | "SHARED";
  }[];
  accounts: string[];
  directors: { name: string; email: string }[];
  accountOptions?: { value: string; label: string }[];
  accountSource?: "ADMIN" | "SHARED";
  requester?: { id: string; role: string };
  managers?: { id: string; name: string; email?: string }[];
  developerManager?: { id: string; name: string; email: string };
};

/** An empty directory enables shared fallback; inactive-only Admin rows do not. */
export function resolveBulkAccountOptions(
  rows: { code: string; name?: string; is_active: boolean }[],
) {
  const source = rows.length ? ("ADMIN" as const) : ("SHARED" as const);
  const options = rows.length
    ? rows
        .filter((row) => row.is_active)
        .map((row) => ({
          value: row.code,
          label: row.name ? `${row.code} – ${row.name}` : row.code,
        }))
    : PAYMENT_VOUCHER_ACCOUNT_OPTIONS.map((option) => ({ ...option }));
  return { source, options };
}
export function bulkSheetAccountOptions(directory: BulkSheetOptions | null) {
  if (!directory) return [];
  return (
    directory.accountOptions ??
    directory.accounts.map(
      (code) =>
        PAYMENT_VOUCHER_ACCOUNT_OPTIONS.find((option) => option.value === code) ?? {
          value: code,
          label: code,
        },
    )
  );
}

/** Match single PV routing using server-provided requester/assignment choices. */
export function bulkManagerOptions(
  row: BulkPaymentVoucherRow,
  directory: BulkSheetOptions | null | undefined,
) {
  if (!directory || directory.requester?.role === "director") return [];
  const project = directory.projects.find((project) => project.code === row.division);
  const assigned = project?.managerId
    ? {
        id: project.managerId,
        name: project.managerName || project.managerEmail || "Assigned project Manager",
      }
    : undefined;
  if (!assigned || assigned.id === directory.requester?.id)
    return (directory.managers ?? []).filter((manager) => manager.id !== directory.requester?.id);
  return [
    assigned,
    ...(directory.developerManager &&
    directory.developerManager.id !== assigned.id &&
    directory.developerManager.id !== directory.requester?.id
      ? [directory.developerManager]
      : []),
  ];
}
export function bulkManagerValue(
  row: BulkPaymentVoucherRow,
  directory: BulkSheetOptions | null | undefined,
) {
  if (directory?.requester?.role === "director") return "";
  if (row.projectManagerId) return row.projectManagerId;
  const project = directory?.projects.find((project) => project.code === row.division);
  if (row.projectManagerEmail) {
    if (row.projectManagerEmail === directory?.developerManager?.email)
      return directory.developerManager.id;
    const selected = directory?.managers?.find(
      (manager) => manager.email?.toLowerCase() === row.projectManagerEmail.toLowerCase(),
    );
    if (selected) return selected.id;
    if (row.projectManagerEmail !== project?.managerEmail) return "unavailable-manager";
  }
  return project?.managerId && project.managerId !== directory?.requester?.id
    ? project.managerId
    : "";
}
export function validateBulkManagerRouting(
  row: BulkPaymentVoucherRow,
  directory: BulkSheetOptions,
) {
  const errors: BulkValidationError[] = [];
  if (directory.requester?.role === "director") return errors;
  const project = directory.projects.find((project) => project.code === row.division);
  if ((project?.managerCount ?? 0) > 1)
    errors.push({
      field: "projectManagerId",
      message: "This project needs exactly one assigned Manager. Check Administration.",
    });
  // Older directory fixtures remain compatible; production responses carry requester identity.
  if (
    directory.requester &&
    !bulkManagerOptions(row, directory).some(
      (manager) => manager.id === bulkManagerValue(row, directory),
    )
  )
    errors.push({
      field: "projectManagerId",
      message: "Choose another active Manager for the notification.",
    });
  return errors;
}

export function validateBulkSheetOptions(row: BulkPaymentVoucherRow, directory: BulkSheetOptions) {
  const errors: BulkValidationError[] = [];
  const project = directory.projects.find(({ code }) => code === row.division);
  if (!project) errors.push({ field: "division", message: "Choose an active Estuary project." });
  if (project && row.projectSubCode && !project.subprojects.includes(row.projectSubCode))
    errors.push({
      field: "projectSubCode",
      message: "Choose an active subproject for this project.",
    });
  if (!directory.accounts.includes(row.accountCode))
    errors.push({ field: "accountCode", message: "Choose an available account code." });
  if (!directory.directors.some(({ email }) => email.toLowerCase() === row.directorEmail))
    errors.push({ field: "directorEmail", message: "Choose an active Estuary Director." });
  errors.push(...validateBulkManagerRouting(row, directory));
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
  "project sub-code": "projectSubCode",
  "project sub code": "projectSubCode",
  "director email": "directorEmail",
  director: "directorEmail",
  "approve by": "directorEmail",
  "approved by": "directorEmail",
  "project manager email": "projectManagerEmail",
  "recipient name": "recipientName",
  "recipient email": "recipientEmail",
  "recipient email (optional)": "recipientEmail",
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
  amount: "unitAmount",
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

  if (quoted) throw new Error("The Google Sheet contains an unclosed quoted value.");
  row.push(value);
  if (row.some((cell) => cell.trim())) rows.push(row);
  return rows;
}

export function createRowsFromCsv(
  csvText: string,
  directory?: BulkSheetOptions,
  options: { completeInApp?: boolean; ignoreSubmissionStatus?: boolean; allowEmpty?: boolean } = {},
) {
  const parsed = parseCsv(csvText);
  if (parsed.length < 2 && !options.allowEmpty) {
    throw new Error(
      "The Google Sheet must contain a header row and at least one Payment Voucher row.",
    );
  }

  const [headers = [], ...dataRows] = parsed;
  const indexes = new Map<BulkPaymentVoucherField, number>();
  headers.forEach((header, index) => {
    const field = headerAliases[normalizeHeader(header)];
    if (field) indexes.set(field, index);
  });
  const missing = requiredFields.filter(
    (field) =>
      !(options.completeInApp && ["accountCode", "directorEmail", "quantity"].includes(field)) &&
      !indexes.has(field),
  );
  if (missing.length) {
    throw new Error(
      `The Google Sheet is missing required columns: ${missing
        .map((field) => (field === "division" ? "Project Name" : field))
        .join(", ")}.`,
    );
  }

  const importStatusIndex = headers.findIndex((header) =>
    ["import status", "submission status", "estuary status"].includes(normalizeHeader(header)),
  );
  const keyColumn = headers.findIndex((header) => normalizeHeader(header) === "estuary row key");
  const seenKeys = new Set<string>();
  const rows = dataRows
    .filter((values) => {
      // Blank template rows contain a prefilled No; helper/status cells are not payment entries.
      if (![...indexes.values()].some((column) => String(values[column] ?? "").trim()))
        return false;
      if (options.ignoreSubmissionStatus || importStatusIndex < 0) return true;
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
      if (options.completeInApp) {
        if (!indexes.has("quantity")) fields.quantity = "1";
        if (directory && fields.directorEmail) {
          const label = String(fields.directorEmail).trim().toLowerCase();
          const matches = directory.directors.filter(
            (d) => d.email.toLowerCase() === label || d.name.trim().toLowerCase() === label,
          );
          if (matches.length === 1) fields.directorEmail = matches[0].email;
        }
      }
      if (!String(fields.lineDescription ?? "").trim()) fields.lineDescription = fields.purpose;
      const date = String(fields.pvDate ?? "").trim();
      const ic = String(fields.recipientIc ?? "").trim();
      if (
        !options.completeInApp &&
        (!/^\d{2}\/\d{2}\/\d{4}$/.test(date) || !normalizeBulkPvDate(date))
      ) {
        throw new Error(`Voucher ${index + 1}: enter a valid PV date in DD/MM/YYYY format.`);
      }
      if (!options.completeInApp && normalizeBulkPaymentVoucherRow(fields).recipientIsMalaysian !== "no" && !/^(?:\d{12}|\d{6}-\d{2}-\d{4})$/.test(ic)) {
        throw new Error(
          `Voucher ${index + 1}: enter the recipient IC as YYMMDD-XX-XXXX, including both hyphens.`,
        );
      }
      const accountLabel = String(fields.accountCode ?? "").trim();
      const possibleCode = accountLabel.split(/\s+/, 1)[0];
      if (
        directory &&
        !directory.accounts.includes(accountLabel) &&
        directory.accounts.includes(possibleCode)
      ) {
        fields.accountCode = possibleCode;
      }
      const sourceRowKey = values[keyColumn]?.trim();
      if (!sourceRowKey) return normalizeBulkPaymentVoucherRow(fields);
      if (seenKeys.has(sourceRowKey)) {
        throw new Error(
          `Voucher ${index + 1} duplicates an Estuary row key. Clear the key on the copied row and edit it again in Google Sheets.`,
        );
      }
      seenKeys.add(sourceRowKey);
      return { ...normalizeBulkPaymentVoucherRow(fields), sourceRowKey };
    });

  if (!rows.length && !options.allowEmpty) {
    throw new Error("No unimported Payment Voucher rows were found in the Google Sheet.");
  }
  return rows;
}

/** Open the configured master in Google's copy screen, without editing the master. */
export function paymentVoucherTemplateCopyUrl(value: string) {
  try {
    const url = new URL(value);
    const match = /^\/spreadsheets\/d\/([a-zA-Z0-9_-]+)(?:\/|$)/.exec(url.pathname);
    if (url.protocol !== "https:" || url.hostname !== "docs.google.com" || !match) return "";
    return `https://docs.google.com/spreadsheets/d/${match[1]}/copy`;
  } catch {
    return "";
  }
}

/** Payment identity excludes account/Director choices completed in Estuary and row position. */
export function bulkSheetRowIdentity(
  row: Pick<
    BulkPaymentVoucherRow,
    | "pvDate"
    | "division"
    | "projectSubCode"
    | "recipientName"
    | "recipientEmail"
    | "recipientIc"
    | "recipientIsMalaysian"
    | "paymentMethod"
    | "bankName"
    | "bankAccountNumber"
    | "purpose"
    | "quantity"
    | "unitAmount"
    | "taxAmount"
  >,
) {
  const text = (value: string | undefined) =>
    (value ?? "").trim().replace(/\s+/g, " ").toUpperCase();
  const number = (value: string) =>
    Number(
      value
        .replace(/,/g, "")
        .replace(/^RM\s*/i, "")
        .trim(),
    );
  const amount = number(row.quantity) * number(row.unitAmount) + number(row.taxAmount || "0");
  return JSON.stringify([
    normalizeBulkPvDate(row.pvDate) || text(row.pvDate),
    text(row.division),
    text(row.projectSubCode),
    text(row.recipientName),
    text(row.recipientEmail),
    row.recipientIc.replace(/[^0-9a-z]/gi, "").toUpperCase(),
    row.recipientIsMalaysian,
    text(row.paymentMethod).replace(/[_-]/g, " "),
    text(row.bankName),
    row.bankAccountNumber.replace(/[\s-]/g, ""),
    text(row.purpose),
    Number.isFinite(amount) ? amount.toFixed(2) : [row.quantity, row.unitAmount, row.taxAmount],
  ]);
}
