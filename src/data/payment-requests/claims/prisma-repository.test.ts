import { beforeEach, describe, expect, it, vi } from "vitest";

const { transaction, projects, findDirector, createSubmission, createNotifications } = vi.hoisted(() => ({
  transaction: vi.fn(),
  projects: vi.fn(),
  findDirector: vi.fn(),
  createSubmission: vi.fn(),
  createNotifications: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({ prisma: { $transaction: transaction } }));

import type { CreateClaimInput } from "@/domain/payment-requests/claims/types";
import { isClaimManager } from "@/domain/payment-requests/claims/policy";
import { createClaimInDatabase } from "./prisma-repository";

const line = {
  id: "one",
  expenseDate: "2026-12-17",
  supplier: "Supplier",
  details: "Service",
  receiptFileName: "",
  receiptFileSize: 0,
  receiptMimeType: "",
  receiptLink: "https://drive.google.com/file/d/first/view",
  accountType: "Operating expense",
  division: "PROJECT-A",
  amount: 10,
  from: "",
  to: "",
  kilometers: 0,
};

const input: CreateClaimInput = {
  organizationId: "arus-org",
  requesterId: "staff-1",
  requesterName: "Employee",
  requesterContact: "0123456789",
  requesterRole: "staff",
  requesterPosition: "Staff",
  claimDate: "2026-12-18",
  claimType: "EXPENSE",
  directorApproverId: "manually-supplied-director",
  managerApproverId: "stale-manager",
  techExtended: false,
  lines: [line],
};

describe("Claim submission routing", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    transaction.mockImplementation((run) => run({
      userOrgMembership: {
        findFirst: vi.fn().mockResolvedValue({ id: "membership-one", user_id: "finance-one" }),
        findUnique: vi.fn().mockResolvedValue(null),
      },
      user: { findFirst: findDirector },
      project: { findMany: projects },
      organization: { findUniqueOrThrow: vi.fn().mockResolvedValue({ claim_policy: null }) },
      submission: { findMany: vi.fn().mockResolvedValue([]), create: createSubmission },
      documentSequence: { upsert: vi.fn().mockResolvedValue({ prefix: "CL", last_sequence: 1 }) },
      auditEvent: { create: vi.fn() },
      inAppNotification: { createMany: createNotifications },
    }));
    createSubmission.mockImplementation(async ({ data }) => ({
      id: "claim-one",
      submission_number: data.submission_number,
      current_state_code: data.current_state_code,
      total_amount: data.total_amount,
      transitions: [data.transitions.create],
      created_at: new Date("2026-12-18T01:00:00Z"),
      updated_at: new Date("2026-12-18T01:00:00Z"),
    }));
  });

  it.each(["EXPENSE", "MILEAGE"] as const)("notifies each distinct project Manager on %s", async (claimType) => {
    projects.mockResolvedValue(["A", "B", "C"].map((code) => ({
      code: "PROJECT-" + code,
      manager_assignments: [{ membership: {
        user_id: "manager-" + code,
        organization_id: "arus-org",
        is_active: true,
        membership_status: "ACTIVE",
      } }],
    })));
    const lines = ["A", "B", "C", "A"].map((code, index) => ({
      ...line, id: String(index), division: "PROJECT-" + code, from: "Office", to: "Site", kilometers: 10,
    }));

    const record = await createClaimInDatabase({ ...input, claimType, lines }, []);

    expect(record.managerApproverIds).toEqual(["manager-A", "manager-B", "manager-C"]);
    expect(isClaimManager(record, "manager-C")).toBe(true);
    expect(isClaimManager(record, "stale-manager")).toBe(false);
    expect(createNotifications).toHaveBeenCalledExactlyOnceWith({
      data: [
        ["A", "1 (PROJECT-A), 4 (PROJECT-A)"],
        ["B", "2 (PROJECT-B)"],
        ["C", "3 (PROJECT-C)"],
      ].map(([code, items]) => expect.objectContaining({
        recipient_id: "manager-" + code,
        entity_id: "claim-one",
        message: expect.stringContaining("Your project items: " + items + "."),
      })),
    });
  });

  it.each(["PD", "INTERNET_COMMUTE", "MEDICAL", "TECH"] as const)("locks %s to Felicia and retains both links", async (claimType) => {
    findDirector.mockResolvedValue({ id: "felicia-user" });
    const record = await createClaimInDatabase({
      ...input,
      claimType,
      lines: [{
        ...line,
        additionalReceipt: {
          receiptFileName: "",
          receiptMimeType: "",
          receiptFileSize: 0,
          receiptLink: "https://drive.google.com/file/d/second/view",
        },
      }],
    }, []);

    expect(findDirector).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ email: { equals: "felicia@arusacademy.org.my", mode: "insensitive" } }),
    }));
    expect(record).toMatchObject({
      directorApproverId: "felicia-user",
      lines: [{ receiptLink: line.receiptLink, additionalReceipt: {
        receiptLink: "https://drive.google.com/file/d/second/view",
      } }],
    });
    expect(createNotifications).not.toHaveBeenCalled();
  });
});
