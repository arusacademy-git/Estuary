import { z } from 'zod';
import { auth } from '@/auth';
import {
  getClaimFromDatabase as claimForAccess,
  returnClaimByFinanceInDatabase,
} from '@/data/payment-requests/claims/prisma-repository';
import { dataResponse } from '@/lib/api/response';
import { scheduleSlackRequestNotice } from '@/lib/slack/request-thread';

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const user = (await auth())?.user;
  if (!user) {
    return Response.json(
      { message: 'Sign in to act on a Claim.' },
      { status: 401 },
    );
  }
  if (!user.roles.includes('FINANCE_ADMIN')) {
    return Response.json(
      { message: 'Finance access required.' },
      { status: 403 },
    );
  }

  const routeId = (await context.params).id;
  const accessible = await claimForAccess(decodeURIComponent(routeId));
  if (!accessible || accessible.organizationId !== user.organizationId) {
    return Response.json({ message: 'Claim not found.' }, { status: 404 });
  }
  if (accessible.requesterId === user.userId) {
    return Response.json(
      { message: 'Another Finance user must act on this Claim.' },
      { status: 403 },
    );
  }

  const parsed = z
    .object({
      financeId: z.string().min(1),
      reason: z.string().trim().min(5),
    })
    .safeParse(await request.json().catch(() => null));

  if (!parsed.success) {
    return Response.json(
      {
        message:
          'Finance user and a rejection reason of at least five characters are required.',
      },
      { status: 400 },
    );
  }

  try {
    const { id } = await context.params;
    const record = await returnClaimByFinanceInDatabase(
      decodeURIComponent(id),
      user.userId,
      parsed.data.reason,
    );
    scheduleSlackRequestNotice(record.id, 'status');
    return dataResponse(record);
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error
            ? error.message
            : 'The Claim could not be rejected.',
      },
      { status: 500 },
    );
  }
}