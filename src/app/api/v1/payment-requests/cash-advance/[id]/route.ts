import { auth } from "@/auth";
import { getCashAdvanceFromDatabase } from "@/data/payment-requests/cash-advance/prisma-cash-advance-repository";
import { cashAdvanceError } from "@/data/payment-requests/cash-advance/cash-advance-validation";
import { dataResponse } from "@/lib/api/response";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const user = (await auth())?.user;
  if (!user)
    return Response.json({ message: "Sign in required." }, { status: 401 });
  try {
    const { id } = await context.params;
    const record = await getCashAdvanceFromDatabase(decodeURIComponent(id));
    if (!record)
      return Response.json(
        {
          error: "CASH_ADVANCE_NOT_FOUND",
          message: "Cash Advance could not be found.",
        },
        { status: 404 },
      );
    if (
      record.organizationId !== user.organizationId ||
      !(
        record.requesterId === user.userId ||
        (record.managerApproverId === user.userId && user.isProjectManager) ||
        (record.directorApproverId === user.userId &&
          user.roles.includes("DIRECTOR")) ||
        user.roles.includes("FINANCE_ADMIN") ||
        user.isAdministrator
      )
    )
      return Response.json(
        { message: "Cash Advance could not be found." },
        { status: 404 },
      );
    return dataResponse(record);
  } catch (error) {
    return cashAdvanceError(error, "The Cash Advance could not be loaded.");
  }
}
