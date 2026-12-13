import { Prisma } from '@prisma/client';
import { z } from 'zod';

import { auth } from '@/auth';
import { claimPolicyOverrideSchema, parseClaimPolicyOverride } from '@/features/administration/claim-policy-settings';
import { adminAuditRow, changedFields, writeAdminAudit } from '@/lib/administration/audit';
import { dataResponse } from '@/lib/api/response';
import { prisma } from '@/lib/db/prisma';

export const dynamic = 'force-dynamic';

const updateSchema = z.object({
  userId: z.string().trim().min(1),
  override: claimPolicyOverrideSchema,
});

export async function GET() {
  const actor = (await auth())?.user;
  if (!actor) return Response.json({ message: 'Sign in required.' }, { status: 401 });
  const rows = await prisma.userOrgMembership.findMany({
    where: {
      organization_id: actor.organizationId,
      ...(!actor.isAdministrator ? { user_id: actor.userId } : {}),
    },
    select: { user_id: true, claim_policy_override: true },
  });
  return dataResponse(Object.fromEntries(rows.flatMap((row) => {
    const override = parseClaimPolicyOverride(row.claim_policy_override);
    return Object.keys(override).length ? [[row.user_id, override]] : [];
  })));
}

export async function PUT(request: Request) {
  const actor = (await auth())?.user;
  if (!actor?.isAdministrator) return Response.json({ message: 'Administrator access required.' }, { status: 403 });
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ message: 'Enter valid employee Claim entitlement values.' }, { status: 400 });
  const { userId, override } = parsed.data;
  try {
    const saved = await prisma.$transaction(async (tx) => {
      const membership = await tx.userOrgMembership.findUnique({
        where: { user_id_organization_id: { user_id: userId, organization_id: actor.organizationId } },
        select: { id: true },
      });
      if (!membership) return null;
      await tx.$queryRaw`SELECT id FROM user_org_memberships WHERE id = ${membership.id} FOR UPDATE`;
      const current = await tx.userOrgMembership.findUniqueOrThrow({
        where: { id: membership.id },
        select: { claim_policy_override: true, user: { select: { name: true, email: true } } },
      });
      const before = parseClaimPolicyOverride(current.claim_policy_override);
      const fields = Object.keys(claimPolicyOverrideSchema.shape) as Array<keyof typeof before>;
      const beforeValues = Object.fromEntries(fields.map((field) => [field, before[field] ?? null]));
      const afterValues = Object.fromEntries(fields.map((field) => [field, override[field] ?? null]));
      const changes = changedFields(beforeValues, afterValues);
      if (!changes.length) return before;
      await tx.userOrgMembership.update({
        where: { id: membership.id },
        data: { claim_policy_override: Object.keys(override).length ? override : Prisma.DbNull },
      });
      await writeAdminAudit(tx, [adminAuditRow({
        actor,
        action: 'claim_override.updated',
        subjectId: userId,
        subject: `${current.user.name} (${current.user.email})`,
        changes,
      })]);
      return override;
    });
    if (!saved) return Response.json({ message: 'Employee membership was not found.' }, { status: 404 });
    return dataResponse(saved);
  } catch {
    return Response.json({ message: 'Employee Claim entitlements could not be saved.' }, { status: 503 });
  }
}
