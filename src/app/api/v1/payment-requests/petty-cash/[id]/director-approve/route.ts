import { pettyCashAccess } from "../../schema";
import { z } from "zod";

import { approvePettyCashByDirectorInDatabase } from "@/data/payment-requests/petty-cash/prisma-repository";
import { dataResponse } from "@/lib/api/response";
import { scheduleSlackRequestNotice } from "@/lib/slack/request-thread";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const parsed = z
    .object({ directorId: z.string().trim().min(1) })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      { message: "Director identity is required." },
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
    const record = await approvePettyCashByDirectorInDatabase(
      decodeURIComponent(id),
      parsed.data.directorId,
    );
    scheduleSlackRequestNotice(record.id, "status");
    return dataResponse(record);
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "The request could not be approved.",
      },
      { status: 409 },
    );
  }
}
