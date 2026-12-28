import { describe, expect, it } from "vitest";

import { bulkManagerOptions, bulkManagerValue, createRowsFromCsv, validateBulkSheetOptions } from "./bulk-google-sheet";
import { convertBulkRowToCreatePaymentVoucherInput, displayBulkPvDate } from "./bulk-upload";
import { validateBulkPaymentVoucherRow } from "./bulk-validation";

const headers =
  "PV Date,Recipient Name,Recipient Email,Recipient Is Malaysian,Recipient IC Number,Payment Method,Purpose of Payment,Project Name,Subproject,Director Email,Account Code,Line Description,Quantity,Unit Amount";
const data =
  "23/12/2026,Dummy One,one@example.invalid,Yes,010101-01-0101,Cash,TEST ONLY,PILOT-A,travel,Example Director <director@example.invalid>,900-001,Dummy transport,1,25";
const directors = [{ email: "director@example.invalid", name: "Example Director", id: "pilot-director" }];
const directory = {
  projects: [{ code: "PILOT-A", subprojects: ["TRAVEL"], managerEmail: "" }],
  accounts: ["900-001"],
  directors,
};

describe("PV pilot spreadsheet import", () => {
  it("uses the project assignment and ignores an unrelated Manager from a saved row", () => {
    const [row] = createRowsFromCsv(`${headers}\n${data}`);
    const savedRow = { ...row, projectManagerId: "unrelated-manager" };
    const assignedDirectory = {
      ...directory,
      projects: [{ ...directory.projects[0], managerId: "assigned-manager" }],
      managers: [{ id: "unrelated-manager", name: "Unrelated Manager" }],
    };
    expect(bulkManagerOptions(savedRow, assignedDirectory).map(({ id }) => id))
      .toEqual(["assigned-manager"]);
    expect(bulkManagerValue(savedRow, assignedDirectory)).toBe("assigned-manager");
    expect(bulkManagerValue(savedRow, directory)).toBe("");
    expect(validateBulkSheetOptions(savedRow, directory)).toEqual([]);
  });

  it("maps reordered headers and preserves subproject, recipient identifiers, and amount", () => {
    const rows = createRowsFromCsv(`${headers}\n${data}\n${data.replace("Dummy One", "Dummy Two")}`);
    expect(rows).toHaveLength(2);
    expect(validateBulkSheetOptions(rows[0], directory)).toEqual([]);
    expect(convertBulkRowToCreatePaymentVoucherInput(rows[0], "requester", directors)).toMatchObject({
      projectSubCode: "TRAVEL",
      recipientIc: "010101010101",
      directorId: "pilot-director",
      lines: [{ accountCode: "900-001", description: "Dummy transport", unitAmount: 25 }],
    });
  });

  it.each([
    [headers.replace("Line Description,", ""), data.replace("Dummy transport,", "")],
    [headers, data.replace("Dummy transport", "")],
  ])("uses the payment purpose when the Sheet does not supply a line description", (header, rowData) => {
    const [row] = createRowsFromCsv(`${header}\n${rowData}`);
    expect(validateBulkPaymentVoucherRow(row, directors).isValid).toBe(true);
    expect(convertBulkRowToCreatePaymentVoucherInput(row, "requester", directors).lines[0].description).toBe("TEST ONLY");
  });

  it("matches an account label to the current account code", () => {
    const [row] = createRowsFromCsv(
      `${headers}\n${data.replace("900-001", "900-001 Transport")}`,
      directory,
    );
    expect(row.accountCode).toBe("900-001");
    expect(validateBulkSheetOptions(row, directory)).toEqual([]);
  });

  it("reports stale directory choices before approval", () => {
    const [row] = createRowsFromCsv(`${headers}\n${data}`);
    expect(validateBulkSheetOptions({ ...row, projectSubCode: "OTHER", accountCode: "OLD" }, directory)
      .map(({ field }) => field)).toEqual(["projectSubCode", "accountCode"]);
  });

  it("imports and validates a voucher without a Recipient Email column", () => {
    const [row] = createRowsFromCsv(
      `${headers.replace("Recipient Email,", "")}\n${data.replace("one@example.invalid,", "")}`,
    );
    expect(validateBulkPaymentVoucherRow(row, directors).isValid).toBe(true);
    expect(convertBulkRowToCreatePaymentVoucherInput(row, "requester", directors).recipientEmail).toBe("");
    expect(validateBulkPaymentVoucherRow({ ...row, recipientEmail: "invalid" }, directors).isValid).toBe(false);
  });

  it("reads Generator dates as day/month/year and normalizes dates and dashed ICs for submission", () => {
    const [row] = createRowsFromCsv(
      `${headers}\n${data.replace("23/12/2026", "03/04/2026")}`,
    );
    expect(displayBulkPvDate(row.pvDate)).toBe("03/04/2026");
    expect(convertBulkRowToCreatePaymentVoucherInput(row, "requester", directors)).toMatchObject({
      pvDate: "2026-04-03",
      recipientIc: "010101010101",
    });
    expect(validateBulkPaymentVoucherRow({ ...row, pvDate: "31/02/2026" }, directors).errors)
      .toContainEqual({ field: "pvDate", message: "Enter a valid PV date in DD/MM/YYYY format." });
  });

  it.each(["2026-12-23", "31/02/2026", "3/04/2026"])("rejects %s at import", (date) => {
    expect(() => createRowsFromCsv(`${headers}\n${data.replace("23/12/2026", date)}`))
      .toThrow("Voucher 1: enter a valid PV date in DD/MM/YYYY format.");
  });

  it("requires the dashed IC format at import", () => {
    expect(() => createRowsFromCsv(`${headers}\n${data.replace("010101-01-0101", "010101010101")}`))
      .toThrow("Voucher 1: enter the recipient IC as YYMMDD-XX-XXXX, including both hyphens.");
  });
});
