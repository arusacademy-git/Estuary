import { z } from "zod";
import {
  addPettyCashTopupInDatabase,
  listPettyCashLedgerFromDatabase,
} from "@/data/payment-requests/petty-cash/prisma-repository";
import type { PettyCashLocation } from "@/domain/payment-requests/petty-cash/types";
import { dataResponse } from "@/lib/api/response";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const organizationId = query.get("organizationId") ?? "";
  const month = query.get("month") ?? "ALL";
  const location = query.get("location") as PettyCashLocation | null;
  if (
    !organizationId ||
    (month !== "ALL" && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) ||
    (location && !["PENANG", "KUALA_LUMPUR"].includes(location))
  )
    return Response.json(
      { message: "A valid organization, month and office are required." },
      { status: 400 },
    );
  try {
    return dataResponse(
      await listPettyCashLedgerFromDatabase({
        organizationId,
        month,
        location: location ?? undefined,
      }),
    );
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "The Petty Cash ledger could not be loaded.",
      },
      { status: 500 },
    );
  }
}

const topupSchema = z.object({
  organizationId: z.string().trim().min(1),
  financeId: z.string().trim().min(1),
  location: z.enum(["PENANG", "KUALA_LUMPUR"]),
  amount: z.number().positive(),
  date: z.string(),
  idempotencyKey: z.string().min(16).max(80),
  attachment: z
    .object({
      name: z.string().trim().min(1).max(200),
      dataUrl: z.string().max(4_200_000),
    })
    .optional(),
});
export async function POST(request: Request) {
  const parsed = topupSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      { message: "Complete the top-up amount, date and office." },
      { status: 400 },
    );
  try {
    return dataResponse(await addPettyCashTopupInDatabase(parsed.data));
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Top-up could not be saved.";
    return Response.json(
      { message },
      { status: message.includes("not an active") ? 403 : 400 },
    );
  }
}
