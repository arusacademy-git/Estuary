import { isSubprojectSuffix } from "@/features/administration/subprojects";
import { betaAccounts } from "@/lib/auth/beta-accounts";
import type { BulkDirector } from "@/domain/payment-vouchers/bulk-upload";
import {
    nonNegativeNumber,
    requiredText,
    validEmail,
} from "@/domain/validation/common-validation";
import { validatePaymentVoucher } from "@/domain/payment-vouchers/validation";
import {
    calculateBulkPaymentVoucherAmount,
    normalizeBulkPvDate,
    type BulkPaymentVoucherField,
    type BulkPaymentVoucherRow,
    type BulkRowValidationResult,
    type BulkValidationError,
} from "@/domain/payment-vouchers/bulk-upload";

function parseNumber(value: string) {
    const normalized = value
        .replace(/,/g, "")
        .replace(/^RM\s*/i, "")
        .trim();
    return normalized ? Number(normalized) : Number.NaN;
}

function addError(
    errors: BulkValidationError[],
    field: BulkPaymentVoucherField,
    message?: string,
) {
    if (message) errors.push({ field, message });
}

function directorEmailError(
    value: string,
    directors: BulkDirector[],
) {
    if (!value.trim())
        return "Director is required.";
    const emailError = validEmail(value, "Director email");
    if (emailError) return emailError;
    const exists = directors.some(
        (account) => account.email.toLowerCase() === value.trim().toLowerCase(),
    );
    return exists
        ? undefined
        : "Director email does not match a Director account.";
}

export function validateBulkPaymentVoucherRow(
    row: BulkPaymentVoucherRow,
    directors: BulkDirector[] = betaAccounts.filter(
        (account) => account.role === "director",
    ),
): BulkRowValidationResult {
    const errors: BulkValidationError[] = [];
    const quantity = parseNumber(row.quantity);
    const unitAmount = parseNumber(row.unitAmount);
    const taxAmount = parseNumber(row.taxAmount);

    const sharedErrors = validatePaymentVoucher({
        pvDate: row.pvDate,
        recipientName: row.recipientName,
        recipientEmail: row.recipientEmail,
        recipientIdentity: row.recipientIc,
        project: row.division,
        assignedDirector: row.directorEmail,
        paymentMethod: row.paymentMethod,
        bankName: row.bankName,
        bankAccountNumber: row.bankAccountNumber,
        purpose: row.purpose,
        lines: [
            {
                id: row.rowId,
                account: row.accountCode,
                description: row.lineDescription,
                quantity,
                unitPrice: unitAmount,
            },
        ],
    });

    addError(errors, "pvDate", row.pvDate.trim() && !normalizeBulkPvDate(row.pvDate)
        ? "Enter a valid PV date in DD/MM/YYYY format."
        : sharedErrors.pvDate);
    addError(errors, "recipientName", sharedErrors.recipientName);
    addError(errors, "recipientEmail", sharedErrors.recipientEmail);
    addError(errors, "recipientIc", sharedErrors.recipientIdentity);
    addError(errors, "division", sharedErrors.project);
    if (
        row.projectSubCode !== undefined &&
        !isSubprojectSuffix(row.projectSubCode.trim())
    ) {
        addError(errors, "projectSubCode", "Choose a valid subproject code.");
    }
    addError(
        errors,
        "directorEmail",
        directorEmailError(row.directorEmail, directors),
    );
    addError(
        errors,
        "recipientIsMalaysian",
        requiredText(row.recipientIsMalaysian, "Recipient nationality"),
    );
    addError(
        errors,
        "paymentMethod",
        requiredText(row.paymentMethod, "Payment method"),
    );
    addError(errors, "bankName", sharedErrors.bankName);
    addError(errors, "bankAccountNumber", sharedErrors.bankAccountNumber);
    addError(errors, "purpose", sharedErrors.purpose);

    const lineErrors = sharedErrors.lines?.[row.rowId];
    addError(errors, "accountCode", lineErrors?.account);
    addError(errors, "lineDescription", lineErrors?.description);
    addError(errors, "quantity", lineErrors?.quantity);
    addError(errors, "unitAmount", lineErrors?.unitPrice);
    addError(errors, "taxAmount", nonNegativeNumber(taxAmount, "Tax amount"));

    const amount = calculateBulkPaymentVoucherAmount(row);
    return {
        rowId: row.rowId,
        isValid: errors.length === 0,
        amount,
        errors,
    };
}

export function validateBulkPaymentVoucherRows(
    rows: BulkPaymentVoucherRow[],
    directors?: BulkDirector[],
) {
    return rows.map((row) => validateBulkPaymentVoucherRow(row, directors));
}
