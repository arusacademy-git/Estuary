import { z } from "zod";
import {
  isSubprojectSuffix,
  InvoiceSubprojectSelectionError,
} from "@/features/administration/subprojects";
import { SubprojectError } from "@/lib/administration/subproject-directory";
import { auth } from "@/auth";
import { getPettyCashFromDatabase } from "@/data/payment-requests/petty-cash/prisma-repository";
import {
  PETTY_CASH_SUPPORTING_MAX_BYTES,
  PETTY_CASH_SUPPORTING_TYPES,
} from "@/domain/payment-requests/petty-cash/types";

export const pettyCashSupportingUploadSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.enum(PETTY_CASH_SUPPORTING_TYPES),
  dataUrl: z
    .string()
    .max(4 * Math.ceil(PETTY_CASH_SUPPORTING_MAX_BYTES / 3) + 64),
});

export const pettyCashInputSchema = z.object({
  organizationId: z.string().trim().min(1),
  requesterId: z.string().trim().min(1),
  requesterRole: z.enum(["staff", "manager", "director", "finance"]),
  requesterName: z.string().trim().min(1),
  requesterPosition: z.string().trim(),
  requesterContact: z.string().trim().min(1),
  requestDate: z.string().trim().min(1),
  location: z.enum(["PENANG", "KUALA_LUMPUR"]),
  managerApproverId: z.string().trim().default(""),
  managerApproverIds: z.array(z.string().trim().min(1)).optional(),
  directorApproverId: z.string().trim(),
  financeReviewerId: z.string().trim().optional(),
  financeReviewerRole: z.enum(["manager", "director", "finance"]).optional(),
  lines: z
    .array(
      z.object({
        id: z.string().trim().min(1),
        expenseDate: z.string().trim().min(1),
        supplier: z.string().trim(),
        details: z.string().trim().min(1),
        proofLink: z.string().trim(),
        accountType: z.string().trim().min(1),
        division: z.string().trim().min(1),
        projectSubCode: z
          .string()
          .trim()
          .toUpperCase()
          .refine(isSubprojectSuffix, "Choose a valid sub-project code."),
        amount: z.coerce.number().positive(),
      }),
    )
    .min(1),
  notes: z.string().trim().optional(),
  supportingDocument: pettyCashSupportingUploadSchema.nullish(),
});

export function pettyCashFailure(error: unknown) {
  const message =
    error instanceof Error ? error.message : "Petty Cash could not be saved.";
  return Response.json(
    { message },
    {
      status:
        error instanceof SubprojectError
          ? error.status
          : error instanceof InvoiceSubprojectSelectionError
            ? 400
            : 409,
    },
  );
}
export async function pettyCashAccess(
  id: string,
  actorId: string,
  role: "manager" | "director" | "finance" | "requester" | "peer",
) {
  const user = (await auth())?.user;
  if (!user)
    return Response.json({ message: "Sign in required." }, { status: 401 });
  if (user.userId !== actorId)
    return Response.json(
      { message: "Sign in as the acting user." },
      { status: 403 },
    );
  const record = await getPettyCashFromDatabase(id);
  if (!record || record.organizationId !== user.organizationId)
    return Response.json(
      { message: "Petty Cash could not be found." },
      { status: 404 },
    );
  const assigned =
    role === "requester"
      ? record.requesterId === actorId
      : role === "finance"
        ? user.roles.includes("FINANCE_ADMIN")
        : role === "manager"
          ? user.isProjectManager &&
            [
              record.managerApproverId,
              ...(record.managerApproverIds ?? []),
            ].includes(actorId)
          : role === "director"
            ? user.roles.includes("DIRECTOR") &&
              record.directorApproverId === actorId
            : record.financeReviewerId === actorId;
  return assigned
    ? null
    : Response.json(
        { message: "This request is not assigned to your account." },
        { status: 403 },
      );
}
