import type {
  ClaimLine,
  ClaimPolicyContext,
  ClaimRecord,
  ClaimType,
  CreateClaimInput,
} from "./types";

import { claimReceipts } from "@/domain/payment-requests/claims/receipts";
import { applyClaimAccountCode } from "@/domain/payment-requests/claims/account-codes";

export const ENTITLEMENT_CLAIM_DIRECTOR_EMAIL = "felicia@arusacademy.org.my";

export const INTERNET_COMMUTE_LIMIT = 70;
export const MEDICAL_ANNUAL_LIMIT = 500;
export const PD_LIMIT = 500;
export const TECH_STANDARD_LIMIT = 500;
export const TECH_EXTENDED_LIMIT = 1000;
export const TECH_EXTENDED_LOCK_YEARS = 3;

export type ClaimPolicyRules = {
  medicalAnnualLimit: number;
  pdAnnualLimit: number;
  prorateByEmploymentDate: boolean;
  internetCommuteLimit: number;
  techStandardLimit: number;
  techExtendedLimit: number;
  techExtendedLockYears: number;
};

export const DEFAULT_CLAIM_RULES: ClaimPolicyRules = {
  medicalAnnualLimit: MEDICAL_ANNUAL_LIMIT,
  pdAnnualLimit: PD_LIMIT,
  prorateByEmploymentDate: true,
  internetCommuteLimit: INTERNET_COMMUTE_LIMIT,
  techStandardLimit: TECH_STANDARD_LIMIT,
  techExtendedLimit: TECH_EXTENDED_LIMIT,
  techExtendedLockYears: TECH_EXTENDED_LOCK_YEARS,
};

export function claimUsesProject(claimType: ClaimType) {
  return claimType === "EXPENSE" || claimType === "MILEAGE";
}

export function isClaimManager(
  claim: Pick<CreateClaimInput, "managerApproverId" | "managerApproverIds">,
  userId: string,
) {
  return claim.managerApproverId === userId || Boolean(claim.managerApproverIds?.includes(userId));
}

export function normalizeClaimInput(input: CreateClaimInput): CreateClaimInput {
  if (claimUsesProject(input.claimType)) return input;
  return {
    ...input,
    managerApproverId: undefined,
    managerApproverIds: undefined,
    lines: input.lines.map((line) => ({
      ...applyClaimAccountCode(input.claimType, line),
      division: "",
      projectSubCode: undefined,
    })),
  };
}

export function mileageRate(kilometers: number) {
  if (kilometers <= 0) return 0;
  return kilometers <= 500 ? 0.5 : 0.3;
}

export function claimLineAmount(type: ClaimType, line: ClaimLine) {
  if (type === "MILEAGE")
    return (
      Number(line.kilometers || 0) * mileageRate(Number(line.kilometers || 0))
    );
  return Number(line.amount || 0);
}

export function claimTotal(type: ClaimType, lines: ClaimLine[]) {
  return lines.reduce((sum, line) => sum + claimLineAmount(type, line), 0);
}

export function claimLimit(
  input: Pick<CreateClaimInput, "claimType" | "techExtended">,
  context: ClaimPolicyContext,
) {
  if (input.claimType === "INTERNET_COMMUTE") return context.internetCommuteLimit ?? INTERNET_COMMUTE_LIMIT;
  if (input.claimType === "MEDICAL")
    return Math.max(
      0,
      (context.medicalAnnualEntitlement ?? MEDICAL_ANNUAL_LIMIT) -
      context.medicalUsedThisYear,
    );
  if (input.claimType === "PD")
    return Math.max(
      0,
      (context.pdAnnualEntitlement ?? PD_LIMIT) - (context.pdUsedThisYear ?? 0),
    );
  if (input.claimType === "TECH")
    return input.techExtended
      ? (context.techExtendedLimit ?? TECH_EXTENDED_LIMIT)
      : (context.techStandardLimit ?? TECH_STANDARD_LIMIT);
  return null;
}

function isClaimCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateClaimDates(input: Pick<CreateClaimInput, "claimDate" | "lines">) {
  return !isClaimCalendarDate(input.claimDate) || input.lines.some((line) => !isClaimCalendarDate(line.expenseDate))
    ? "Enter a valid calendar date for the Claim and every claim item." : "";
}

