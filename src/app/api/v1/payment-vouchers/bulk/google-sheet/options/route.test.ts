import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  membership: vi.fn(),
  projects: vi.fn(),
  accounts: vi.fn(),
  directors: vi.fn(),
}));
vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    userOrgMembership: { findFirst: mocks.membership },
    project: { findMany: mocks.projects },
    glAccount: { findMany: mocks.accounts },
    user: { findMany: mocks.directors },
  },
}));

import { GET, POST } from "./route";

const url = "https://estuary.example/api/v1/payment-vouchers/bulk/google-sheet/options";
const actor = { userId: "pilot-user", organizationId: "pilot-org" };

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("AUTH_SECRET", "disposable-pv-sheet-test-secret");
});
afterEach(() => vi.unstubAllEnvs());

describe("Bulk PV Sheet refresh", () => {
  it("requires sign-in to issue a refresh code", async () => {
    expect((await POST()).status).toBe(401);
  });

  it("cannot issue a private transfer code to an ineligible member", async () => {
    mocks.auth.mockResolvedValue({ user: actor });
    mocks.membership.mockResolvedValue(null);
    const response = await POST(new Request(url, {
      method: "POST",
      body: JSON.stringify({ purpose: "transfer" }),
    }));
    expect(response.status).toBe(403);
    expect(await response.json()).not.toHaveProperty("code");
  });

  it("uses the refresh code's organization and exposes only active choices", async () => {
    mocks.auth.mockResolvedValue({ user: actor });
    const { code } = await (await POST()).json();
    mocks.auth.mockReset();
    mocks.membership.mockResolvedValue({ id: "active" });
    mocks.accounts.mockResolvedValue([{ code: "900-001" }]);
    mocks.directors.mockResolvedValue([{ name: "Dummy Director", email: "director@example.invalid" }]);
    mocks.projects.mockResolvedValue([{
      id: "project",
      code: "PILOT-A",
      subprojects: [
        { id: "a", suffix: "TRAVEL", name: "Travel", is_active: true },
        { id: "b", suffix: "OLD", name: "Old", is_active: false },
      ],
      manager_assignments: [],
    }]);
    const response = await GET(new Request(url, { headers: { Authorization: `Bearer ${code}` } }));
    expect(response.status).toBe(200);
    expect(mocks.membership).toHaveBeenCalledWith(expect.objectContaining({
      where: { organization_id: "pilot-org", user_id: "pilot-user", is_active: true, membership_status: "ACTIVE" },
    }));
    expect(await response.json()).toMatchObject({
      projects: [{ code: "PILOT-A", subprojects: ["TRAVEL"] }],
      accounts: ["900-001"],
    });
  });

  it("rejects a refresh code after the member loses access", async () => {
    mocks.auth.mockResolvedValue({ user: actor });
    const { code } = await (await POST()).json();
    mocks.membership.mockResolvedValue(null);
    const response = await GET(new Request(url, { headers: { Authorization: `Bearer ${code}` } }));
    expect(response.status).toBe(403);
    expect(mocks.projects).not.toHaveBeenCalled();
  });
});
