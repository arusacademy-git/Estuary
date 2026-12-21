import {
  claimBankGroupsForSlack,
  finishBankGroupSend,
} from "@/features/payment-request/finance-slack/finance-bank-batch";
import { auth } from "@/auth";
import { prepareFinancePaymentList } from "@/features/payment-request/finance-slack/finance-payment-list-preparation";
import { z } from "zod";

import {
  sendFinancePaymentListToSlack,
  type FinancePaymentList,
} from "@/features/payment-request/finance-slack/finance-payment-list";
import {
  createFinanceSlackBatch,
  markFinanceSlackBatchFailed,
  markFinanceSlackBatchSent,
  partitionFinanceSlackItems,
} from "@/features/payment-request/finance-slack/finance-slack-batch";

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
  items: z.array(item).min(1).max(500),
  financeId: z.string().optional(),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user)
    return Response.json({ message: "Sign in as Finance." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { message: "Provide at least one valid payment." },
      { status: 400 },
    );
  }
  let claimed: string[] = [];
  const delivered: string[] = [];
  try {
    await prepareFinancePaymentList(session.user, parsed.data.items);
    const groups = await partitionFinanceSlackItems(parsed.data.items);
    claimed = await claimBankGroupsForSlack(session.user, parsed.data.items);
    const results = [];
    for (const items of groups) {
      const batch = await createFinanceSlackBatch(items, session.user.userId);
      const list: FinancePaymentList = {
        batchId: `PL-${batch.id}`,
        generatedAt: batch.created_at.toISOString(),
        items,
        preparedBy: batch.requested_by.name,
      };
      try {
        const result = await sendFinancePaymentListToSlack(list);
        await markFinanceSlackBatchSent(batch.id);
        if (result.mode === "live")
          delivered.push(...items.map((item) => item.key));
        results.push(result);
      } catch (error) {
        await markFinanceSlackBatchFailed(batch.id, error);
        throw error;
      }
    }
    await finishBankGroupSend(claimed, delivered, false);
    return Response.json({
      data: { batches: results, mode: results[0]?.mode },
    });
  } catch (error) {
    await finishBankGroupSend(claimed, delivered, true).catch(() => undefined);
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
