import { auth } from "@/auth";
import { getClaimFromDatabase as claimForAccess } from "@/data/payment-requests/claims/prisma-repository";
import { uploadClaimPaymentProofInDatabase } from "@/data/payment-requests/claims/prisma-repository";
import { dataResponse } from "@/lib/api/response";
import { scheduleSlackRequestNotice } from "@/lib/slack/request-thread";

type Context = { params: Promise<{ id: string }> };
const allowed = new Set(["application/pdf", "image/png", "image/jpeg"]);

export async function POST(request: Request, context: Context) {
  const user = (await auth())?.user;
  if (!user) return Response.json({ message: "Sign in to act on a Claim." }, { status: 401 });
  if (!user.roles.includes("FINANCE_ADMIN")) return Response.json({ message: "Finance access required." }, { status: 403 });
  const routeId = (await context.params).id;
  const accessible = await claimForAccess(decodeURIComponent(routeId));
  if (!accessible || accessible.organizationId !== user.organizationId) return Response.json({ message: "Claim not found." }, { status: 404 });
  if (accessible.requesterId === user.userId) return Response.json({ message: "Another Finance user must act on this Claim." }, { status: 403 });

  const form = await request.formData();
  const financeId = user.userId;
  const proof = form.get("proof");
  if (!financeId || !(proof instanceof File) || !allowed.has(proof.type)) {
    return Response.json(
      {
        message:
          "Finance identity and a PDF, JPG or PNG transaction proof are required.",
      },
      { status: 400 },
    );
  }
  try {
    const { id } = await context.params;
    const record = await uploadClaimPaymentProofInDatabase(
        decodeURIComponent(id),
        financeId,
        {
          fileName: proof.name,
          mimeType: proof.type as
            | "application/pdf"
            | "image/png"
            | "image/jpeg",
          bytes: new Uint8Array(await proof.arrayBuffer()),
        },
      );
    scheduleSlackRequestNotice(record.id, "payment");
    return dataResponse(record);
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "Transaction proof could not be uploaded.",
      },
      { status: 409 },
    );
  }
}
