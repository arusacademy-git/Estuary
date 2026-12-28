import { auth } from "@/auth";
import { z } from "zod";
import {
  listBankGroups,
  reserveBankGroup,
  confirmBankGroup,
  cancelBankGroup,
} from "@/features/payment-request/finance-slack/finance-bank-batch";
const item = z.object({
  key: z.string().min(1),
  type: z.enum(["PV", "INV", "TA", "CA", "PC", "CL"]),
  paymentDate: z.string(),
  paymentReference: z.string().trim().min(1).max(200),
  notes: z.string().max(2000).optional(),
  beneficiaryName: z.string().max(200).optional(),
  bankName: z.string().max(100).optional(),
  bankAccountNumber: z.string().max(50).optional(),
  identificationNumber: z.string().max(100).optional(),
  expectedUpdatedAt: z.string().datetime(),
});
const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("reserve"),
    method: z.enum(["individual", "bulk"]),
    requestKey: z.string().uuid(),
    items: z.array(item).min(1).max(100),
  }),
  z.object({
    action: z.literal("confirm"),
    id: z.string().min(1),
    acceptedKeys: z.array(z.string()).min(1).max(100),
    bankCount: z.number().int().positive(),
    bankTotalCents: z.number().int().positive(),
    confirmed: z.literal(true),
    rejectionReasons: z.record(z.string(), z.string().max(200)).optional(),
  }),
  z.object({ action: z.literal("cancel"), id: z.string().min(1) }),
]);
export async function GET() {
  const session = await auth();
  if (!session?.user)
    return Response.json({ message: "Sign in as Finance." }, { status: 401 });
  try {
    return Response.json({ data: await listBankGroups(session.user) });
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "Could not load bank groups.",
      },
      { status: 403 },
    );
  }
}
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user)
    return Response.json({ message: "Sign in as Finance." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      { message: "Check the bank preparation details." },
      { status: 400 },
    );
  try {
    const p = parsed.data;
    const data =
      p.action === "reserve"
        ? await reserveBankGroup(session.user, p.method, p.items, p.requestKey)
        : p.action === "confirm"
          ? await confirmBankGroup(
              session.user,
              p.id,
              p.acceptedKeys,
              p.bankCount,
              p.bankTotalCents,
              p.rejectionReasons,
            )
          : await cancelBankGroup(session.user, p.id);
    return Response.json({ data: data ?? null });
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error ? error.message : "The bank action failed.",
      },
      { status: 409 },
    );
  }
}
