import { auth } from '@/auth';
import { claimPolicySchema, parseClaimPolicy } from '@/features/administration/claim-policy-settings';
import { changedFields, adminAuditRow, writeAdminAudit } from '@/lib/administration/audit';
import { dataResponse } from '@/lib/api/response';
import { prisma } from '@/lib/db/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  const actor = (await auth())?.user;
  if (!actor) return Response.json({ message: 'Sign in required.' }, { status: 401 });
  const organization = await prisma.organization.findUnique({
    where: { id: actor.organizationId },
    select: { claim_policy: true },
  });
  if (!organization) return Response.json({ message: 'Organization not found.' }, { status: 404 });
  return dataResponse(parseClaimPolicy(organization.claim_policy));
}

export async function PUT(request: Request) {
  const actor = (await auth())?.user;
  if (!actor?.isAdministrator) {
    return Response.json({ message: 'Administrator access required.' }, { status: 403 });
  }
  const parsed = claimPolicySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ message: 'Enter valid claim entitlement values.' }, { status: 400 });
  }
  try {
    const policy = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM organizations WHERE id = ${actor.organizationId} FOR UPDATE`;
      const organization = await tx.organization.findUniqueOrThrow({
        where: { id: actor.organizationId },
        select: { claim_policy: true },
      });
      const before = parseClaimPolicy(organization.claim_policy);
      const changes = changedFields(before, parsed.data);
      if (!changes.length) return before;
      await tx.organization.update({
        where: { id: actor.organizationId },
        data: { claim_policy: parsed.data },
      });
      await writeAdminAudit(tx, [adminAuditRow({
        actor,
        action: 'claim_policy.updated',
        subjectId: actor.organizationId,
        subject: 'Claim entitlements',
        changes,
      })]);
      return parsed.data;
    });
    return dataResponse(policy);
  } catch {
    return Response.json({ message: 'Claim entitlements could not be saved.' }, { status: 503 });
  }
}
