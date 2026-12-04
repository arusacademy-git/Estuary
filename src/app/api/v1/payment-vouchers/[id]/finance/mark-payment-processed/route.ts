import { z } from "zod";

import { markPaymentVoucherPaymentProcessedInDatabase } from "@/data/payment-vouchers/prisma-payment-voucher-repository";
import { dataResponse } from "@/lib/api/response";

type Context = { params: Promise<{ id: string }> };
const schema = z.object({ financeId: z.string().trim().min(1) });

export async function POST(request: Request, context: Context) {
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
        return Response.json(
            { message: "Finance user information is required." },
            { status: 400 },
        );
    }
    try {
        const { id } = await context.params;
        return dataResponse(
            await markPaymentVoucherPaymentProcessedInDatabase(
                decodeURIComponent(id),
                parsed.data.financeId,
            ),
        );
    } catch (error) {
        return Response.json(
            {
                message:
                    error instanceof Error
                        ? error.message
                        : "The payment could not be marked as processed.",
            },
            { status: 409 },
        );
    }
}
