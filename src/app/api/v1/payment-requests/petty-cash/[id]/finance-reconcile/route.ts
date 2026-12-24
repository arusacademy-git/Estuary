import { pettyCashAccess } from "../../schema";
import { z } from "zod";
import { verifyPettyCashReconciliationInDatabase } from "@/data/payment-requests/petty-cash/prisma-repository";
import { dataResponse } from "@/lib/api/response";
import { scheduleSlackRequestNotice } from "@/lib/slack/request-thread";

type Context = { params: Promise<{ id: string }> };
export async function POST(request: Request, context: Context) {
  const parsed = z
    .object({ financeId: z.string().min(1) })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      { message: "Finance user information is required." },
      { status: 400 },
    );
  try {
    const { id } = await context.params;
    const denied = await pettyCashAccess(
      decodeURIComponent(id),
      parsed.data.financeId,
      "finance",
    );
    if (denied) return denied;
    const record = await verifyPettyCashReconciliationInDatabase(
      decodeURIComponent(id),
      parsed.data.financeId,
    );
    scheduleSlackRequestNotice(record.id, "completed");
    return dataResponse(record);
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "The reconciliation could not be verified.",
      },
      { status: 500 },
    );
  }
}
