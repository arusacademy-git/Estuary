import { z } from "zod";

import { bulkVoucherSheetStatuses } from "@/data/payment-vouchers/bulk-voucher-job";
import { stagePrivatePvSheet } from "@/data/payment-vouchers/private-sheet-transfer";
import { bulkVoucherSheetKey } from "@/domain/payment-vouchers/bulk-voucher-job";
import { authorizedPvSheetTransfer } from "@/lib/auth/pv-sheet-code";

const input = z.object({ url: z.string().max(500), csv: z.string().min(1).max(2_000_000) });
const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
  const actor = await authorizedPvSheetTransfer(request);
  if (!actor) return Response.json({ message: "Get a new private Sheet code in Estuary." }, { status: 401, headers });
  try {
    const raw = await request.text();
    if (raw.length > 2_200_000) return Response.json({ message: "Keep the Sheet transfer below 2 MB." }, { status: 413, headers });
    const parsed = input.parse(JSON.parse(raw));
    await stagePrivatePvSheet(actor, bulkVoucherSheetKey(parsed.url), parsed.csv);
    return Response.json({ staged: true }, { headers });
  } catch {
    return Response.json({ message: "The private Sheet could not be staged. Check the voucher tab and try again." }, { status: 400, headers });
  }
}

export async function GET(request: Request) {
  const actor = await authorizedPvSheetTransfer(request);
  if (!actor) return Response.json({ message: "Get a new private Sheet code in Estuary." }, { status: 401, headers });
  try {
    const url = new URL(request.url).searchParams.get("url") ?? "";
    const statuses = await bulkVoucherSheetStatuses(actor, bulkVoucherSheetKey(url));
    return Response.json({ statuses }, { headers });
  } catch {
    return Response.json({ message: "Could not read the submission statuses for this tab." }, { status: 400, headers });
  }
}
