import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { PaymentVoucherRecord } from "@/domain/payment-vouchers/types";
import { PaymentVoucherForm } from "./payment-voucher-form";

vi.mock(
  "@/features/payment-request/components/shared/use-project-manager-directory",
  async (importOriginal) => ({
    ...await importOriginal<object>(),
    useProjectManagerDirectory: () => [
      {
        code: "MANAGED",
        managerId: "manager-a",
        managerName: "Assigned Manager A",
      },
      { code: "UNASSIGNED", managerId: "" },
      {
        code: "OTHER",
        managerId: "manager-b",
        managerName: "Unrelated Manager B",
      },
    ],
  }),
);

function renderForm(division?: string) {
  const initialVoucher = division
    ? ({ division, lines: [] } as PaymentVoucherRecord)
    : undefined;
  return renderToStaticMarkup(
    createElement(PaymentVoucherForm, { initialVoucher, onContinue: vi.fn() }),
  );
}

describe("Payment Voucher Project Manager field", () => {
  it("shows the selected project's assigned Manager in a read-only field", () => {
    const html = renderForm("MANAGED");
    expect(html).toMatch(/Project Manager \(notified only\)<\/span><input[^>]+readOnly=""[^>]+value="Assigned Manager A"/i);
    expect(html).not.toContain("Unrelated Manager B");
  });

  it.each([
    [undefined, "Select a project first"],
    ["UNASSIGNED", "No Project Manager assigned"],
  ])("shows an empty Manager field for project %s", (division, placeholder) => {
    const html = renderForm(division);
    const field = html.match(/Project Manager \(notified only\)<\/span>(<input[^>]*>)/)?.[1];
    expect(field).toContain(`placeholder="${placeholder}"`);
    expect(field).toContain('value=""');
    expect(html).not.toContain("Unrelated Manager B");
  });
});
