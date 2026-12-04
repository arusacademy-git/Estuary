import { z } from "zod";

import { returnPaymentVoucherFromBankToFinanceInDatabase } from "@/data/payment-vouchers/prisma-payment-voucher-repository";
import { dataResponse } from "@/lib/api/response";

type Context = { params: Promise<{ id: string }> };
const schema = z.object({
    directorId: z.string().trim().min(1),
    remarks: z.string().trim().min(1).max(500),
});

export async function POST(request: Request, context: Context) {
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
        return Response.json(
            { message: "Director and return reason are required." },
            { status: 400 },
        );
    }
    try {
        const { id } = await context.params;
        return dataResponse(
            await returnPaymentVoucherFromBankToFinanceInDatabase(
                decodeURIComponent(id),
                parsed.data.directorId,
                parsed.data.remarks,
            ),
        );
    } catch (error) {
        return Response.json(
            {
                message:
                    error instanceof Error
                        ? error.message
                        : "The payment could not be returned to Finance.",
            },
            { status: 409 },
        );
    }
}
