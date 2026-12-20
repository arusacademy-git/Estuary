import { auth } from '@/auth';

import {
  markPaymentVoucherManagerViewedInDatabase,
} from '@/data/payment-vouchers/prisma-payment-voucher-repository';
import { dataResponse } from '@/lib/api/response';

export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function POST(_request: Request, context: RouteContext) {
  const user = (await auth())?.user;
  if (!user) return Response.json({ message: 'Sign in to acknowledge this Payment Voucher.' }, { status: 401 });

  try {
    const { id } = await context.params;
    const voucher = await markPaymentVoucherManagerViewedInDatabase(
      decodeURIComponent(id),
      user.userId,
      user.organizationId,
    );

    return dataResponse(voucher);
  } catch (error) {
    console.error('Unable to save Project Manager preview in PostgreSQL.', error);

    const message =
      error instanceof Error
        ? error.message
        : 'The Project Manager preview could not be saved.';

    const status = message.includes('could not be found')
      ? 404
      : message.includes('another Project Manager') ||
          message.includes('not an active member')
        ? 403
        : 409;

    return Response.json(
      {
        error: 'MANAGER_PREVIEW_FAILED',
        message,
      },
      { status },
    );
  }
}
