import { auth } from '@/auth';
import { findActiveRequesterProfile } from '@/data/employees/requester-profile';
import { dataResponse } from '@/lib/api/response';
import { prisma } from '@/lib/db/prisma';

export async function GET() {
  const user = (await auth())?.user;
  if (!user) {
    return Response.json({ message: 'Sign in to view your contact details.' }, { status: 401 });
  }

  const membership = await findActiveRequesterProfile(prisma, user.organizationId, user.userId);
  return dataResponse(
    {
      userId: user.userId,
      phoneNumber: membership?.phone_number ?? null,
      position: membership?.position?.trim() || null,
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
