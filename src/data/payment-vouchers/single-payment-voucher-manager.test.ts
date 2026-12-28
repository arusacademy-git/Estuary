import type { Prisma } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";

import { resolveSinglePaymentVoucherManager } from "./prisma-payment-voucher-repository";

vi.mock("@/auth", () => ({ auth: vi.fn() }));

const input = {
  organizationId: "arus-org",
  submitterId: "requester",
  division: "PROJECT-A",
};
const actor = {
  organizationId: input.organizationId,
  userId: input.submitterId,
  primaryRole: "staff",
};

function transaction(assignedManagerId?: string) {
  const managerAssignments = assignedManagerId
    ? [{
        membership: {
          user_id: assignedManagerId,
          organization_id: input.organizationId,
          is_active: true,
          membership_status: "ACTIVE",
        },
      }]
    : [];
  return {
    project: {
      findMany: vi.fn().mockResolvedValue([
        { code: input.division, manager_assignments: managerAssignments },
      ]),
    },
  } as unknown as Prisma.TransactionClient;
}

describe("single Payment Voucher Project Manager", () => {
  it("uses the Manager assigned to the selected project", async () => {
    const tx = transaction("assigned-manager");
    await expect(resolveSinglePaymentVoucherManager(tx, input, actor))
      .resolves.toBe("assigned-manager");
    expect(tx.project.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organization_id: input.organizationId,
          code: { in: [input.division] },
        }),
      }),
    );
  });

  it("allows submission without a Manager when the project is unassigned", async () => {
    await expect(resolveSinglePaymentVoucherManager(transaction(), input, actor))
      .resolves.toBeUndefined();
  });

  it.each([undefined, "assigned-manager"])(
    "rejects an unrelated Manager when the assignment is %s",
    async (assignedManagerId) => {
      const tx = transaction(assignedManagerId);
      const request = { ...input, projectManagerId: "unrelated-manager" };
      await expect(resolveSinglePaymentVoucherManager(tx, request, actor))
        .rejects.toThrow("Project Manager assignment changed");
    },
  );

  it("keeps the assigned Manager as a notification recipient when they submit the voucher", async () => {
    const tx = transaction(input.submitterId);
    const request = { ...input, projectManagerId: input.submitterId };
    await expect(resolveSinglePaymentVoucherManager(tx, request, actor))
      .resolves.toBe(input.submitterId);
  });
});
