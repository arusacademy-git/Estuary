import { MembershipStatus, OrgRole } from '@prisma/client';

import { auth } from '@/auth';
import { dataResponse } from '@/lib/api/response';
import { prisma } from '@/lib/db/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await auth();
  const organizationId = session?.user?.organizationId;
  if (!organizationId) {
    return Response.json({ message: 'Sign in to view Directors.' }, { status: 401 });
  }

  const directors = await prisma.user.findMany({
    where: {
      memberships: {
        some: {
          organization_id: organizationId,
          is_active: true,
          membership_status: MembershipStatus.ACTIVE,
          roles: { some: { role: { in: [OrgRole.DIRECTOR, OrgRole.OWNER] } } },
        },
      },
      NOT: { email: { endsWith: '@estuary.invalid' } },
    },
    orderBy: [{ name: 'asc' }, { email: 'asc' }],
    select: { id: true, name: true, email: true },
  });

  return dataResponse(directors, {
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
