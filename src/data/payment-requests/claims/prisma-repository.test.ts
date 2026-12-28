import { beforeEach, describe, expect, it, vi } from "vitest";

const { transaction, projects, findDirector, createSubmission, createNotifications } = vi.hoisted(() => ({
  transaction: vi.fn(),
  projects: vi.fn(),
  findDirector: vi.fn(),
  createSubmission: vi.fn(),
  createNotifications: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({ prisma: { $transaction: transaction } }));
vi.mock("@/auth", () => ({ auth: vi.fn() }));

import type { CreateClaimInput } from "@/domain/payment-requests/claims/types";
import { isClaimManager } from "@/domain/payment-requests/claims/policy";
import { createClaimInDatabase, deleteClaimDraftFromDatabase } from "./prisma-repository";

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

describe("Claim draft deletion", () => {
  it("deletes only a never-submitted draft owned by the claimant and scopes receipt cleanup", async () => {
    const findDraft = vi.fn().mockResolvedValue({ evidence: [{ document_id: "receipt-one" }] });
    const deleteDraft = vi.fn().mockResolvedValue({ count: 1 });
    const findDocuments = vi.fn().mockResolvedValue([]);
    const deleteDocuments = vi.fn().mockResolvedValue({ count: 0 });
    transaction.mockImplementationOnce((run) => run({
      submission: { findFirst: findDraft, deleteMany: deleteDraft },
      document: { findMany: findDocuments, deleteMany: deleteDocuments },
    }));

    await expect(deleteClaimDraftFromDatabase("claim-one", "arus-org", "staff-1")).resolves.toBe(true);
    expect(deleteDraft).toHaveBeenCalledWith({ where: {
      id: "claim-one",
      organization_id: "arus-org",
      submitted_by_id: "staff-1",
      payment_type: { in: expect.arrayContaining(["EXPENSE_CLAIM", "MILEAGE_CLAIM"]) },
      current_state_code: "DRAFT",
      submitted_at: null,
      transitions: { none: { to_state_code: { not: "DRAFT" } } },
    } });
    expect(findDocuments).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        id: { in: ["receipt-one"] },
        evidence: { none: {} },
        organization_id: "arus-org",
        uploaded_by_id: "staff-1",
      }),
    }));
  });

  it("preserves receipts if the draft was submitted before it could be deleted", async () => {
    const findDocuments = vi.fn();
    transaction.mockImplementationOnce((run) => run({
      submission: {
        findFirst: vi.fn().mockResolvedValue({ evidence: [{ document_id: "receipt-one" }] }),
        deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      document: { findMany: findDocuments },
    }));

    await expect(deleteClaimDraftFromDatabase("claim-one", "arus-org", "staff-1")).resolves.toBe(false);
    expect(findDocuments).not.toHaveBeenCalled();
  });
});

describe("Claim submission routing", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    transaction.mockImplementation((run) => run({
      userOrgMembership: {
        findFirst: vi.fn().mockResolvedValue({ id: "membership-one", user_id: "finance-one" }),
        findUnique: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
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

  it("notifies the requester when they are the assigned Project Manager", async () => {
    projects.mockResolvedValue([{
      code: line.division,
      manager_assignments: [{ membership: {
        user_id: input.requesterId,
        organization_id: input.organizationId,
        is_active: true,
        membership_status: "ACTIVE",
      } }],
    }]);

    await createClaimInDatabase({ ...input, requesterRole: "manager" }, []);

    expect(createNotifications).toHaveBeenCalledWith({
      data: expect.arrayContaining([expect.objectContaining({
        recipient_id: input.requesterId,
        actor_id: input.requesterId,
        type: "CLAIM_SUBMITTED",
        message: expect.stringContaining("For information only."),
      })]),
    });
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
        ...[
          ["A", "1 (PROJECT-A), 4 (PROJECT-A)"],
          ["B", "2 (PROJECT-B)"],
          ["C", "3 (PROJECT-C)"],
        ].map(([code, items]) => expect.objectContaining({
          recipient_id: "manager-" + code,
          entity_id: "claim-one",
          message: expect.stringContaining("Project items: " + items + ". No approval is required."),
        })),
        expect.objectContaining({
          recipient_id: input.directorApproverId,
          entity_id: "claim-one",
        }),
      ],
    });
  });

  it.each([
    ["PD", "907-004 STAFF WELFARE - PD"],
    ["INTERNET_COMMUTE", "907-006 COMMUTE CLAIM"],
    ["MEDICAL", "907-003 STAFF WELFARE - MEDICAL"],
    ["TECH", "907-002 STAFF WELFARE - TECH"],
  ] as const)("locks %s to Felicia, assigns the account code and retains both links", async (claimType, accountType) => {
    findDirector.mockResolvedValue({ id: "felicia-user" });
    const record = await createClaimInDatabase({
      ...input,
      claimType,
      lines: [{
        ...line,
        internetCommuteKind: "COMMUTE",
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
      lines: [{ accountType, receiptLink: line.receiptLink, additionalReceipt: {
        receiptLink: "https://drive.google.com/file/d/second/view",
      } }],
    });
    expect(createNotifications).toHaveBeenCalledExactlyOnceWith({
      data: [expect.objectContaining({ recipient_id: "felicia-user" })],
    });
  });
});
