import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { pendingBulkVoucherSheetRows } from "@/data/payment-vouchers/bulk-voucher-job";
import { createRowsFromCsv } from "@/domain/payment-vouchers/bulk-google-sheet";
import { bulkVoucherSheetKey } from "@/domain/payment-vouchers/bulk-voucher-job";

const maximumSheetSize = 2_000_000;

async function readCsv(url: string) {
  const response = await fetch(url, { cache: "no-store", redirect: "follow", signal: AbortSignal.timeout(8000), headers: { Accept: "text/csv,text/plain;q=0.9" } });
  if (!response.ok || !response.body || response.headers.get("content-type")?.includes("text/html")) throw new Error("Google could not read this Sheet. Check its Viewer sharing permission and use the Payment Vouchers tab link.");
  const reader = response.body.getReader(), chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maximumSheetSize) { await reader.cancel(); throw new Error("Keep the Google Sheet below 2 MB."); }
    chunks.push(value);
  }
  const csv = Buffer.concat(chunks).toString("utf8");
  if (!csv.trim() || /^\s*<!doctype html|^\s*<html/i.test(csv)) throw new Error("Google returned a sign-in page or an empty Sheet. Check Viewer access and try again.");
  return csv;
}

export async function POST(request: Request) {
  const actor = (await auth())?.user;
  if (!actor) return NextResponse.json({ error: { message: "Sign in to import a Payment Voucher sheet." } }, { status: 401 });
  try {
    const body = await request.json() as { url?: unknown };
    if (typeof body.url !== "string" || body.url.length > 500) throw new Error("Paste your copied Payment Vouchers tab link.");
    const sourceUrl = body.url.trim();
    const sheetKey = bulkVoucherSheetKey(sourceUrl);
    const separator = sheetKey.lastIndexOf(":"), id = sheetKey.slice(0, separator), gid = sheetKey.slice(separator + 1);
    const configured = process.env.NEXT_PUBLIC_PAYMENT_VOUCHER_TEMPLATE_SHEET_URL?.trim();
    if (configured) {
      const master = /^\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/.exec(new URL(configured).pathname)?.[1];
      if (master === id) throw new Error("This is the master template. Make your own copy, fill it in, then paste your copy's Payment Vouchers tab link.");
    }
    let csv: string;
    try { csv = await readCsv(`https://docs.google.com/spreadsheets/d/${id}/export?format=csv&gid=${gid}`); }
    catch (error) {
      if (error instanceof Error && error.message.includes("2 MB")) throw error;
      csv = await readCsv(`https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv&gid=${gid}`);
    }
    const rows = createRowsFromCsv(csv, undefined, { completeInApp: true, ignoreSubmissionStatus: true, allowEmpty: true });
    const tracking = await pendingBulkVoucherSheetRows(actor, sheetKey, rows);
    return NextResponse.json({ data: { csv, sourceUrl, ...tracking } }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return NextResponse.json({ error: { message: error instanceof Error ? error.message : "Unable to read the Google Sheet. Check the link and Viewer permission." } }, { status: 400 });
  }
}
