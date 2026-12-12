import { Prisma } from '@prisma/client';
import { z } from 'zod';

import { auth } from '@/auth';
import { prisma } from '@/lib/db/prisma';
import { adminAuditRow, changedFields, writeAdminAudit } from '@/lib/administration/audit';
import { lookupSlackUserByEmail, validSlackUserId } from '@/lib/slack/lookup-user';

export const dynamic = 'force-dynamic';

const schema = z.object({
  userId: z.string().trim().min(1),
  mode: z.enum(['lookup', 'manual', 'clear']),
  slackUserId: z.string().trim().optional(),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.isAdministrator) {
    return Response.json({ message: 'Administrator access required.' }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ message: 'Invalid Slack link request.' }, { status: 400 });
  }
  const { userId, mode } = parsed.data;
  if (mode === 'manual' && !validSlackUserId(parsed.data.slackUserId ?? '')) {
    return Response.json({ message: 'Enter a valid Slack member ID (starting U or W).' }, { status: 400 });
  }

  const organizationId = session.user.organizationId;
  try {
    const membership = await prisma.userOrgMembership.findUnique({
      where: { user_id_organization_id: { user_id: userId, organization_id: organizationId } },
      select: { id: true, slack_user_id: true, user: { select: { name: true, email: true } } },
    });
    if (!membership) {
      return Response.json({ message: 'Employee membership was not found.' }, { status: 404 });
    }
    const slackUserId = mode === 'lookup'
      ? await lookupSlackUserByEmail(membership.user.email)
      : mode === 'manual' ? parsed.data.slackUserId! : null;
    if (mode === 'lookup' && !slackUserId) {
      return Response.json({ message: 'No active Slack account matches this Google email. Use a manual ID if their Slack email differs.' }, { status: 404 });
    }
    await prisma.$transaction(async (tx) => {
      await tx.userOrgMembership.update({
        where: { id: membership.id },
        data: { slack_user_id: slackUserId },
      });
      const changes = changedFields(
        { slackUserId: membership.slack_user_id },
        { slackUserId },
      );
      if (changes.length) await writeAdminAudit(tx, [adminAuditRow({
        actor: session.user!,
        action: 'employee.slack_link_updated',
        subjectId: userId,
        subject: `${membership.user.name} (${membership.user.email})`,
        changes,
      })]);
    });
    return Response.json({ slackUserId });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return Response.json({ message: 'This Slack account is already linked to another employee.' }, { status: 409 });
    }
    return Response.json({ message: error instanceof Error ? error.message : 'Slack account could not be linked.' }, { status: 503 });
  }
}
