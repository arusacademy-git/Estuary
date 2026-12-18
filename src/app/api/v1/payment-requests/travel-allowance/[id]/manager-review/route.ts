import { auth } from '@/auth';

import { reviewTravelAllowanceByManagerInDatabase } from '@/data/payment-requests/travel-allowance/prisma-repository';
import { dataResponse } from '@/lib/api/response';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user) {
    return Response.json({ message: 'Sign in to review a Travel Allowance.' }, { status: 401 });
  }
  if (session.user.primaryRole !== 'manager') {
    return Response.json({ message: 'Manager access required.' }, { status: 403 });
  }
  try {
    const { id } = await context.params;
    return dataResponse(
      await reviewTravelAllowanceByManagerInDatabase(decodeURIComponent(id), session.user.userId, session.user.organizationId),
    );
  } catch (error) {
    return Response.json(
      { error: 'MANAGER_REVIEW_FAILED', message: error instanceof Error ? error.message : 'Manager review failed.' },
      { status: 409 },
    );
  }
}
