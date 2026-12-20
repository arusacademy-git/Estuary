import { describe, expect, it } from "vitest";

import { claimReceiptLinks, emptyClaimReceipt } from "./receipts";
import { validateClaimLine, validateClaimRequest } from "./validation";

const line = {
  id: "line-1",
  expenseDate: "2026-11-27",
  supplier: "Vendor",
  details: "Workshop materials",
  receiptFileName: "receipt.pdf",
  receiptMimeType: "application/pdf",
  receiptFileSize: 100,
  accountType: "600-005 PROJECT CONSUMABLES",
  division: "V-KARISMA-YH",
  amount: 50,
  from: "",
  to: "",
  kilometers: 0,
};

describe("Claims validation", () => {
  it("accepts a complete expense line", () => {
    expect(validateClaimLine("EXPENSE", line, false)).toEqual({});
  });

  it("uses Project Name wording for the backward-compatible division field", () => {
    const errors = validateClaimLine(
      "MILEAGE",
      { ...line, division: "", from: "Office", to: "School", kilometers: 10 },
      false,
    );
    expect(errors.division).toBe("Project name is required.");
  });

  it("shows both a stored upload and an additional link", () => {
    const item = {
      ...line,
      receiptDocumentId: "first-document",
      additionalReceipt: {
        ...emptyClaimReceipt(),
        receiptLink: "https://drive.google.com/file/d/second/view",
      },
    };
    expect(validateClaimLine("INTERNET_COMMUTE", item, false).receipt).toBeUndefined();
    expect(claimReceiptLinks(item, "finance-1").map((receipt) => receipt.href)).toEqual([
      "/api/v1/payment-requests/claims/documents/first-document?userId=finance-1",
      "https://drive.google.com/file/d/second/view",
    ]);
  });

  it("accepts a link in the second slot and rejects an invalid link there", () => {
    const item = {
      ...line,
      ...emptyClaimReceipt(),
      additionalReceipt: { ...emptyClaimReceipt(), receiptLink: "https://drive.google.com/file/d/receipt/view" },
    };
    expect(validateClaimLine("TECH", item, false).receipt).toBeUndefined();
    item.additionalReceipt.receiptLink = "invalid-link";
    expect(validateClaimLine("TECH", item, false).receipt).toBeTruthy();
  });

  it("requires the request declaration", () => {
    const errors = validateClaimRequest({
      claimDate: "2026-11-27",
      contact: "0123456789",
      directorId: "director-1",
      requesterId: "staff-1",
      claimType: "EXPENSE",
      techExtended: false,
      lines: [line],
      context: { medicalUsedThisYear: 0 },
      confirmed: false,
    });
    expect(errors.confirmed).toBeTruthy();
  });
});
