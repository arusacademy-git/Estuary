import { auth } from '@/auth';

import {
  PaymentVoucherRequesterMembershipError,
  submitDraftPaymentVoucherInDatabase,
} from '@/data/payment-vouchers/prisma-payment-voucher-repository';
import { dataResponse } from '@/lib/api/response';
import { scheduleSlackRequestNotice } from '@/lib/slack/request-thread';

export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function POST(_request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user) {
    return Response.json(
      { message: 'Sign in to submit a Payment Voucher.' },
      { status: 401 },
    );
  }

  try {
    const { id } = await context.params;
    const voucher = await submitDraftPaymentVoucherInDatabase(
      decodeURIComponent(id),
      session.user.userId,
      session.user.organizationId,
    );

    scheduleSlackRequestNotice(voucher.id, 'submitted');

    return dataResponse(voucher);
  } catch (error) {
    console.error('Unable to submit Payment Voucher draft in PostgreSQL.', error);

    const message =
      error instanceof Error
        ? error.message
        : 'The Payment Voucher draft could not be submitted.';

    const status = message.includes('could not be found')
      ? 404
      : error instanceof PaymentVoucherRequesterMembershipError ||
          message.includes('belongs to another requester') ||
          message.includes('not an active Director')
        ? 403
        : 409;

    return Response.json(
      {
        error: 'PAYMENT_VOUCHER_SUBMISSION_FAILED',
        message,
      },
      { status },
    );
  }
}
