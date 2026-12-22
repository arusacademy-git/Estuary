import { auth } from "@/auth";
import { getCashAdvanceFromDatabase } from "@/data/payment-requests/cash-advance/prisma-cash-advance-repository";
import { readSignatureDocument } from "@/data/signatures/prisma-signature-repository";
import {
  buildCashAdvancePdf,
  type CashAdvancePdfForm,
  type CashAdvancePdfSignature,
} from "@/features/payment-request/pdf/cash-advance/build-cash-advance-pdf";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };
const forms = new Set<CashAdvancePdfForm>([
  "request",
  "summary",
  "participant",
  "pack",
]);

async function signature(
  documentId: string | undefined,
  userId: string,
): Promise<CashAdvancePdfSignature | undefined> {
  if (!documentId) return undefined;
  try {
    const result = await readSignatureDocument(documentId, userId);
    if (!result) return undefined;
    return {
      bytes: result.bytes,
      mimeType: result.document.mime_type ?? "image/png",
    };
  } catch {
    // Old local signature images may no longer exist on this machine.
    // Keep the approved form downloadable without that unavailable image.
    return undefined;
  }
}

export async function GET(request: Request, context: RouteContext) {
  const user = (await auth())?.user;
  if (!user)
    return Response.json({ message: "Sign in required." }, { status: 401 });
  try {
    const { id } = await context.params;
    const record = await getCashAdvanceFromDatabase(decodeURIComponent(id));
    if (
      !record ||
      record.organizationId !== user.organizationId ||
      !(
        record.requesterId === user.userId ||
        (record.managerApproverId === user.userId && user.isProjectManager) ||
        (record.directorApproverId === user.userId &&
          user.roles.includes("DIRECTOR")) ||
        user.roles.includes("FINANCE_ADMIN") ||
        user.isAdministrator
      )
    )
      return Response.json(
        {
          error: "CASH_ADVANCE_NOT_FOUND",
          message: "Cash Advance could not be found.",
        },
        { status: 404 },
      );
    if (
      ![
        "PENDING_FINANCE_PROCESSING",
        "PENDING_RECONCILIATION",
        "PENDING_FINANCE_RECONCILIATION",
        "COMPLETED",
      ].includes(record.status)
    ) {
      return Response.json(
        {
          error: "CASH_ADVANCE_NOT_APPROVED",
          message: "Cash Advance forms are available after Director approval.",
        },
        { status: 409 },
      );
    }

    const requested = new URL(request.url).searchParams.get("form") ?? "pack";
    if (!forms.has(requested as CashAdvancePdfForm))
      return Response.json(
        {
          error: "INVALID_FORM",
          message: "Choose request, summary, participant or pack.",
        },
        { status: 400 },
      );
    const form = requested as CashAdvancePdfForm;
    const selection = new URL(request.url).searchParams.get("forms");
    const selectedForms =
      selection === null ? undefined : [...new Set(selection.split(","))];
    const available = [
      "request",
      ...(record.reconciliation && !record.reconciliation.isDraft
        ? ["summary"]
        : []),
      ...(record.reconciliation?.includesParticipantAllowance &&
      !record.reconciliation.isDraft &&
      record.reconciliation.participantProof
        ? ["participant"]
        : []),
    ];
    if (
      (selectedForms &&
        (!selectedForms.length ||
          selectedForms.some((key) => !available.includes(key)))) ||
      (form !== "pack" && !available.includes(form))
    )
      return Response.json(
        { message: "Choose only forms available for this Cash Advance." },
        { status: 400 },
      );
    const signatures = {
      staff: await signature(record.staffSignatureKey, record.requesterId),
      manager: await signature(
        record.managerAcknowledgementSignatureKey ?? record.managerSignatureKey,
        record.managerApproverId,
      ),
      director: await signature(
        record.directorSignatureKey,
        record.directorApproverId,
      ),
    };
    const financeVerifier = record.financePaidById
      ? await prisma.user.findUnique({
          where: { id: record.financePaidById },
          select: { name: true },
        })
      : null;
    const bytes = await buildCashAdvancePdf(record, {
      form,
      selectedForms: selectedForms as
        | Exclude<CashAdvancePdfForm, "pack">[]
        | undefined,
      signatures,
      financeVerifierName: financeVerifier?.name,
    });
    const suffix =
      form === "pack"
        ? "forms"
        : form === "summary"
          ? "cash-spent-summary"
          : form === "participant"
            ? "participant-allowance"
            : "request-form";
    const disposition =
      new URL(request.url).searchParams.get("download") === "1"
        ? "attachment"
        : "inline";
    return new Response(Buffer.from(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${disposition}; filename="${record.requestNumber}-${suffix}.pdf"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return Response.json(
      {
        error: "CASH_ADVANCE_PDF_FAILED",
        message:
          error instanceof Error
            ? error.message
            : "The Cash Advance form could not be generated.",
      },
      { status: 500 },
    );
  }
}
