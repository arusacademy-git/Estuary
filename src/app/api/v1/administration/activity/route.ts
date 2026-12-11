import { auth } from '@/auth';
import { dataResponse } from '@/lib/api/response';
import { prisma } from '@/lib/db/prisma';

export const dynamic = 'force-dynamic';

const pageSize = 25;

export async function GET(request: Request) {
  const actor = (await auth())?.user;
  if (!actor?.isAdministrator) {
    return Response.json({ message: 'Administrator access required.' }, { status: 403 });
  }
  const rawPage = Number(new URL(request.url).searchParams.get('page') ?? '1');
  if (!Number.isInteger(rawPage) || rawPage < 1 || rawPage > 200) {
    return Response.json({ message: 'Invalid activity page.' }, { status: 400 });
  }
  const events = await prisma.auditEvent.findMany({
    where: {
      organization_id: actor.organizationId,
      event_type: { startsWith: 'administration.' },
    },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    skip: (rawPage - 1) * pageSize,
    take: pageSize + 1,
    include: { actor: { select: { name: true, email: true } } },
  });
  return dataResponse({
    page: rawPage,
    hasMore: events.length > pageSize,
    items: events.slice(0, pageSize).map((event) => ({
      id: event.id,
      createdAt: event.created_at.toISOString(),
      action: event.event_type.slice('administration.'.length),
      admin: event.actor?.name ?? 'Unknown account',
      adminEmail: event.actor?.email ?? '',
      payload: event.payload_json,
    })),
  });
}
