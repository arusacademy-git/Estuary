import { beforeEach, expect, it, vi } from "vitest";

const { auth, getDraft, listDrafts } = vi.hoisted(() => ({
  auth: vi.fn(),
  getDraft: vi.fn(),
  listDrafts: vi.fn(),
}));
vi.mock("@/auth", () => ({ auth }));
vi.mock("@/data/payment-requests/manual-drafts/prisma-repository", () => ({
  getManualFormDraft: getDraft,
  listManualFormDrafts: listDrafts,
}));

import { GET } from "./route";

const draft = {
  paymentType: "PETTY_CASH",
  organizationId: "org-1",
  requesterId: "staff-1",
  snapshot: {
    notes: "Stationery",
    supportingDocument: { fileName: "quote.pdf", dataUrl: "data:application/pdf;base64,JVBERi0=" },
  },
};
const draftUrl = "http://localhost/manual-drafts?organizationId=org-1&requesterId=staff-1";

beforeEach(() => {
  vi.resetAllMocks();
  getDraft.mockResolvedValue(draft);
  listDrafts.mockResolvedValue([draft]);
});

it("omits the attachment from draft lists", async () => {
  const response = await GET(new Request(draftUrl));
  expect((await response.json()).data[0].snapshot).toEqual({ notes: "Stationery" });
});

it("restores a Petty Cash attachment only for the signed-in owner", async () => {
  const request = () => new Request(draftUrl + "&paymentType=PETTY_CASH&id=draft-1");
  auth.mockResolvedValueOnce({ user: { organizationId: "org-1", userId: "another-user" } });
  expect((await (await GET(request())).json()).data.snapshot).toEqual({ notes: "Stationery" });
  auth.mockResolvedValueOnce({ user: { organizationId: "org-1", userId: "staff-1" } });
  expect((await (await GET(request())).json()).data.snapshot).toEqual(draft.snapshot);
});
