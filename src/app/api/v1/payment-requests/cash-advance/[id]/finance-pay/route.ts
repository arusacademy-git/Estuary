import { cashAdvanceActor } from "@/data/payment-requests/cash-advance/cash-advance-validation";
import { z } from "zod";
import { payCashAdvanceByFinanceInDatabase } from "@/data/payment-requests/cash-advance/prisma-cash-advance-repository";
import { cashAdvanceError } from "@/data/payment-requests/cash-advance/cash-advance-validation";
import { dataResponse } from "@/lib/api/response";
import { scheduleSlackRequestNotice } from "@/lib/slack/request-thread";
type Context = { params: Promise<{ id: string }> };
const schema = z.object({
  financeId: z.string().min(1),
  paymentDate: z.string().min(1),
  paymentReference: z.string().trim().min(1),
  transactionProof: z
    .object({
      id: z.string().min(1),
      fileName: z.string().min(1),
      mimeType: z.string().min(1),
      size: z
        .number()
        .int()
        .positive()
        .max(2.5 * 1024 * 1024),
      dataUrl: z.string().min(1),
    })
    .optional(),
});
export async function POST(request: Request, context: Context) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      { message: "Payment date and reference are required." },
      { status: 400 },
    );
  try {
    const { id } = await context.params;
    await cashAdvanceActor(
      decodeURIComponent(id),
      parsed.data.financeId,
      "finance",
    );
    const record = await payCashAdvanceByFinanceInDatabase(
      decodeURIComponent(id),
      parsed.data.financeId,
      parsed.data.paymentDate,
      parsed.data.paymentReference,
      parsed.data.transactionProof,
    );
    scheduleSlackRequestNotice(record.id, "payment");
    return dataResponse(record);
  } catch (error) {
    return cashAdvanceError(error, "The Finance payment could not be saved.");
  }
}
