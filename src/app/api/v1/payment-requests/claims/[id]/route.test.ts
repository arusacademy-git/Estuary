import { beforeEach, expect, it, vi } from "vitest";

const { auth, deleteDraft } = vi.hoisted(() => ({ auth: vi.fn(), deleteDraft: vi.fn() }));
vi.mock("@/auth", () => ({ auth }));
vi.mock("@/data/payment-requests/claims/prisma-repository", () => ({
  deleteClaimDraftFromDatabase: deleteDraft,
}));
vi.mock("@/features/payment-request/pdf/claims/build-claim-pdf", () => ({}));

import { DELETE } from "./route";

function removeDraft() {
  return DELETE(
    new Request("http://localhost/api/v1/payment-requests/claims/claim-one?requesterId=other-user", { method: "DELETE" }),
    { params: Promise.resolve({ id: "claim-one" }) },
  );
}

beforeEach(() => vi.resetAllMocks());

it("requires a signed-in user", async () => {
  expect((await removeDraft()).status).toBe(401);
  expect(deleteDraft).not.toHaveBeenCalled();
});

it("uses the signed-in owner's scope to delete the Claim draft", async () => {
  auth.mockResolvedValue({ user: { userId: "staff-1", organizationId: "arus-org" } });
  deleteDraft.mockResolvedValue(true);

  expect(await (await removeDraft()).json()).toMatchObject({ data: { deleted: true } });
  expect(deleteDraft).toHaveBeenCalledExactlyOnceWith("claim-one", "arus-org", "staff-1");
});

it("reports a missing or ineligible draft instead of returning success", async () => {
  auth.mockResolvedValue({ user: { userId: "staff-1", organizationId: "arus-org" } });
  deleteDraft.mockResolvedValue(false);

  expect((await removeDraft()).status).toBe(404);
});
