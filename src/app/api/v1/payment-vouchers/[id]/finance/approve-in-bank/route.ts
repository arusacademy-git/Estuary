import { z } from "zod";

import { approvePaymentVoucherInBankInDatabase } from "@/data/payment-vouchers/prisma-payment-voucher-repository";
import { dataResponse } from "@/lib/api/response";
import { scheduleSlackRequestNotice } from "@/lib/slack/request-thread";

type Context = { params: Promise<{ id: string }> };
const schema = z.object({ directorId: z.string().trim().min(1) });

export async function POST(request: Request, context: Context) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { message: "Director information is required." },
      { status: 400 },
    );
  }
  try {
    const { id } = await context.params;
    const voucher = await approvePaymentVoucherInBankInDatabase(
        decodeURIComponent(id),
        parsed.data.directorId,
      );
    scheduleSlackRequestNotice(voucher.id, "status");
    return dataResponse(voucher);
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "Bank approval could not be recorded.",
      },
      { status: 409 },
    );
  }
}
