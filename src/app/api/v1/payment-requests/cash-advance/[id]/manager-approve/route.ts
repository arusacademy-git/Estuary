import { scheduleSlackRequestNotice } from "@/lib/slack/request-thread";
import { cashAdvanceActor } from "@/data/payment-requests/cash-advance/cash-advance-validation";
import { z } from "zod";
import { approveCashAdvanceByManagerInDatabase } from "@/data/payment-requests/cash-advance/prisma-cash-advance-repository";
import { cashAdvanceError } from "@/data/payment-requests/cash-advance/cash-advance-validation";
import { dataResponse } from "@/lib/api/response";
type Context = { params: Promise<{ id: string }> };
const schema = z.object({
  managerId: z.string().min(1),
  signatureKey: z.string().min(1),
});
export async function POST(request: Request, context: Context) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      { message: "Manager and active signature are required." },
      { status: 400 },
    );
  try {
    const { id } = await context.params;
    await cashAdvanceActor(
      decodeURIComponent(id),
      parsed.data.managerId,
      "manager",
    );
    const record = await approveCashAdvanceByManagerInDatabase(
      decodeURIComponent(id),
      parsed.data.managerId,
      parsed.data.signatureKey,
    );
    scheduleSlackRequestNotice(record.id, "status");
    return dataResponse(record);
  } catch (error) {
    return cashAdvanceError(error, "The Manager approval could not be saved.");
  }
}
