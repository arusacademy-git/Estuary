import { z } from "zod";
import { isSubprojectSuffix } from "@/features/administration/subprojects";
import { isProjectSubCode } from "@/shared/constants/payment-options";
import { bankAccountNumberError, paymentVoucherIdentityError } from "@/shared/payment-identity-validation";

const lineSchema = z.object({
  accountCode: z.string().trim().min(1),
  description: z.string().trim().min(1),
  quantity: z.coerce.number().positive(),
  unitAmount: z.coerce.number().nonnegative(),
  taxAmount: z.coerce.number().nonnegative(),
});

export const createPaymentVoucherSchema = z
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
    const identityError = paymentVoucherIdentityError(value.recipientIc ?? "", value.recipientIsMalaysian);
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
