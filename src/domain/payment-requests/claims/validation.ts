import {
  hasValidationErrors,
  positiveNumber,
  requiredText,
  validDate,
  validHttpUrl,
} from "@/domain/validation/common-validation";
import { claimLimit, claimTotal, claimUsesProject } from "./policy";
import { claimReceipts } from "@/domain/payment-requests/claims/receipts";
import { isProjectSubCode } from "@/shared/constants/payment-options";
import type { ClaimLine, ClaimPolicyContext, ClaimType } from "./types";

export type ClaimLineValidationErrors = {
  expenseDate?: string;
  supplier?: string;
  details?: string;
  receipt?: string;
  accountType?: string;
  division?: string;
  projectSubCode?: string;
  internetCommuteKind?: string;
  amount?: string;
  from?: string;
  to?: string;
  kilometers?: string;
};

export type ClaimValidationErrors = {
  claimDate?: string;
  contact?: string;
  managerId?: string;
  directorId?: string;
  entries?: string;
  total?: string;
  confirmed?: string;
};

export function validateClaimLine(
  claimType: ClaimType,
  line: ClaimLine,
  hasUploadedReceipt: boolean,
): ClaimLineValidationErrors {
  const errors: ClaimLineValidationErrors = {
    expenseDate: validDate(line.expenseDate, "Date"),
    details: requiredText(line.details, "Description and purpose"),
    accountType: claimType === "INTERNET_COMMUTE" ? undefined : requiredText(line.accountType, "Account code"),
    division: claimUsesProject(claimType)
      ? requiredText(line.division, "Project name")
      : undefined,
    projectSubCode:
      !claimUsesProject(claimType) || line.projectSubCode === undefined
        ? undefined
        : (requiredText(line.projectSubCode, "Sub-project code") ??
          (isProjectSubCode(line.projectSubCode)
            ? undefined
            : "Choose a valid sub-project code.")),
    internetCommuteKind:
      claimType === "INTERNET_COMMUTE" &&
      !["INTERNET", "COMMUTE"].some((kind) => kind === line.internetCommuteKind)
        ? "Choose Internet or Commute."
        : undefined,
  };

  if (claimType === "MILEAGE") {
    errors.division = requiredText(line.division, "Project name");
    errors.from = requiredText(line.from, "Starting point");
    errors.to = requiredText(line.to, "Destination");
    errors.kilometers = positiveNumber(line.kilometers, "Total distance");
  } else {
    errors.supplier = requiredText(line.supplier, "Supplier or merchant");
    errors.amount = positiveNumber(line.amount, "Amount");
    if (claimType === "EXPENSE") {
      errors.accountType = requiredText(line.accountType, "Type of account");
      errors.division = requiredText(line.division, "Project name");
    }
  }

  const receipts = claimReceipts(line);
  if (!hasUploadedReceipt && !receipts.length) {
    errors.receipt = claimType === "MILEAGE" ? "Map or distance proof is required." : "At least one supporting document is required.";
  } else {
    for (const receipt of receipts) {
      if (!receipt.receiptLink?.trim()) continue;
      errors.receipt = validHttpUrl(receipt.receiptLink, "Supporting document link");
      if (errors.receipt) break;
    }
  }

  return errors;
}

export function validateClaimRequest(input: {
  claimDate: string;
  contact: string;
  managerId?: string;
  directorId?: string;
  requesterId: string;
  claimType: ClaimType;
  techExtended: boolean;
  lines: ClaimLine[];
  context: ClaimPolicyContext;
  confirmed: boolean;
}): ClaimValidationErrors {
  const errors: ClaimValidationErrors = {
    claimDate: validDate(input.claimDate, "Claim date"),
    contact: requiredText(input.contact, "Contact details"),
    managerId: claimUsesProject(input.claimType) && input.managerId !== undefined
      ? (input.managerId ? undefined : "Select a project with a Manager assigned in Administration.")
      : undefined,
    directorId:
      requiredText(
        input.directorId ?? "",
        "Director (bank payment approval)",
      ) ??
      (input.directorId === input.requesterId
        ? "Choose another Director to approve the bank payment."
        : undefined),
    entries: input.lines.length ? undefined : "Add at least one claim item.",
    confirmed: input.confirmed
      ? undefined
      : "Confirm that the claim and supporting documents are accurate.",
  };

  if (input.claimType === "TECH" && input.context.techExtendedLockedUntil) {
    errors.total = `Tech claims are unavailable until ${input.context.techExtendedLockedUntil}.`;
  } else if (input.lines.length) {
    const total = claimTotal(input.claimType, input.lines);
    if (total <= 0) {
      errors.total = "The claim total must be greater than RM0.00.";
    } else {
      const limit = claimLimit(input, input.context);
      if (limit !== null && total > limit) {
        errors.total = `The claim exceeds the available RM${limit.toFixed(2)} policy limit.`;
      }
    }
  }

  return errors;
}

export { hasValidationErrors };
