import { z } from 'zod';
import { auth } from '@/auth';
import {
  completeClaimByFinanceInDatabase,
  getClaimFromDatabase as claimForAccess,
} from '@/data/payment-requests/claims/prisma-repository';
import { dataResponse } from '@/lib/api/response';

type Context = { params: Promise<{ id: string }> };

const schema = z.object({ financeId: z.string().min(1) });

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

  const body = schema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json(
      { message: 'Finance identity is required.' },
      { status: 400 },
    );
  }

  try {
    const { id } = await context.params;
    return dataResponse(
      await completeClaimByFinanceInDatabase(
        decodeURIComponent(id),
        user.userId,
      ),
    );
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error ? error.message : 'Claim completion failed.',
      },
      { status: 409 },
    );
  }
}