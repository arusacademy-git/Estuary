import { auth } from "@/auth";
import { z } from "zod";
import { decideInvoicePaymentInBankInDatabase } from "@/data/payment-requests/invoice-payment/prisma-repository";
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
  const session = await auth();
  if (!session?.user)
    return Response.json({ message: "Sign in to continue." }, { status: 401 });
  if (!session.user.roles.includes("DIRECTOR"))
    return Response.json(
      { message: "This role is required." },
      { status: 403 },
    );

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      { message: "A Director and bank decision are required." },
      { status: 400 },
    );
  try {
    if (parsed.data.directorId !== session.user.userId)
      return Response.json(
        { message: "Action identity does not match the signed-in account." },
        { status: 403 },
      );

    const { id } = await context.params;
    const record = await decideInvoicePaymentInBankInDatabase(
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
