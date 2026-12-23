import { isProjectSubCode } from "@/shared/constants/payment-options";
import { isSubprojectSuffix } from "@/features/administration/subprojects";
import { auth } from "@/auth";
import { z } from "zod";

import {
  createPaymentVoucherInDatabase,
  listPaymentVouchersFromDatabase,
  PaymentVoucherRequesterMembershipError,
} from "@/data/payment-vouchers/prisma-payment-voucher-repository";
import { dataResponse } from "@/lib/api/response";
import { scheduleSlackRequestNotice } from "@/lib/slack/request-thread";
import {
  bankAccountNumberError,
  identificationNumberError,
  normalizeNumericIdentifier,
} from "@/shared/payment-identity-validation";

export const dynamic = "force-dynamic";

const lineSchema = z.object({
  accountCode: z.string().trim().min(1),
  description: z.string().trim().min(1),
  quantity: z.coerce.number().positive(),
  unitAmount: z.coerce.number().nonnegative(),
  taxAmount: z.coerce.number().nonnegative(),
});

const createPaymentVoucherSchema = z
  .object({
    directorId: z.string().trim().min(1),
    projectManagerId: z.string().trim().min(1).optional(),
    pvDate: z.string().trim().min(1),
    division: z.string().trim().min(1),
    projectSubCode: z
      .string()
      .trim()
      .optional(),
    recipientName: z.string().trim().min(1),
    recipientEmail: z.string().trim().pipe(z.union([z.literal(""), z.email()])).default(""),
    recipientReference: z.string().trim().optional(),
    recipientIc: z.string().trim().optional(),
    recipientIsMalaysian: z.boolean(),
    paymentMethod: z.string().trim().min(1),
    bankName: z.string().trim().optional(),
    bankAccountNumber: z.string().trim().optional(),
    purpose: z.string().trim().min(1),
    lines: z.array(lineSchema).min(1),
    submitForApproval: z.boolean().default(true),
    fromGoogleSheet: z.boolean().default(false),
  })
  .superRefine((value, context) => {
    if (value.projectSubCode !== undefined &&
      !(value.fromGoogleSheet ? isSubprojectSuffix : isProjectSubCode)(value.projectSubCode)) {
      context.addIssue({ code: "custom", path: ["projectSubCode"], message: "Choose a valid subproject code." });
    }
    const identityError = identificationNumberError(value.recipientIc ?? "");
    if (identityError)
      context.addIssue({
        code: "custom",
        path: ["recipientIc"],
        message: identityError,
      });
    if (value.paymentMethod === "Bank Transfer") {
      const accountError = bankAccountNumberError(
        value.bankName ?? "",
        value.bankAccountNumber ?? "",
      );
      if (accountError)
        context.addIssue({
          code: "custom",
          path: ["bankAccountNumber"],
          message: accountError,
        });
    }
  });

function databaseError(error: unknown) {
  console.error("Payment Voucher database operation failed.", error);

  return Response.json(
    {
      error: "PAYMENT_VOUCHER_DATABASE_ERROR",
      message:
        error instanceof Error
          ? error.message
          : "The Payment Voucher database operation failed.",
    },
    { status: 500 },
  );
}

export async function GET() {
  try {
    return dataResponse(await listPaymentVouchersFromDatabase());
  } catch (error) {
    return databaseError(error);
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return Response.json(
      { message: "Sign in to submit a Payment Voucher." },
      { status: 401 },
    );
  }

  const parsed = createPaymentVoucherSchema.safeParse(
    await request.json().catch(() => null),
  );

  if (!parsed.success) {
    return Response.json(
      {
        error: "INVALID_PAYMENT_VOUCHER",
        message: "Complete all required Payment Voucher fields.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const { submitForApproval, fromGoogleSheet, ...input } = parsed.data;

  try {
    const voucher = await createPaymentVoucherInDatabase(
      {
        ...input,
        recipientIc: normalizeNumericIdentifier(input.recipientIc ?? ""),
        organizationId: session.user.organizationId,
        submitterId: session.user.userId,
      },
      submitForApproval,
      fromGoogleSheet,
    );
    if (submitForApproval) scheduleSlackRequestNotice(voucher.id, "submitted");
    return dataResponse(voucher, { status: 201 });
  } catch (error) {
    if (error instanceof PaymentVoucherRequesterMembershipError) {
      return Response.json({ message: error.message }, { status: 403 });
    }
    return databaseError(error);
  }
}
