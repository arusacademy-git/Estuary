import { pettyCashAccess } from "../../schema";
import { z } from "zod";

import { returnPettyCashByFinanceInDatabase } from "@/data/payment-requests/petty-cash/prisma-repository";
import { dataResponse } from "@/lib/api/response";
import { scheduleSlackRequestNotice } from "@/lib/slack/request-thread";

type Context = {
  params: Promise<{
    id: string;
  }>;
};

const inputSchema = z.object({
  financeId: z.string().trim().min(5),

  reason: z.string().trim().min(5),
});

export async function POST(request: Request, context: Context) {
  const body = await request.json().catch(() => null);

  const parsed = inputSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json(
      {
        message: "Finance user and correction remarks are required.",
      },
      {
        status: 400,
      },
    );
  }

  try {
    const { id } = await context.params;
    const denied = await pettyCashAccess(
      decodeURIComponent(id),
      parsed.data.financeId,
      "finance",
    );
    if (denied) return denied;

    const updated = await returnPettyCashByFinanceInDatabase(
      decodeURIComponent(id),
      parsed.data.financeId,
      parsed.data.reason,
    );

    scheduleSlackRequestNotice(updated.id, "status");

    return dataResponse(updated);
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "The request could not be returned.",
      },
      {
        status: 500,
      },
    );
  }
}
