import { z } from 'zod';
import { auth } from '@/auth';
import {
  getClaimFromDatabase as claimForAccess,
  processClaimByFinanceInDatabase,
} from '@/data/payment-requests/claims/prisma-repository';
import { dataResponse } from '@/lib/api/response';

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
      paymentDate: z.string().min(1),
      paymentReference: z.string().trim().min(1),
      notes: z.string().trim().optional(),
    })
    .safeParse(await request.json().catch(() => null));

  if (!parsed.success) {
    return Response.json(
      { message: 'Finance user and payment date are required.' },
      { status: 400 },
    );
  }

  try {
    const { id } = await context.params;
    const input = {
      paymentDate: parsed.data.paymentDate,
      paymentReference: parsed.data.paymentReference,
      notes: parsed.data.notes,
    };
    return dataResponse(
      await processClaimByFinanceInDatabase(
        decodeURIComponent(id),
        user.userId,
        input,
      ),
    );
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error
            ? error.message
            : 'The Claim could not be processed.',
      },
      { status: 500 },
    );
  }
}