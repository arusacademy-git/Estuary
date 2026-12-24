import { auth } from "@/auth";
import {
  createPettyCashInDatabase,
  listPettyCashFromDatabase,
} from "@/data/payment-requests/petty-cash/prisma-repository";
import { pettyCashRequesterRole } from "@/domain/payment-requests/petty-cash/policy";
import type { PettyCashRole } from "@/domain/payment-requests/petty-cash/types";
import { dataResponse } from "@/lib/api/response";
import { scheduleSlackRequestNotice } from "@/lib/slack/request-thread";
import { pettyCashInputSchema, pettyCashFailure } from "./schema";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const user = (await auth())?.user;
  if (!user)
    return Response.json({ message: "Sign in required." }, { status: 401 });
  try {
    const q = new URL(request.url).searchParams;
    const role = pettyCashRequesterRole(
      user,
      (q.get("role") ?? user.primaryRole) as PettyCashRole,
    );
    return dataResponse(
      await listPettyCashFromDatabase({
        role,
        userId: user.userId,
        organizationId: user.organizationId,
        month: q.get("month") ?? undefined,
        includeAll: role === "finance" && q.get("includeAll") === "1",
      }),
    );
  } catch (error) {
    return pettyCashFailure(error);
  }
}
export async function POST(request: Request) {
  const user = (await auth())?.user;
  if (!user)
    return Response.json({ message: "Sign in required." }, { status: 401 });
  const parsed = pettyCashInputSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success)
    return Response.json(
      {
        message: "Complete all required Petty Cash fields.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  try {
    const requesterRole = pettyCashRequesterRole(
      user,
      parsed.data.requesterRole,
    );
    const record = await createPettyCashInDatabase(
      {
        ...parsed.data,
        organizationId: user.organizationId,
        requesterId: user.userId,
        requesterName: user.name,
        requesterPosition: user.position ?? "Not specified",
        requesterRole,
      },
      user,
    );
    scheduleSlackRequestNotice(record.id, "submitted");
    return dataResponse(record, { status: 201 });
  } catch (error) {
    return pettyCashFailure(error);
  }
}
