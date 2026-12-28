import { auth } from "@/auth";
import { getCashAdvanceFromDatabase } from "./prisma-cash-advance-repository";
import { z } from "zod";
import {
  isSubprojectSuffix,
  InvoiceSubprojectSelectionError,
} from "@/features/administration/subprojects";
import { SubprojectError } from "@/lib/administration/subproject-directory";
import { CASH_ADVANCE_ACCOUNT_TYPES } from "@/domain/payment-requests/cash-advance/types";

const documentSchema = z.object({
  id: z.string().min(1),
  fileName: z.string().min(1),
  mimeType: z.string(),
  size: z.number().int().nonnegative(),
  dataUrl: z.string().min(1),
});

const requestLineSchema = z.object({
  id: z.string().min(1),
  description: z.string().trim().min(1),
  purpose: z.string().trim().min(1),
  amount: z.coerce.number().positive(),
});

export const createCashAdvanceSchema = z.object({
  organizationId: z.string().min(1),
  requestDate: z.string().min(1),
  requesterId: z.string().min(1),
  requesterName: z.string().trim().min(1),
  requesterPosition: z
    .string()
    .trim()
    .transform((value) => value || "Not specified")
    .default("Not specified"),
  requesterDepartment: z
    .string()
    .trim()
    .transform((value) => value || "Not specified")
    .default("Not specified"),
  requesterRole: z.enum(["staff", "manager", "director", "finance"]).optional(),
  requesterContact: z.string().trim().min(1),
  accountHolderName: z.string().trim().min(1),
  bankName: z.string().trim().min(1),
  bankAccountNumber: z.string().trim().min(1),
  projectName: z.string().trim().min(1),
  projectSubCode: z
    .string()
    .trim()
    .toUpperCase()
    .refine(isSubprojectSuffix, "Choose a valid sub-project code."),
  isOtherProject: z.boolean(),
  managerApproverId: z.string().min(1),
  directorApproverId: z.string().min(1),
  purpose: z.string().trim().min(1),
  currency: z.literal("MYR"),
  lines: z.array(requestLineSchema).min(1).max(100),
  supportingDocuments: z.array(documentSchema).max(10),
  remarks: z.string().trim().optional(),
  staffSignatureKey: z.string().trim().min(1),
});

// Submission evidence only: the separate draft endpoint remains permissive.
const reconciliationDocumentSchema = documentSchema.extend({
  mimeType: z.enum(["application/pdf", "image/png", "image/jpeg"]),
  size: z
    .number()
    .int()
    .positive()
    .max(2.5 * 1024 * 1024),
});
const expenseSchema = z
  .object({
    id: z.string().min(1),
    expenseDate: z.string().min(1),
    supplier: z.string().trim().min(1),
    description: z.string().trim().min(1),
    accountType: z.enum(CASH_ADVANCE_ACCOUNT_TYPES),
    division: z.string().trim().optional(),
    projectSubCode: z.string().trim().optional(),
    amount: z.coerce.number().positive(),
    receiptLink: z.string().trim().optional(),
    receipt: reconciliationDocumentSchema.optional(),
  })
  .refine(
    (expense) => Boolean(expense.receipt || expense.receiptLink?.trim()),
    "Each expense needs a receipt or receipt link.",
  );

export const reconciliationSchema = z.object({
  requesterId: z.string().min(1),
  expenses: z.array(expenseSchema).min(1).max(500),
  includesParticipantAllowance: z.boolean(),
  participants: z
    .array(
      z.object({
        id: z.string().min(1),
        participantName: z.string().trim().min(1),
        activity: z.string().trim().min(1),
        allowanceDate: z.string().min(1),
        amount: z.coerce.number().positive(),
      }),
    )
    .max(1000),
  participantProof: reconciliationDocumentSchema.optional(),
  participantProofLink: z.string().url().optional(),
  balanceReturnDate: z.string().optional(),
  balanceReturnReference: z.string().trim().optional(),
  balanceReturnProof: reconciliationDocumentSchema.optional(),
  remarks: z.string().trim().optional(),
});

export function cashAdvanceError(error: unknown, fallback: string) {
  console.error(fallback, error);
  const message = error instanceof Error ? error.message : fallback;
  const status =
    error instanceof SubprojectError
      ? error.status
      : error instanceof InvoiceSubprojectSelectionError
        ? 400
        : message.includes("could not be found")
          ? 404
          : message.includes("another") ||
            message.includes("original Staff") ||
            message.includes("not an active") ||
            message.includes("Sign in") ||
            message.includes("not assigned")
            ? 403
            : 409;
  return Response.json(
    { error: "CASH_ADVANCE_OPERATION_FAILED", message },
    { status },
  );
}

export async function cashAdvanceActor(
  id: string,
  actorId: string,
  role: "manager" | "director" | "finance" | "requester",
) {
  const user = (await auth())?.user;
  if (!user || user.userId !== actorId)
    throw new Error("Sign in as the acting user.");
  const record = await getCashAdvanceFromDatabase(id);
  if (!record || record.organizationId !== user.organizationId)
    throw new Error("Cash Advance could not be found.");
  if (
    (role === "manager" &&
      (!user.isProjectManager || record.managerApproverId !== user.userId)) ||
    (role === "director" &&
      (!user.roles.includes("DIRECTOR") ||
        record.directorApproverId !== user.userId)) ||
    (role === "finance" && !user.roles.includes("FINANCE_ADMIN")) ||
    (role === "requester" && record.requesterId !== user.userId)
  )
    throw new Error("This Cash Advance is not assigned to your account.");
  return user;
}
