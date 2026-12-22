import { auth } from "@/auth";
import { z } from "zod";
import { returnInvoicePaymentByManagerInDatabase } from "@/data/payment-requests/invoice-payment/prisma-repository";
import { dataResponse } from "@/lib/api/response";
type Context = { params: Promise<{ id: string }> };
const schema = z.object({
  managerId: z.string().min(1),
  remarks: z.string().trim().min(5),
});
export async function POST(request: Request, context: Context) {
  const session = await auth();
  if (!session?.user)
    return Response.json({ message: "Sign in to continue." }, { status: 401 });
  if (!session.user.isProjectManager)
    return Response.json(
      { message: "A project Manager is required." },
      { status: 403 },
    );
  const body = schema.safeParse(await request.json().catch(() => null));
  if (!body.success)
    return Response.json(
      { message: "Enter a reason of at least 5 characters." },
      { status: 400 },
    );
  try {
    if (body.data.managerId !== session.user.userId)
      return Response.json(
        { message: "Action identity does not match the signed-in account." },
        { status: 403 },
      );
    const { id } = await context.params;
    return dataResponse(
      await returnInvoicePaymentByManagerInDatabase(
        decodeURIComponent(id),
        body.data.managerId,
        body.data.remarks,
      ),
    );
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error ? error.message : "Manager return failed.",
      },
      { status: 409 },
    );
  }
}
