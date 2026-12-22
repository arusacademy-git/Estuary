import { auth } from "@/auth";
import { z } from "zod";
import { returnInvoicePaymentByFinanceInDatabase } from "@/data/payment-requests/invoice-payment/prisma-repository";
import { dataResponse } from "@/lib/api/response";
import { scheduleSlackRequestNotice } from "@/lib/slack/request-thread";
type Context = { params: Promise<{ id: string }> };
const schema = z.object({
  financeId: z.string().min(1),
  remarks: z.string().trim().min(5),
});
export async function POST(request: Request, context: Context) {
  const session = await auth();
  if (!session?.user)
    return Response.json({ message: "Sign in to continue." }, { status: 401 });
  if (!session.user.roles.includes("FINANCE_ADMIN"))
    return Response.json(
      { message: "This role is required." },
      { status: 403 },
    );
  const body = schema.safeParse(await request.json().catch(() => null));
  if (!body.success)
    return Response.json(
      { message: "Enter a reason of at least 5 characters." },
      { status: 400 },
    );
  try {
    if (body.data.financeId !== session.user.userId)
      return Response.json(
        { message: "Action identity does not match the signed-in account." },
        { status: 403 },
      );
    const { id } = await context.params;
    const record = await returnInvoicePaymentByFinanceInDatabase(
      decodeURIComponent(id),
      body.data.financeId,
      body.data.remarks,
    );
    scheduleSlackRequestNotice(record.id, "status");
    return dataResponse(record);
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error ? error.message : "Finance return failed.",
      },
      { status: 409 },
    );
  }
}
