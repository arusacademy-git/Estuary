import { describe, expect, it } from "vitest";
import { PETTY_CASH_SUPPORTING_MAX_BYTES } from "@/domain/payment-requests/petty-cash/types";
import { decodePettyCashSupportingUpload } from "./supporting-document";

const pdf = Buffer.from("%PDF-1.7");
const upload = {
  fileName: "quotation.pdf",
  mimeType: "application/pdf" as const,
  dataUrl: "data:application/pdf;base64," + pdf.toString("base64"),
};

describe("Petty Cash supporting documents", () => {
  it("decodes a PDF attachment", () => {
    expect(decodePettyCashSupportingUpload(upload)).toEqual(pdf);
  });

  it("refuses a declared type that differs from the content", () => {
    expect(() => decodePettyCashSupportingUpload({ ...upload, mimeType: "image/png" })).toThrow();
    expect(() => decodePettyCashSupportingUpload({
      ...upload,
      dataUrl: "data:application/pdf;base64," + Buffer.from("<html>").toString("base64"),
    })).toThrow();
  });

  it("refuses a file above the upload limit", () => {
    const oversized = Buffer.alloc(PETTY_CASH_SUPPORTING_MAX_BYTES + 1);
    pdf.copy(oversized);
    expect(() => decodePettyCashSupportingUpload({
      ...upload,
      dataUrl: "data:application/pdf;base64," + oversized.toString("base64"),
    })).toThrow();
  });
});
