import {
  readPaymentVoucherProofInDatabase,
  uploadPaymentVoucherProofInDatabase,
} from "@/data/payment-vouchers/prisma-payment-voucher-repository";
import { dataResponse } from "@/lib/api/response";
import { scheduleSlackRequestNotice } from "@/lib/slack/request-thread";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const query = new URL(request.url).searchParams;
    const financeId = query.get("actorId") ?? query.get("financeId");
    if (!financeId)
      return Response.json(
        { message: "An acting user is required." },
        { status: 400 },
      );
    const { id } = await context.params;
    const proof = await readPaymentVoucherProofInDatabase(
      decodeURIComponent(id),
      financeId,
    );
    return new Response(new Uint8Array(proof.bytes).buffer, {
      headers: {
        "Content-Type": proof.mimeType ?? "application/octet-stream",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error ? error.message : "Proof could not be read.",
      },
      { status: 409 },
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const form = await request.formData();
    const financeId = form.get("financeId");
    const proof = form.get("proof");
    if (
      typeof financeId !== "string" ||
      !financeId.trim() ||
      !(proof instanceof File)
    )
      return Response.json(
        { message: "Finance user and proof file are required." },
        { status: 400 },
      );
    if (proof.size > 10 * 1024 * 1024)
      return Response.json(
        { message: "Proof must be 10 MB or smaller." },
        { status: 400 },
      );
    const { id } = await context.params;
    const voucher = await uploadPaymentVoucherProofInDatabase(
        decodeURIComponent(id),
        financeId,
        {
          fileName: proof.name,
          mimeType: proof.type,
          bytes: new Uint8Array(await proof.arrayBuffer()),
        },
      );
    scheduleSlackRequestNotice(voucher.id, "payment");
    return dataResponse(voucher);
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error ? error.message : "Proof upload failed.",
      },
      { status: 409 },
    );
  }
}
