import { auth } from "@/auth";
import { getPettyCashFromDatabase } from "@/data/payment-requests/petty-cash/prisma-repository";
import { dataResponse } from "@/lib/api/response";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const user = (await auth())?.user;
  if (!user)
    return Response.json({ message: "Sign in required." }, { status: 401 });
  try {
    const { id } = await context.params;
    const record = await getPettyCashFromDatabase(decodeURIComponent(id));
    if (
      !record ||
      record.organizationId !== user.organizationId ||
      !(
        record.requesterId === user.userId ||
        user.roles.includes("FINANCE_ADMIN") ||
        user.isAdministrator ||
        (user.isProjectManager &&
          [
            record.managerApproverId,
            ...(record.managerApproverIds ?? []),
          ].includes(user.userId)) ||
        (user.roles.includes("DIRECTOR") &&
          record.directorApproverId === user.userId)
      )
    )
      return Response.json(
        { error: "NOT_FOUND", message: "Petty Cash request not found." },
        { status: 404 },
      );
    return dataResponse(record);
  } catch (error) {
    return Response.json(
      {
        error: "PETTY_CASH_ERROR",
        message:
          error instanceof Error
            ? error.message
            : "Petty Cash request could not be loaded.",
      },
      { status: 500 },
    );
  }
}
