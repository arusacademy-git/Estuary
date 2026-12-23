import { after } from "next/server";
import { z } from "zod";

import {
  getBulkVoucherJob, processBulkVoucherJob, signedInBulkVoucherActor, startBulkVoucherJob,
  type BulkVoucherActor,
} from "@/data/payment-vouchers/bulk-voucher-job";
import { bulkVoucherLimit } from "@/domain/payment-vouchers/bulk-voucher-job";
import { createPaymentVoucherSchema } from "@/domain/payment-vouchers/submission-schema";

export const maxDuration = 120;
const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("start"),
    requestId: z.uuid(),
    sourceUrl: z.url().max(500).optional(),
    draftId: z.string().max(80).optional(),
    rows: z.array(z.object({
      sourceRowKey: z.uuid().optional(),
      voucher: createPaymentVoucherSchema,
    })).min(1).max(bulkVoucherLimit),
  }).refine(({ sourceUrl, rows }) => rows.every(({ voucher }) => voucher.fromGoogleSheet === Boolean(sourceUrl))),
  z.object({ action: z.enum(["resume", "retry"]), id: z.string().max(80) }),
]);

function schedule(actor: BulkVoucherActor, id: string, retry = false) {
  after(async () => {
    try {
      await processBulkVoucherJob(actor, id, retry);
    } catch (error) {
      console.error("Bulk Payment Voucher job interrupted", id, error);
    }
  });
}

export async function GET(request: Request) {
  const actor = await signedInBulkVoucherActor();
  if (!actor) return Response.json({ message: "Sign in to view your voucher batches." }, { status: 403 });
  const id = new URL(request.url).searchParams.get("id") ?? undefined;
  const data = await getBulkVoucherJob(actor, id);
  return Response.json({ data }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const actor = await signedInBulkVoucherActor();
  if (!actor) return Response.json({ message: "Sign in to submit a voucher batch." }, { status: 403 });
  const raw = await request.text();
  if (raw.length > 500_000) return Response.json({ message: "The voucher batch is too large." }, { status: 413 });
  let json: unknown;
  try { json = JSON.parse(raw); } catch { return Response.json({ message: "Invalid voucher batch." }, { status: 400 }); }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    const position = parsed.error.issues[0]?.path[1];
    const voucher = typeof position === "number" ? `Voucher ${position + 1}: ` : "";
    return Response.json({ message: `${voucher}Check the voucher details and submit at most ${bulkVoucherLimit} vouchers at a time.` }, { status: 400 });
  }
  try {
    const input = parsed.data;
    const data = input.action === "start"
      ? await startBulkVoucherJob(actor, input)
      : await getBulkVoucherJob(actor, input.id);
    if (!data) return Response.json({ message: "Voucher batch not found." }, { status: 404 });
    if (data.canResume && (data.status !== "FAILED" || input.action === "retry"))
      schedule(actor, data.id, input.action === "retry");
    return Response.json({ data }, { status: 202 });
  } catch (error) {
    const message = error instanceof Error && !error.message.includes("\n")
      ? error.message : "Could not prepare the voucher batch.";
    return Response.json({ message }, { status: 400 });
  }
}
