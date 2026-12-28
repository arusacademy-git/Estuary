import { auth } from "@/auth";
import { assertTravelAllowanceActionAccess } from "@/data/payment-requests/travel-allowance/prisma-repository";
import { z } from "zod";
import { decideTravelAllowanceInBankInDatabase } from "@/data/payment-requests/travel-allowance/prisma-repository";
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
    const user = (await auth())?.user;
    if (!user)
      return Response.json({ message: "Sign in required." }, { status: 401 });
    if (
      user.userId !== parsed.data.directorId ||
      !user.roles.includes("DIRECTOR")
    )
      return Response.json(
        { message: "Sign in as the acting reviewer." },
        { status: 403 },
      );
    await assertTravelAllowanceActionAccess(
      decodeURIComponent(id),
      user.userId,
      "DIRECTOR",
      user.organizationId,
    );

    const record = await decideTravelAllowanceInBankInDatabase(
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
