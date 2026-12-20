import { z } from "zod";
import { auth } from "@/auth";

import {
  deleteManualFormDraftFromDatabase,
  getManualFormDraft,
  listManualFormDrafts,
  saveManualFormDraftInDatabase,
} from "@/data/payment-requests/manual-drafts/prisma-repository";
import { MANUAL_DRAFT_TYPES, type ManualFormDraft } from "@/domain/payment-requests/manual-drafts/types";
import { dataResponse } from "@/lib/api/response";
import { decodePettyCashSupportingUpload } from "@/data/payment-requests/petty-cash/supporting-document";
import { pettyCashSupportingUploadSchema } from "../petty-cash/schema";

export const dynamic = "force-dynamic";
const paymentType = z.enum(MANUAL_DRAFT_TYPES);
function pettyCashAttachment(snapshot: unknown) {
  return snapshot && typeof snapshot === "object" && "supportingDocument" in snapshot
    ? snapshot.supportingDocument : undefined;
}

function omitDraftAttachment(draft: ManualFormDraft) {
  if (draft.paymentType !== "PETTY_CASH" || !draft.snapshot ||
    typeof draft.snapshot !== "object" || !("supportingDocument" in draft.snapshot)) return draft;
  const snapshot: Record<string, unknown> = { ...draft.snapshot };
  delete snapshot.supportingDocument;
  return { ...draft, snapshot };
}
const failure = (error: unknown) =>
  Response.json(
    {
      error: "MANUAL_DRAFT_DATABASE_ERROR",
      message:
        error instanceof Error
          ? error.message
          : "Draft database operation failed.",
    },
    { status: 500 },
  );

export async function GET(request: Request) {
  const parsed = z
    .object({
      paymentType: paymentType.optional(),
      id: z.string().min(1).optional(),
      organizationId: z.string().min(1),
      requesterId: z.string().min(1),
    })
    .safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success)
    return Response.json(
      {
        error: "INVALID_DRAFT_SCOPE",
        message: "Organization and requester are required.",
      },
      { status: 400 },
    );
  try {
    if (!parsed.data.paymentType) {
      return dataResponse(
        (await listManualFormDrafts(
          parsed.data.organizationId,
          parsed.data.requesterId,
        )).map(omitDraftAttachment),
      );
    }
    const draft = await getManualFormDraft(
        parsed.data.paymentType,
        parsed.data.organizationId,
        parsed.data.requesterId,
        parsed.data.id,
    );
    if (draft?.paymentType === "PETTY_CASH" && pettyCashAttachment(draft.snapshot)) {
      const user = (await auth())?.user;
      if (user?.organizationId !== draft.organizationId || user.userId !== draft.requesterId) {
        return dataResponse(omitDraftAttachment(draft));
      }
    }
    return dataResponse(draft);
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  const parsed = z
    .object({
      organizationId: z.string().min(1),
      requesterId: z.string().min(1),
      paymentType,
      id: z.string().min(1).optional(),
      snapshot: z.unknown(),
    })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      {
        error: "INVALID_DRAFT",
        message: "Draft identity and snapshot are required.",
      },
      { status: 400 },
    );
  try {
    const attachment = parsed.data.paymentType === "PETTY_CASH" && pettyCashAttachment(parsed.data.snapshot);
    if (attachment) {
      const user = (await auth())?.user;
      if (user?.organizationId !== parsed.data.organizationId || user.userId !== parsed.data.requesterId) {
        return Response.json({ message: "Sign in as the requester to save the supporting document." }, { status: 403 });
      }
      const upload = pettyCashSupportingUploadSchema.safeParse(attachment);
      if (!upload.success) {
        return Response.json({ message: "Upload a PDF, JPG or PNG no larger than 2.5 MB." }, { status: 400 });
      }
      try {
        decodePettyCashSupportingUpload(upload.data);
      } catch (error) {
        return Response.json({
          message: error instanceof Error ? error.message : "The supporting document is invalid.",
        }, { status: 400 });
      }
    }
    return dataResponse(omitDraftAttachment(await saveManualFormDraftInDatabase(parsed.data)));
  } catch (error) {
    return failure(error);
  }
}

export async function DELETE(request: Request) {
  const parsed = z
    .object({
      id: z.string().min(1),
      organizationId: z.string().min(1),
      requesterId: z.string().min(1),
    })
    .safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success)
    return Response.json(
      {
        error: "INVALID_DRAFT_DELETE",
        message: "Draft, organization and requester IDs are required.",
      },
      { status: 400 },
    );
  try {
    return dataResponse({
      deleted: await deleteManualFormDraftFromDatabase(
        parsed.data.id,
        parsed.data.organizationId,
        parsed.data.requesterId,
      ),
    });
  } catch (error) {
    return failure(error);
  }
}
