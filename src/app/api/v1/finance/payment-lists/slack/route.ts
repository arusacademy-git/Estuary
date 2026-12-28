import {
  claimBankGroupsForSlack,
  finishBankGroupSend,
  recordBankGroupSlackDelivery,
} from "@/features/payment-request/finance-slack/finance-bank-batch";
import { auth } from "@/auth";
import { prepareFinancePaymentList } from "@/features/payment-request/finance-slack/finance-payment-list-preparation";
import { z } from "zod";

import {
  sendFinancePaymentListToSlack,
  FinanceSlackDeliveryError,
  type FinancePaymentList,
} from "@/features/payment-request/finance-slack/finance-payment-list";
import {
  createFinanceSlackBatch,
  markFinanceSlackBatchFailed,
  markFinanceSlackBatchSent,
  partitionFinanceSlackItems,
  financeSlackDirectorRecipient,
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
    const pendingKeys = new Set<string>();
    claimed = await claimBankGroupsForSlack(session.user, parsed.data.items, pendingKeys);
    const pending = parsed.data.items.filter((item) => pendingKeys.has(item.key));
    if (!pending.length) throw new Error("No known-unsent payments remain. Check By batch for uncertain Slack delivery.");
    const preparation = await prepareFinancePaymentList(session.user, pending);
    if (preparation.items.some((item) => item.issue || item.needsAssignment))
      throw new Error("Check the pending payments and assigned Directors before sending.");
    const groups = await partitionFinanceSlackItems(pending);
    const recipients = await Promise.all(groups.map((items) => financeSlackDirectorRecipient(items)));
    const results = [];
    for (const [index, items] of groups.entries()) {
      const batch = await createFinanceSlackBatch(items, session.user.userId);
      const list: FinancePaymentList = {
        batchId: `PL-${batch.id}`, generatedAt: batch.created_at.toISOString(),
        items, preparedBy: batch.requested_by.name,
        directorSlackUserId: recipients[index].slackUserId,
      };
      const keys = items.map((item) => item.key);
      await recordBankGroupSlackDelivery(claimed, keys, "SENDING");
      try {
        const result = await sendFinancePaymentListToSlack(list);
        if (result.mode === "live") delivered.push(...keys);
        await recordBankGroupSlackDelivery(claimed, keys, result.mode === "live" ? "SENT" : "PENDING");
        await markFinanceSlackBatchSent(batch.id);
        results.push(result);
      } catch (error) {
        const uncertain = !(error instanceof FinanceSlackDeliveryError) || error.uncertain;
        await recordBankGroupSlackDelivery(claimed, keys, uncertain ? "UNCERTAIN" : "PENDING").catch(() => undefined);
        await markFinanceSlackBatchFailed(batch.id, error).catch(() => undefined);
        throw error;
      }
    }
    await finishBankGroupSend(claimed, delivered, false, true);
    return Response.json({
      data: { batches: results, mode: results[0]?.mode },
    });
  } catch (error) {
    await finishBankGroupSend(claimed, delivered, true, true).catch(() => undefined);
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
