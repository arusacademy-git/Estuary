import { validateClaimDates } from "@/domain/payment-requests/claims/policy";
import { auth } from "@/auth";
import { z } from "zod";
import { CLAIM_RECEIPT_SLOTS, claimReceiptFileKey } from "@/domain/payment-requests/claims/receipts";
import { isProjectSubCode } from "@/shared/constants/payment-options";

import {
  createClaimInDatabase,
  getClaimPolicyContextFromDatabase,
  listClaimsFromDatabase,
  updateClaimDraftInDatabase,
} from "@/data/payment-requests/claims/prisma-repository";
import type {
  ClaimReceiptUpload,
  CreateClaimInput,
} from "@/domain/payment-requests/claims/types";
import { dataResponse } from "@/lib/api/response";
import { scheduleSlackRequestNotice } from "@/lib/slack/request-thread";

export const dynamic = "force-dynamic";

const lineSchema = z.object({
  id: z.string().trim().min(1),
  expenseDate: z.string(),
  supplier: z.string(),
  details: z.string(),
  receiptFileName: z.string(),
  receiptMimeType: z.string(),
  receiptFileSize: z.coerce.number().nonnegative(),
  receiptDocumentId: z.string().optional(),
  receiptLink: z.string().trim().min(1).optional(),
  additionalReceipt: z.object({
    receiptFileName: z.string(),
    receiptMimeType: z.string(),
    receiptFileSize: z.coerce.number().nonnegative(),
    receiptDocumentId: z.string().optional(),
    receiptLink: z.string().trim().min(1).optional(),
  }).optional(),
  accountType: z.string().default(""),
  division: z.string().default(""),
  projectSubCode: z
    .string()
    .trim()
    .refine(isProjectSubCode, "Choose a valid sub-project code.")
    .optional(),
  developerManagerId: z.literal("estuary-developer-manager").optional(),
  internetCommuteKind: z.enum(["INTERNET", "COMMUTE"]).optional(),
  amount: z.coerce.number().nonnegative(),
  from: z.string(),
  to: z.string(),
  kilometers: z.coerce.number().nonnegative(),
});

const claimSchema = z.object({
  organizationId: z.string().trim().min(1),
  requesterId: z.string().trim().min(1),
  requesterName: z.string().trim().min(1),
  requesterPosition: z.string().trim().min(1),
  requesterRole: z.enum(["staff", "manager", "director", "finance"]),
  managerApproverId: z.string().trim().optional(),
  managerApproverIds: z.array(z.string().trim().min(1)).optional(),
  directorApproverId: z.string().trim().optional(),
  requesterContact: z.string(),
  claimDate: z.string().trim().min(1),
  claimType: z.enum([
    "EXPENSE",
    "INTERNET_COMMUTE",
    "MEDICAL",
    "MILEAGE",
    "PD",
    "TECH",
  ]),
  techExtended: z.boolean(),
  lines: z.array(lineSchema).min(1).refine((lines) => new Set(lines.map((line) => line.id)).size === lines.length, "Claim items must have unique IDs."),
  notes: z.string().trim().optional(),
});

function failure(error: unknown) {
  return Response.json(
    {
      error: "CLAIMS_ERROR",
      message:
        error instanceof Error ? error.message : "The Claims operation failed.",
    },
    { status: 500 },
  );
}

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const role = query.get("role");
  const userId = query.get("userId");
  if (role && userId) {
    try {
      return dataResponse(await listClaimsFromDatabase({ role, userId }));
    } catch (error) {
      return failure(error);
    }
  }
  const organizationId = query.get("organizationId") ?? "";
  const requesterId = query.get("requesterId") ?? "";
  const claimDate = query.get("claimDate") ?? "";
  if (
    !organizationId ||
    !requesterId ||
    !/^\d{4}-\d{2}-\d{2}$/.test(claimDate)
  ) {
    return Response.json(
      {
        error: "INVALID_CLAIMS_QUERY",
        message: "Organization, claimant and claim date are required.",
      },
      { status: 400 },
    );
  }
  try {
    return dataResponse(
      await getClaimPolicyContextFromDatabase({
        organizationId,
        requesterId,
        claimDate,
      }),
    );
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  const user = (await auth())?.user;
  if (!user) return Response.json({ message: "Sign in to submit a Claim." }, { status: 401 });
  const form = await request.formData().catch(() => null);
  const payload = form?.get("payload");
  const mode = form?.get("mode") === "draft" ? "draft" : "submit";
  const claimId =
    typeof form?.get("claimId") === "string"
      ? String(form?.get("claimId"))
      : "";
  let json: unknown = null;
  if (typeof payload === "string") {
    try {
      json = JSON.parse(payload);
    } catch {
      json = null;
    }
  }
  const parsed = claimSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json(
      {
        error: "INVALID_CLAIM",
        message: "Complete all required claim fields.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }
  if (mode === "submit") {
    const message = validateClaimDates(parsed.data);
    if (message) return Response.json({ error: "INVALID_CLAIM", message }, { status: 400 });
  }
  try {
    const input: CreateClaimInput = {
      ...parsed.data,
      organizationId: user.organizationId, requesterId: user.userId,
      requesterName: user.name, requesterPosition: user.position || parsed.data.requesterPosition,
      requesterRole: user.primaryRole,
    };
    const uploads: ClaimReceiptUpload[] = [];
    for (const line of input.lines) {
      for (const slot of CLAIM_RECEIPT_SLOTS) {
        const values = form?.getAll("receipt:" + claimReceiptFileKey(line.id, slot)) ?? [];
        if (values.length > 1) throw new Error("Provide at most two supporting documents per claim item.");
        const value = values[0];
        if (!(value instanceof File)) continue;
        uploads.push({
          lineId: line.id,
          slot,
          fileName: value.name,
          mimeType: value.type as ClaimReceiptUpload["mimeType"],
          bytes: new Uint8Array(await value.arrayBuffer()),
        });
      }
    }
    const record = claimId
      ? await updateClaimDraftInDatabase(claimId, input, uploads, mode)
      : await createClaimInDatabase(input, uploads, mode);
    if (mode === "submit") scheduleSlackRequestNotice(record.id, "submitted");
    return dataResponse(record, { status: claimId ? 200 : 201 });
  } catch (error) {
    return failure(error);
  }
}
