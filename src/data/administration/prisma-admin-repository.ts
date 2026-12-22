import { Prisma } from "@prisma/client";
import {
  parsePaymentWorkflowSettings,
  type PaymentWorkflowSettings,
} from "@/features/administration/admin-settings";
import type { EstuarySessionUser } from "@/lib/auth/types";
import { prisma } from "@/lib/db/prisma";
import { adminAuditRow, writeAdminAudit } from "@/lib/administration/audit";

type SettingsClient = Pick<Prisma.TransactionClient, "$queryRaw">;
export async function readPaymentWorkflowSettings(
  client: SettingsClient,
  organizationId: string,
  lock?: "share" | "update",
): Promise<PaymentWorkflowSettings> {
  const rows = await client.$queryRaw<
    Array<{ payment_workflow_settings: Prisma.JsonValue | null }>
  >(
    Prisma.sql`SELECT payment_workflow_settings FROM organizations WHERE id=${organizationId} ${lock === "share" ? Prisma.sql`FOR SHARE` : lock === "update" ? Prisma.sql`FOR UPDATE` : Prisma.empty}`,
  );
  if (!rows[0]) throw new Error("Organization not found.");
  return parsePaymentWorkflowSettings(rows[0].payment_workflow_settings);
}
export async function requireWorkflowAdministrator(
  client: Pick<Prisma.TransactionClient, "userOrgMembership">,
  actor: EstuarySessionUser,
) {
  if (!actor.isAdministrator) throw new Error("Administrator access required.");
  const membership = await client.userOrgMembership.findFirst({
    where: {
      organization_id: actor.organizationId,
      user_id: actor.userId,
      is_active: true,
      membership_status: "ACTIVE",
    },
    select: { id: true },
  });
  if (!membership) throw new Error("Administrator access required.");
}
export async function getPaymentWorkflowSettingsForAdmin(
  actor: EstuarySessionUser,
) {
  await requireWorkflowAdministrator(prisma, actor);
  return readPaymentWorkflowSettings(prisma, actor.organizationId);
}
export async function saveInvoiceManagerApprovalSetting(
  actor: EstuarySessionUser,
  enabled: boolean,
  expected: boolean,
) {
  return prisma.$transaction(async (tx) => {
    await requireWorkflowAdministrator(tx, actor);
    const before = await readPaymentWorkflowSettings(
      tx,
      actor.organizationId,
      "update",
    );
    if (before.managerApproval.INVOICE_PAYMENT !== expected)
      throw new Error(
        "Payment approval settings changed. Reload them before trying again.",
      );
    if (enabled === before.managerApproval.INVOICE_PAYMENT) return before;
    const next = {
      ...before,
      managerApproval: { ...before.managerApproval, INVOICE_PAYMENT: enabled },
    };
    await tx.$executeRaw`UPDATE organizations SET payment_workflow_settings=${JSON.stringify(next)}::jsonb, updated_at=NOW() WHERE id=${actor.organizationId}`;
    await writeAdminAudit(tx, [
      adminAuditRow({
        actor,
        action: "payment_workflow.updated",
        subjectId: actor.organizationId,
        subject: "Invoice Payment Manager approval",
        changes: [
          {
            field: "managerApproval.INVOICE_PAYMENT",
            before: before.managerApproval.INVOICE_PAYMENT,
            after: enabled,
          },
        ],
      }),
    ]);
    return next;
  });
}