export function validateClaimInput(
  input: CreateClaimInput,
  context: ClaimPolicyContext,
  options: { legacyApproval?: boolean } = {},
) {
  if (!input.requesterContact.trim() || !input.claimDate)
    return "Complete the claim date and contact information.";
  const dateError = validateClaimDates(input);
  if (dateError) return dateError;
  if (
    claimUsesProject(input.claimType) &&
    !options.legacyApproval &&
    !(input.managerApproverIds?.length || input.managerApproverId?.trim())
  )
    return "Choose the Manager to notify about this Claim.";
  if (!input.directorApproverId?.trim())
    return "Choose the Director who will approve the bank payment.";
  if (input.directorApproverId === input.requesterId)
    return "Choose another Director to approve the bank payment.";
  if (!input.lines.length) return "Add at least one claim item.";
  if (input.claimType === "TECH" && context.techExtendedLockedUntil) {
    const extendedLimit = context.techExtendedLimit ?? TECH_EXTENDED_LIMIT;
    return `Tech claims are unavailable until ${formatDate(context.techExtendedLockedUntil)} because the RM${extendedLimit.toFixed(2)} option was previously used.`;
  }

  if (input.lines.some((line) => !line.accountType?.trim()))
    return input.claimType === "INTERNET_COMMUTE"
      ? "Choose Internet or Commute for every claim entry."
      : "Choose an account code for every claim entry.";
  if (
    claimUsesProject(input.claimType) &&
    !options.legacyApproval &&
    input.lines.some((line) => !line.division?.trim())
  )
    return "Choose a Project Name for every claim entry so its assigned Manager can be identified.";

  const incomplete = input.lines.some((line) => {
    if (!line.expenseDate || !line.details.trim()) return true;
    if (input.claimType === "MILEAGE") {
      return (
        !line.division.trim() ||
        !line.from.trim() ||
        !line.to.trim() ||
        Number(line.kilometers) <= 0 ||
        (!options.legacyApproval && claimReceipts(line).length === 0)
      );
    }
    const hasReceipt = claimReceipts(line).length > 0;
    if (!line.supplier.trim() || !hasReceipt || Number(line.amount) <= 0)
      return true;
    if (input.claimType === "EXPENSE") return !line.division.trim();
    return false;
  });
  if (incomplete)
    return input.claimType === "MILEAGE"
      ? "Complete every trip, including its Project Name, route, positive distance and map or distance proof."
      : "Complete every claim item, provide its receipt link or upload, and enter a positive amount.";

  const total = claimTotal(input.claimType, input.lines);
  if (total <= 0) return "The claim total must be greater than RM0.00.";
  const limit = claimLimit(input, context);
  if (limit !== null && total > limit) {
    if (input.claimType === "MEDICAL")
      return `This claim exceeds the remaining annual medical balance of RM${limit.toFixed(2)}.`;
    return `This claim exceeds the RM${limit.toFixed(2)} ${input.claimType === "TECH" && input.techExtended ? "extended " : ""}limit.`;
  }
  return "";
}

export function claimPolicyContext(
  records: ClaimRecord[],
  requesterId: string,
  claimDate: string,
  joinedAt?: string,
  policy: ClaimPolicyRules = DEFAULT_CLAIM_RULES,
): ClaimPolicyContext {
  const year = Number(claimDate.slice(0, 4));
  const medicalUsedThisYear = records
    .filter(
      (record) =>
        record.requesterId === requesterId &&
        record.claimType === "MEDICAL" &&
        Number(record.claimDate.slice(0, 4)) === year,
    )
    .reduce((sum, record) => sum + record.totalAmount, 0);
  const pdUsedThisYear = records
    .filter(
      (record) =>
        record.requesterId === requesterId &&
        record.claimType === "PD" &&
        Number(record.claimDate.slice(0, 4)) === year,
    )
    .reduce((sum, record) => sum + record.totalAmount, 0);
  const medicalAnnualEntitlement = joinedAt && policy.prorateByEmploymentDate
    ? proratedAnnualEntitlement(policy.medicalAnnualLimit, joinedAt, claimDate)
    : policy.medicalAnnualLimit;
  const pdAnnualEntitlement = joinedAt && policy.prorateByEmploymentDate
    ? proratedAnnualEntitlement(policy.pdAnnualLimit, joinedAt, claimDate)
    : policy.pdAnnualLimit;

  const latestExtendedTech = records
    .filter(
      (record) =>
        record.requesterId === requesterId &&
        record.claimType === "TECH" &&
        record.techExtended,
    )
    .sort((a, b) => b.claimDate.localeCompare(a.claimDate))[0];
  let techExtendedLockedUntil: string | undefined;
  if (latestExtendedTech) {
    const lockDate = new Date(`${latestExtendedTech.claimDate}T12:00:00`);
    lockDate.setFullYear(lockDate.getFullYear() + policy.techExtendedLockYears);
    const candidate = lockDate.toISOString().slice(0, 10);
    if (candidate > claimDate) techExtendedLockedUntil = candidate;
  }
  return {
    medicalUsedThisYear,
    pdUsedThisYear,
    medicalAnnualEntitlement,
    pdAnnualEntitlement,
    techExtendedLockedUntil,
    internetCommuteLimit: policy.internetCommuteLimit,
    techStandardLimit: policy.techStandardLimit,
    techExtendedLimit: policy.techExtendedLimit,
  };
}

export function proratedAnnualEntitlement(
  annualAmount: number,
  joinedAt: string,
  asOf: string,
) {
  const joined = new Date(`${joinedAt}T12:00:00`);
  const current = new Date(`${asOf}T12:00:00`);
  if (joined.getFullYear() < current.getFullYear()) return annualAmount;
  if (joined.getFullYear() > current.getFullYear()) return 0;
  if (joined > current) return 0;
  const eligibleMonths = Math.max(0, 12 - joined.getMonth());
  return Number(((annualAmount * eligibleMonths) / 12).toFixed(2));
}

export function normalizeTechAllowance(input: CreateClaimInput) {
  return {
    ...input,
    techExtended:
      input.claimType === "TECH" &&
      claimTotal(input.claimType, input.lines) > TECH_STANDARD_LIMIT,
  };
}

/** Claims now bypass Manager approval; retained for old screens during route cleanup. */
export function requiresTechManagerApproval(
  _input: Pick<CreateClaimInput, "claimType" | "techExtended">,
) {
  void _input;
  return false;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-MY", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}
