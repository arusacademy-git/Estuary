import { z } from "zod";

import {
  sendFinancePaymentListToSlack,
  type FinancePaymentList,
} from "@/features/payment-request/finance-slack/finance-payment-list";

const item = z.object({
  amount: z.number().nonnegative(),
  key: z.string().min(1),
  projectName: z.string(),
  purpose: z.string(),
  reference: z.string().min(1),
  requester: z.string().min(1),
  type: z.enum(["PV", "PC", "INV", "TA", "CA", "CL"]),
});
const schema = z.object({
  items: z.array(item).min(1),
  preparedBy: z.string().min(1),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { message: "Provide at least one valid payment." },
      { status: 400 },
    );
  }
  const now = new Date();
  const list: FinancePaymentList = {
    batchId: `PL-${now.toISOString().replace(/\D/g, "").slice(0, 14)}`,
    generatedAt: now.toISOString(),
    items: parsed.data.items,
    preparedBy: parsed.data.preparedBy,
  };
  try {
    return Response.json({ data: await sendFinancePaymentListToSlack(list) });
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "The payment list could not be sent.",
      },
      { status: 502 },
    );
  }
}
