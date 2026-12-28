import { auth } from "@/auth";
import { assertTravelAllowanceActionAccess } from "@/data/payment-requests/travel-allowance/prisma-repository";
import { z } from "zod";

import { returnTravelAllowanceByFinanceInDatabase } from "@/data/payment-requests/travel-allowance/prisma-repository";
import { dataResponse } from "@/lib/api/response";
import { scheduleSlackRequestNotice } from "@/lib/slack/request-thread";

type RouteContext = { params: Promise<{ id: string }> };
const bodySchema = z.object({
  financeId: z.string().min(1),
  reason: z.string().trim().min(5),
});

export async function POST(request: Request, context: RouteContext) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      {
        error: "INVALID_FINANCE_RETURN",
        message: "Enter a reason of at least 5 characters.",
      },
      { status: 400 },
    );
  try {
    const { id } = await context.params;
    const user = (await auth())?.user;
    if (!user)
      return Response.json({ message: "Sign in required." }, { status: 401 });
    if (
      user.userId !== parsed.data.financeId ||
      !user.roles.includes("FINANCE_ADMIN")
    )
      return Response.json(
        { message: "Sign in as the acting reviewer." },
        { status: 403 },
      );
    await assertTravelAllowanceActionAccess(
      decodeURIComponent(id),
      user.userId,
      "FINANCE_ADMIN",
      user.organizationId,
    );

    const record = await returnTravelAllowanceByFinanceInDatabase(
      decodeURIComponent(id),
      parsed.data.financeId,
      parsed.data.reason,
    );
    scheduleSlackRequestNotice(record.id, "status");
    return dataResponse(record);
  } catch (error) {
    return Response.json(
      {
        error: "FINANCE_RETURN_FAILED",
        message:
          error instanceof Error
            ? error.message
            : "Returning the request failed.",
      },
      { status: 409 },
    );
  }
}
