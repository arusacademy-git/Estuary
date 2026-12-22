import { auth } from "@/auth";
import { getInvoicePaymentFromDatabase } from "@/data/payment-requests/invoice-payment/prisma-repository";
import { INVOICE_REJECTION_MESSAGE } from "@/domain/payment-requests/invoice-payment/workflow";
import { dataResponse } from "@/lib/api/response";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };
export async function GET(_request: Request, context: Context) {
  const session = await auth();
  if (!session?.user)
    return Response.json({ message: "Sign in to continue." }, { status: 401 });
  try {
    const { id } = await context.params;
    const record = await getInvoicePaymentFromDatabase(decodeURIComponent(id));
    const user = session.user;
    const visible =
      record &&
      record.organizationId === user.organizationId &&
      (record.staffId === user.userId ||
        record.managerApproverId === user.userId ||
        record.directorApproverId === user.userId ||
        user.roles.some((role) =>
          ["FINANCE_ADMIN", "DIRECTOR", "OWNER"].includes(role),
        ));
    return visible
      ? dataResponse(record)
      : Response.json(
          { message: "Invoice Payment could not be found." },
          { status: 404 },
        );
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "Invoice Payment could not be loaded.",
      },
      { status: 500 },
    );
  }
}
export async function PATCH() {
  const session = await auth();
  if (!session?.user)
    return Response.json({ message: "Sign in to continue." }, { status: 401 });
  return Response.json(
    { error: "INVOICE_AMENDMENT_CLOSED", message: INVOICE_REJECTION_MESSAGE },
    { status: 410 },
  );
}
