import { auth } from "@/auth";
import { z } from "zod";
import { acknowledgeCashAdvanceByManagerInDatabase } from "@/data/payment-requests/cash-advance/prisma-cash-advance-repository";
import { cashAdvanceError } from "@/data/payment-requests/cash-advance/cash-advance-validation";
import { dataResponse } from "@/lib/api/response";

type Context = { params: Promise<{ id: string }> };
const schema = z.object({
    signatureKey: z.string().trim().min(1),
});
export async function POST(request: Request, context: Context) {
    const user = (await auth())?.user;
    if (!user) return Response.json({ message: "Sign in to acknowledge this Cash Advance." }, { status: 401 });
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success)
        return Response.json(
            { message: "An acknowledgement signature is required." },
            { status: 400 },
        );
    try {
        const { id } = await context.params;
        return dataResponse(
            await acknowledgeCashAdvanceByManagerInDatabase(
                decodeURIComponent(id),
                user.userId,
                user.organizationId,
                parsed.data.signatureKey,
            ),
        );
    } catch (error) {
        return cashAdvanceError(
            error,
            "The optional Manager acknowledgement could not be saved.",
        );
    }
}
