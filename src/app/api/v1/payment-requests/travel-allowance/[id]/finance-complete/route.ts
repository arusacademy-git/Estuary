import { auth } from "@/auth";
import { assertTravelAllowanceActionAccess } from "@/data/payment-requests/travel-allowance/prisma-repository";
import { z } from "zod";

import { completeTravelAllowanceByFinanceInDatabase } from "@/data/payment-requests/travel-allowance/prisma-repository";
import { dataResponse } from "@/lib/api/response";
import { scheduleSlackRequestNotice } from "@/lib/slack/request-thread";

type RouteContext = { params: Promise<{ id: string }> };
const bodySchema = z.object({
  financeId: z.string().min(1),
  paymentDate: z.string().min(1),
  paymentReference: z.string().trim().min(1),
  transactionProof: z
    .object({
      id: z.string().min(1),
      fileName: z.string().min(1),
      mimeType: z.string().min(1),
      size: z
        .number()
        .int()
        .positive()
        .max(2.5 * 1024 * 1024),
      dataUrl: z.string().min(1),
    })
    .optional(),
  remarks: z.string().trim().optional(),
});

export async function POST(request: Request, context: RouteContext) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      {
        error: "INVALID_FINANCE_COMPLETION",
        message: "Payment date and reference are required.",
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

    const record = await completeTravelAllowanceByFinanceInDatabase(
      decodeURIComponent(id),
      parsed.data.financeId,
      parsed.data.paymentDate,
      parsed.data.paymentReference,
      parsed.data.transactionProof,
      parsed.data.remarks,
    );
    scheduleSlackRequestNotice(record.id, "payment");
    return dataResponse(record);
  } catch (error) {
    return Response.json(
      {
        error: "FINANCE_COMPLETION_FAILED",
        message:
          error instanceof Error
            ? error.message
            : "Finance verification failed.",
      },
      { status: 409 },
    );
  }
}
