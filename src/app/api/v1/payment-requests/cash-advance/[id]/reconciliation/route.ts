import { scheduleSlackRequestNotice } from "@/lib/slack/request-thread";
import { cashAdvanceActor } from "@/data/payment-requests/cash-advance/cash-advance-validation";
import {
  reconciliationSchema,
  cashAdvanceError,
} from "@/data/payment-requests/cash-advance/cash-advance-validation";
import { submitCashAdvanceReconciliationInDatabase } from "@/data/payment-requests/cash-advance/prisma-cash-advance-repository";
import { dataResponse } from "@/lib/api/response";
type Context = { params: Promise<{ id: string }> };
export async function POST(request: Request, context: Context) {
  const parsed = reconciliationSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success)
    return Response.json(
      {
        message: "Complete all required reconciliation fields.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  try {
    const { id } = await context.params;
    await cashAdvanceActor(
      decodeURIComponent(id),
      parsed.data.requesterId,
      "requester",
    );
    const record = await submitCashAdvanceReconciliationInDatabase(
      decodeURIComponent(id),
      parsed.data,
    );
    scheduleSlackRequestNotice(record.id, "reconciliation");
    return dataResponse(record);
  } catch (error) {
    return cashAdvanceError(
      error,
      "The reconciliation could not be submitted.",
    );
  }
}
