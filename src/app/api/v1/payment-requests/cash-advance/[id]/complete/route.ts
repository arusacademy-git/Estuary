import { cashAdvanceActor } from "@/data/payment-requests/cash-advance/cash-advance-validation";
import { z } from "zod";
import { completeCashAdvanceInDatabase } from "@/data/payment-requests/cash-advance/prisma-cash-advance-repository";
import { cashAdvanceError } from "@/data/payment-requests/cash-advance/cash-advance-validation";
import { dataResponse } from "@/lib/api/response";
import { scheduleSlackRequestNotice } from "@/lib/slack/request-thread";
type Context = { params: Promise<{ id: string }> };
const schema = z.object({ financeId: z.string().min(1) });
export async function POST(request: Request, context: Context) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      { message: "Finance user is required." },
      { status: 400 },
    );
  try {
    const { id } = await context.params;
    await cashAdvanceActor(
      decodeURIComponent(id),
      parsed.data.financeId,
      "finance",
    );
    const record = await completeCashAdvanceInDatabase(
      decodeURIComponent(id),
      parsed.data.financeId,
    );
    scheduleSlackRequestNotice(record.id, "completed");
    return dataResponse(record);
  } catch (error) {
    return cashAdvanceError(error, "The Cash Advance could not be completed.");
  }
}
