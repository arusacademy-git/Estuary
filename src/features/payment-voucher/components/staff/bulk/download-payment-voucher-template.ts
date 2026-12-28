import { BULK_PAYMENT_VOUCHER_CSV_HEADERS } from "@/domain/payment-vouchers/bulk-upload";
import { createRowsFromCsv, type BulkSheetOptions } from "@/domain/payment-vouchers/bulk-google-sheet";
import { bulkVoucherLimit } from "@/domain/payment-vouchers/bulk-voucher-job";
import type { CellValue } from "exceljs";

const mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
export const pvExcelHeaders: string[] = [...BULK_PAYMENT_VOUCHER_CSV_HEADERS];
pvExcelHeaders[1] = "Project Name";
pvExcelHeaders.splice(2, 0, "Subproject");

export async function fetchPaymentVoucherTemplateOptions(): Promise<BulkSheetOptions> {
  const response = await fetch("/api/v1/payment-vouchers/bulk/google-sheet/options", { cache: "no-store" });
  if (!response.ok) throw new Error("Could not load current template choices. Please try again.");
  return response.json();
}

export async function buildPaymentVoucherExcelTemplate(directory: BulkSheetOptions) {
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Estuary";
  const sheet = workbook.addWorksheet("Payment Vouchers", { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.columns = pvExcelHeaders.map(header => ({ header, width: /Purpose|Description/.test(header) ? 38 : 25 }));
  const lookup = workbook.addWorksheet("Estuary lookup", { state: "veryHidden" });
  const lists = [directory.projects.map(p => p.code), directory.accounts,
  directory.directors.map(d => d.email), ["Yes", "No"], ["Bank Transfer", "Cash", "Cheque", "IBG", "DuitNow"]];
  const names = ["_PV_PROJECTS", "_PV_ACCOUNTS", "_PV_DIRECTORS", "_PV_NATIONALITY", "_PV_METHODS"];
  lists.forEach((values, index) => {
    const column = lookup.getColumn(index + 1);
    values.forEach((value, row) => { lookup.getCell(row + 1, index + 1).value = value; });
    workbook.definedNames.add(`'Estuary lookup'!$${column.letter}$1:$${column.letter}$${Math.max(1, values.length)}`, names[index]);
  });
  directory.projects.forEach((project, index) => {
    const column = lookup.getColumn(index + 7);
    project.subprojects.forEach((suffix, row) => { lookup.getCell(row + 1, index + 7).value = suffix; });
    workbook.definedNames.add(`'Estuary lookup'!$${column.letter}$1:$${column.letter}$${Math.max(1, project.subprojects.length)}`, `_PV_SUB_${index + 1}`);
  });
  sheet.getRow(1).height = 36;
  sheet.getRow(1).eachCell(cell => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF203F68" } };
    cell.alignment = { wrapText: true, vertical: "middle" };
  });
  for (let row = 2; row <= bulkVoucherLimit + 1; row++) {
    sheet.getRow(row).height = 25;
    for (let column = 1; column <= pvExcelHeaders.length; column++) {
      const cell = sheet.getCell(row, column);
      cell.numFmt = column >= 15 ? "0.00" : "@";
      cell.alignment = { vertical: "middle", wrapText: true };
    }
    sheet.getCell(row, 1).numFmt = "dd/mm/yyyy";
    const dropdowns: [number, string][] = [[2, names[0]], [4, names[2]], [8, names[3]], [9, names[4]], [13, names[1]],
    [3, `INDIRECT("_PV_SUB_"&IFERROR(MATCH(B${row},_PV_PROJECTS,0),1))`]];
    for (const [column, formula] of dropdowns) sheet.getCell(row, column).dataValidation = {
      type: "list", allowBlank: true, formulae: [formula], showErrorMessage: true,
      errorTitle: "Choose a template option", error: "Choose a value from the dropdown. Download a fresh template if choices have changed.",
    };
  }
  sheet.autoFilter = { from: "A1", to: "Q1" };
  sheet.getCell("C1").note = "Choose the Project Name first, then its subproject. If you change project, select the subproject again.";
  sheet.getCell("G1").note = "Keep as text: YYMMDD-XX-XXXX. Do not remove leading zeros.";
  sheet.getCell("K1").note = "Keep bank account numbers as text, including leading zeros.";
  const instructions = workbook.addWorksheet("Instructions");
  instructions.columns = [{ width: 25 }, { width: 105 }];
  instructions.addRows([
    ["1. Complete", `Enter one voucher per row, up to ${bulkVoucherLimit} vouchers. No sample payment is prefilled.`],
    ["2. Choose", "Choose project first, then subproject, Director email and account code using the dropdowns. Reference lists show assigned Managers."],
    ["3. Dates and IDs", "PV Date: DD/MM/YYYY or an Excel date. Malaysian IC: YYMMDD-XX-XXXX. Keep IC and bank account numbers as text."],
    ["4. Amounts", "Enter quantity, unit amount and tax amount (use 0 for no tax). Recipient email is optional. Do not use cell formulas."],
    ["5. Upload", "Save as .xlsx, upload in Estuary, check validation, then continue to review and submit. Uploading does not submit vouchers."],
    ["Current choices", "Choices are loaded when you download. If Administration changes projects or accounts, download a fresh template. No refresh code is needed for Excel."],
    ["Subprojects", "Subproject is optional where not applicable. A selected subproject must belong to the selected project."],
  ]);
  instructions.eachRow(row => { row.alignment = { wrapText: true, vertical: "top" }; row.height = 44; });
  const reference = workbook.addWorksheet("Reference");
  reference.columns = ["Project Name", "Active subprojects", "Assigned Manager email", "Director", "Director email", "Account code"].map(header => ({ header, width: 32 }));
  const length = Math.max(directory.projects.length, directory.directors.length, directory.accounts.length);
  for (let index = 0; index < length; index++) {
    const project = directory.projects[index], director = directory.directors[index];
    reference.addRow([project?.code ?? "", project?.subprojects.join(", ") ?? "", project?.managerEmail ?? "", director?.name ?? "", director?.email ?? "", directory.accounts[index] ?? ""]);
  }
  return workbook;
}

export async function downloadPaymentVoucherExcelTemplate() {
  const workbook = await buildPaymentVoucherExcelTemplate(await fetchPaymentVoucherTemplateOptions());
  const buffer = await workbook.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([new Uint8Array(buffer as ArrayBuffer)], { type: mime }));
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = "estuary-payment-voucher-bulk-template.xlsx";
  document.body.appendChild(anchor); anchor.click(); anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function excelText(value: CellValue, address: string): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return `${String(value.getUTCDate()).padStart(2, "0")}/${String(value.getUTCMonth() + 1).padStart(2, "0")}/${value.getUTCFullYear()}`;
  if (typeof value === "object") {
    if ("formula" in value || "sharedFormula" in value) throw new Error(`Cell ${address}: replace the formula with its value before uploading.`);
    if ("richText" in value) return value.richText.map(part => part.text).join("");
    if ("text" in value) return value.text;
    throw new Error(`Cell ${address}: contains an unsupported or error value.`);
  }
  return String(value);
}

export async function readPaymentVoucherExcel(buffer: ArrayBuffer, directory: BulkSheetOptions) {
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.getWorksheet("Payment Vouchers");
  if (!sheet) throw new Error('Use the Excel template with its "Payment Vouchers" tab.');
  if (sheet.columnCount > 40 || sheet.rowCount > 1001) throw new Error(`Keep the workbook to ${bulkVoucherLimit} vouchers using the downloaded template.`);
  const rows: string[][] = [];
  sheet.eachRow((row, number) => {
    const values: string[] = [];
    for (let column = 1; column <= sheet.columnCount; column++) {
      const cell = row.getCell(column);
      values.push(excelText(cell.value, cell.address));
    }
    if (number === 1 || values.some(value => value.trim())) rows.push(values);
  });
  const csv = rows.map(row => row.map(value => '"' + value.replaceAll('"', '""') + '"').join(",")).join("\n");
  // Preserve Afiq's header/date/identity/status handling and row normalization.
  const parsed = createRowsFromCsv(csv, directory);
  if (parsed.length > bulkVoucherLimit) throw new Error(`Upload at most ${bulkVoucherLimit} vouchers at a time.`);
  return parsed;
}
