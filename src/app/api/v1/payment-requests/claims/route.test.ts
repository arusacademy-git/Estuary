import { beforeEach, describe, expect, it, vi } from "vitest";

const { createClaim, notify } = vi.hoisted(() => ({ createClaim: vi.fn(), notify: vi.fn() }));

vi.mock("@/data/payment-requests/claims/prisma-repository", () => ({
  createClaimInDatabase: createClaim,
}));
vi.mock("@/lib/slack/request-thread", () => ({ scheduleSlackRequestNotice: notify }));

import { POST } from "./route";

const line = {
  id: "item-one",
  expenseDate: "2026-12-17",
  supplier: "Internet provider",
  details: "Monthly service",
  receiptFileName: "",
  receiptMimeType: "",
  receiptFileSize: 0,
  accountType: "Internet",
  division: "",
  amount: 50,
  from: "",
  to: "",
  kilometers: 0,
};

function claimForm() {
  const form = new FormData();
  form.set("payload", JSON.stringify({
    organizationId: "arus-org",
    requesterId: "staff-1",
    requesterName: "Staff",
    requesterPosition: "Employee",
    requesterRole: "staff",
    requesterContact: "0123456789",
    claimDate: "2026-12-18",
    claimType: "INTERNET_COMMUTE",
    techExtended: false,
    lines: [line],
  }));
  return form;
}

function submit(form: FormData) {
  return POST(new Request("http://localhost/api/v1/payment-requests/claims", {
    method: "POST",
    body: form,
  }));
}

describe("Claim supporting-document uploads", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    createClaim.mockResolvedValue({ id: "claim-one" });
  });

  it("passes both supporting uploads to the same item", async () => {
    const form = claimForm();
    form.set("receipt:item-one", new File(["first"], "invoice.pdf", { type: "application/pdf" }));
    form.set("receipt:item-one:additional", new File(["second"], "payment.pdf", { type: "application/pdf" }));

    expect((await submit(form)).status).toBe(201);
    expect(createClaim).toHaveBeenCalledWith(expect.any(Object), [
      expect.objectContaining({ lineId: line.id, slot: 1, fileName: "invoice.pdf" }),
      expect.objectContaining({ lineId: line.id, slot: 2, fileName: "payment.pdf" }),
    ], "submit");
  });

  it("rejects multiple files for one slot before saving the claim", async () => {
    const form = claimForm();
    const file = new File(["first"], "invoice.pdf", { type: "application/pdf" });
    form.append("receipt:item-one", file);
    form.append("receipt:item-one", file);

    const response = await submit(form);

    expect((await response.json()).message).toContain("at most two");
    expect(createClaim).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });
});
