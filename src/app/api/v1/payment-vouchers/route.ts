import { auth } from "@/auth";
import { createPaymentVoucherSchema } from "@/domain/payment-vouchers/submission-schema";

import {
  createPaymentVoucherInDatabase,
  listPaymentVouchersFromDatabase,
  PaymentVoucherRequesterMembershipError,
} from "@/data/payment-vouchers/prisma-payment-voucher-repository";
import { dataResponse } from "@/lib/api/response";
import { scheduleSlackRequestNotice } from "@/lib/slack/request-thread";
import { normalizePaymentVoucherIdentity } from "@/shared/payment-identity-validation";

export const dynamic = "force-dynamic";

function databaseError(error: unknown) {
  console.error("Payment Voucher database operation failed.", error);

  return Response.json(
    {
      error: "PAYMENT_VOUCHER_DATABASE_ERROR",
      message:
        error instanceof Error ? error.message : "The Payment Voucher database operation failed.",
    },
    { status: 500 },
  );
}

export async function GET() {
  try {
    return dataResponse(await listPaymentVouchersFromDatabase());
  } catch (error) {
    return databaseError(error);
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return Response.json({ message: "Sign in to submit a Payment Voucher." }, { status: 401 });
  }

  const parsed = createPaymentVoucherSchema.safeParse(await request.json().catch(() => null));

  if (!parsed.success) {
    return Response.json(
      {
        error: "INVALID_PAYMENT_VOUCHER",
        message: "Complete all required Payment Voucher fields.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  if (parsed.data.fromGoogleSheet)
    return Response.json(
      { message: "Use the bulk Google Sheet import for Sheet vouchers." },
      { status: 400 },
    );
  const { submitForApproval, fromGoogleSheet, ...input } = parsed.data;

  try {
    const voucher = await createPaymentVoucherInDatabase(
      {
        ...input,
        recipientIc: normalizePaymentVoucherIdentity(input.recipientIc ?? "", input.recipientIsMalaysian),
        organizationId: session.user.organizationId,
        submitterId: session.user.userId,
      },
      submitForApproval,
      fromGoogleSheet,
      undefined,
      session.user,
    );
    if (submitForApproval) scheduleSlackRequestNotice(voucher.id, "submitted");
    return dataResponse(voucher, { status: 201 });
  } catch (error) {
    if (error instanceof PaymentVoucherRequesterMembershipError) {
      return Response.json({ message: error.message }, { status: 403 });
    }
    return databaseError(error);
  }
}
