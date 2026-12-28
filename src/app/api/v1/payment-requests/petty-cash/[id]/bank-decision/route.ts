import { pettyCashAccess } from "../../schema";
import { z } from "zod";
import { decidePettyCashInBankInDatabase } from "@/data/payment-requests/petty-cash/prisma-repository";
import { dataResponse } from "@/lib/api/response";
import { scheduleSlackRequestNotice } from "@/lib/slack/request-thread";

const schema = z.object({
  directorId: z.string().trim().min(1),
  decision: z.enum(["APPROVED_IN_BANK", "RETURN_TO_FINANCE"]),
  reason: z.string().trim().optional(),
});
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      { message: "A Director and bank decision are required." },
      { status: 400 },
    );
  try {
    const { id } = await context.params;
    const denied = await pettyCashAccess(
      decodeURIComponent(id),
      parsed.data.directorId,
      "director",
    );
    if (denied) return denied;
    const record = await decidePettyCashInBankInDatabase(
      decodeURIComponent(id),
      parsed.data.directorId,
      parsed.data.decision,
      parsed.data.reason,
    );
    scheduleSlackRequestNotice(record.id, "status");
    return dataResponse(record);
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error ? error.message : "Bank decision failed.",
      },
      { status: 409 },
    );
  }
}
