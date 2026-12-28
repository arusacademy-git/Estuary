import { pettyCashAccess } from "../../schema";
import { z } from "zod";

import { markPettyCashPaidInDatabase } from "@/data/payment-requests/petty-cash/prisma-repository";
import { dataResponse } from "@/lib/api/response";
import { scheduleSlackRequestNotice } from "@/lib/slack/request-thread";

type Context = {
  params: Promise<{
    id: string;
  }>;
};

const inputSchema = z.object({
  financeId: z.string().trim().min(1),
});

export async function POST(request: Request, context: Context) {
  const body = await request.json().catch(() => null);

  const parsed = inputSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json(
      {
        message: "Finance user information is required.",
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

    const updated = await markPettyCashPaidInDatabase(
      decodeURIComponent(id),
      parsed.data.financeId,
    );

    scheduleSlackRequestNotice(updated.id, "payment");
    return dataResponse(updated);
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "The request could not be marked paid.",
      },
      {
        status: 500,
      },
    );
  }
}
