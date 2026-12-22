import { SubprojectError } from "@/lib/administration/subproject-directory";
import { auth } from "@/auth";
import { invoiceRequesterRole } from "@/domain/payment-requests/invoice-payment/workflow";
import {
  InvoiceSubprojectSelectionError,
  isSubprojectSuffix,
  SUBPROJECT_SUFFIX_MAX_LENGTH,
} from "@/features/administration/subprojects";
import { z } from "zod";
import {
  createInvoicePaymentInDatabase,
  listInvoicePaymentsFromDatabase,
} from "@/data/payment-requests/invoice-payment/prisma-repository";
import { dataResponse } from "@/lib/api/response";
import { scheduleSlackRequestNotice } from "@/lib/slack/request-thread";

export const dynamic = "force-dynamic";
const document = z.object({
  id: z.string().min(1),
  fileName: z.string().min(1),
  mimeType: z.string(),
  size: z.number().int().nonnegative(),
  dataUrl: z.string().min(1),
});
const createSchema = z.object({
  requesterRole: z.enum(["staff", "manager", "director", "finance"]).optional(),
  organizationId: z.string().min(1),
  requestDate: z.string().min(1),
  staffId: z.string().min(1),
  staffName: z.string().trim().min(1),
  projectName: z.string().trim().min(1),
  projectSubCode: z
    .string()
    .trim()
    .toUpperCase()
    .min(1)
    .max(SUBPROJECT_SUFFIX_MAX_LENGTH)
    .refine(isSubprojectSuffix, {
      message: "Choose a valid sub-project code.",
    }),
  title: z.string().trim().min(1),
  purpose: z.string().trim().min(1),
  vendorName: z.string().trim().min(1),
  eInvoiceLink: z.string().url(),
  transferType: z.enum(["GIRO", "INSTANT"]),
  paymentPortion: z.enum(["UPFRONT_50", "BALANCE_50", "FULL", "OTHER"]),
  paymentPortionOther: z.string().optional(),
  managerApproverId: z.string().min(1).default(""),
  directorApproverId: z.string().min(1),
  currency: z.literal("MYR"),
  invoiceTotal: z.number().positive(),
  taxAmount: z.number().nonnegative(),
  requestedAmount: z.number().positive(),
  supportingDocuments: z.array(document).max(5),
  remarks: z.string().optional(),
});
const failure = (error: unknown) =>
  Response.json(
    {
      error: "INVOICE_PAYMENT_DATABASE_ERROR",
      message:
        error instanceof Error
          ? error.message
          : "Invoice Payment database operation failed.",
    },
    {
      status:
        error instanceof InvoiceSubprojectSelectionError
          ? 400
          : error instanceof SubprojectError
            ? error.status
            : 500,
    },
  );

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const session = await auth();
    if (!session?.user)
      return Response.json(
        { message: "Sign in to continue." },
        { status: 401 },
      );
    const requested = url.searchParams.get("role") ?? "staff";
    if (!["staff", "manager", "director", "finance"].includes(requested))
      return Response.json(
        { message: "Invalid request scope." },
        { status: 400 },
      );
    const role = invoiceRequesterRole(
      session.user,
      requested as "staff" | "manager" | "director" | "finance",
    );
    const scope = {
      role,
      userId: session.user.userId,
      organizationId: session.user.organizationId,
      includeAll:
        role !== "staff" && url.searchParams.get("includeAll") === "1",
    };
    return dataResponse(await listInvoicePaymentsFromDatabase(scope));
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user)
    return Response.json({ message: "Sign in to continue." }, { status: 401 });
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      {
        error: "INVALID_INVOICE_PAYMENT",
        message: "Complete all required Invoice Payment fields.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  try {
    const record = await createInvoicePaymentInDatabase(
      {
        ...parsed.data,
        organizationId: session.user.organizationId,
        staffId: session.user.userId,
        staffName: session.user.name,
        requesterRole: invoiceRequesterRole(
          session.user,
          parsed.data.requesterRole,
        ),
      },
      session.user,
    );
    scheduleSlackRequestNotice(record.id, "submitted");
    return dataResponse(record, { status: 201 });
  } catch (error) {
    return failure(error);
  }
}
