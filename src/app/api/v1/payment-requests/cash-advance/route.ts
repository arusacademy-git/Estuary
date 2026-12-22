import { auth } from "@/auth";
import {
  createCashAdvanceSchema,
  cashAdvanceError,
} from "@/data/payment-requests/cash-advance/cash-advance-validation";
import {
  createCashAdvanceInDatabase,
  listCashAdvancesFromDatabase,
} from "@/data/payment-requests/cash-advance/prisma-cash-advance-repository";
import { cashAdvanceRequesterRole } from "@/domain/payment-requests/cash-advance/policy";
import { dataResponse } from "@/lib/api/response";
import { scheduleSlackRequestNotice } from "@/lib/slack/request-thread";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const user = (await auth())?.user;
  if (!user)
    return Response.json({ message: "Sign in required." }, { status: 401 });
  try {
    const url = new URL(request.url),
      requested = url.searchParams.get("role") ?? user.primaryRole;
    if (!["staff", "manager", "director", "finance"].includes(requested))
      return Response.json({ message: "Invalid workspace." }, { status: 400 });
    const role = cashAdvanceRequesterRole(
      user,
      requested as "staff" | "manager" | "director" | "finance",
    );
    return dataResponse(
      await listCashAdvancesFromDatabase({
        role,
        userId: user.userId,
        organizationId: user.organizationId,
        month: url.searchParams.get("month") ?? undefined,
        includeAll:
          role === "finance" && url.searchParams.get("includeAll") === "1",
        approvalOnly: url.searchParams.get("approvalOnly") === "1",
      }),
    );
  } catch (error) {
    return cashAdvanceError(error, "Cash Advances could not be loaded.");
  }
}
export async function POST(request: Request) {
  const user = (await auth())?.user;
  if (!user)
    return Response.json({ message: "Sign in required." }, { status: 401 });
  const parsed = createCashAdvanceSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success)
    return Response.json(
      {
        message: "Complete the Cash Advance information.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  try {
    const requesterRole = cashAdvanceRequesterRole(
      user,
      parsed.data.requesterRole,
    );
    const record = await createCashAdvanceInDatabase(
      {
        ...parsed.data,
        organizationId: user.organizationId,
        requesterId: user.userId,
        requesterName: user.name,
        requesterPosition: user.position ?? "Not specified",
        requesterDepartment: user.department ?? "Not specified",
        requesterRole,
      },
      user,
    );
    scheduleSlackRequestNotice(record.id, "submitted");
    return dataResponse(record, { status: 201 });
  } catch (error) {
    return cashAdvanceError(error, "The Cash Advance could not be created.");
  }
}
