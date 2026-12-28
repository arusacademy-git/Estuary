import { auth } from "@/auth";
import { getTravelAllowanceFromDatabase } from "@/data/payment-requests/travel-allowance/prisma-repository";
import { dataResponse } from "@/lib/api/response";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user) {
    return Response.json(
      { message: "Sign in to view Travel Allowances." },
      { status: 401 },
    );
  }
  try {
    const { id } = await context.params;
    const record = await getTravelAllowanceFromDatabase(
      decodeURIComponent(id),
      {
        role: session.user.primaryRole,
        userId: session.user.userId,
        organizationId: session.user.organizationId,
      },
    );
    if (!record) {
      return Response.json(
        {
          error: "TRAVEL_ALLOWANCE_NOT_FOUND",
          message: "Travel Allowance could not be found.",
        },
        { status: 404 },
      );
    }
    return dataResponse(record);
  } catch (error) {
    console.error("Unable to read Travel Allowance from PostgreSQL.", error);
    return Response.json(
      {
        error: "TRAVEL_ALLOWANCE_DATABASE_ERROR",
        message:
          error instanceof Error
            ? error.message
            : "The Travel Allowance could not be loaded.",
      },
      { status: 500 },
    );
  }
}

export async function PATCH() {
  return Response.json(
    {
      message:
        "Submitted Travel Allowances cannot be amended or resubmitted. Start a new request.",
    },
    { status: 410 },
  );
}
