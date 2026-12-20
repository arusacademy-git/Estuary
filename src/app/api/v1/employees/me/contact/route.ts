import { auth } from '@/auth';
import { dataResponse } from '@/lib/api/response';
import { prisma } from '@/lib/db/prisma';

export async function GET() {
  const user = (await auth())?.user;
  if (!user) {
    return Response.json({ message: 'Sign in to view your contact details.' }, { status: 401 });
  }

  const membership = await prisma.userOrgMembership.findFirst({
    where: {
      user_id: user.userId,
      organization_id: user.organizationId,
      is_active: true,
      membership_status: 'ACTIVE',
    },
    select: { phone_number: true },
  });
  return dataResponse(
    { userId: user.userId, phoneNumber: membership?.phone_number ?? null },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
