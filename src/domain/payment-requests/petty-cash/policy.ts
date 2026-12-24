import { addCalendarHours } from "@/domain/payment-vouchers/payment-timing";
import type {
  CreatePettyCashInput,
  PettyCashRequestLine,
  PettyCashRole,
} from "./types";

export const PETTY_CASH_MONTHLY_ALLOCATION = 500;
export const PETTY_CASH_REQUEST_LIMIT = 300;
export const PETTY_CASH_RECONCILIATION_HOURS = 24;

// Receipts are due 24 elapsed hours after cash release, on any calendar day.
export function pettyCashReconciliationDueAt(releasedAt: string) {
  return addCalendarHours(releasedAt, PETTY_CASH_RECONCILIATION_HOURS);
}

export function pettyCashTotal(lines: PettyCashRequestLine[]) {
  return lines.reduce((sum, line) => sum + Number(line.amount || 0), 0);
}

export function validatePettyCashInput(input: CreatePettyCashInput) {
  if (!input.requestDate || !input.requesterContact.trim()) {
    return "Complete the request date and contact number.";
  }
  if (!input.location) return "Select the Petty Cash location.";
  if (!input.managerApproverId || !input.directorApproverId)
    return "Select the assigned Managers and another Director reviewer.";
  if (!input.lines.length) return "Add at least one expense.";

  const incomplete = input.lines.some(
    (line) =>
      !line.details.trim() ||
      !line.accountType.trim() ||
      !line.division.trim() ||
      !Number.isFinite(Number(line.amount)) ||
      Number(line.amount) <= 0,
  );
  if (incomplete)
    return "Complete every planned expense, account, division and positive amount.";

  const total = pettyCashTotal(input.lines);
  if (total <= 0) return "The request total must be greater than RM0.00.";
  if (total >= PETTY_CASH_REQUEST_LIMIT) {
    return "Petty Cash requests must be below RM300.00.";
  }
  return "";
}

export function pettyCashWorkflow(record?: { workflow?: unknown }) {
  const v = record?.workflow;
  if (v === undefined)
    return {
      version: 1 as const,
      managerApprovalEnabled: false,
      directorApprovalEnabled: true as const,
      allManagersRequired: true as const,
    };
  if (!v || typeof v !== "object" || Array.isArray(v))
    throw Error("Invalid saved Petty Cash workflow.");
  const value = v as Record<string, unknown>;
  if (
    value.version !== 1 ||
    typeof value.managerApprovalEnabled !== "boolean" ||
    value.directorApprovalEnabled !== true ||
    value.allManagersRequired !== true
  )
    throw Error("Invalid saved Petty Cash workflow.");
  return {
    version: 1 as const,
    managerApprovalEnabled: value.managerApprovalEnabled,
    directorApprovalEnabled: true as const,
    allManagersRequired: true as const,
  };
}
export function pettyCashCanReview(
  record: {
    status: string;
    workflow?: unknown;
    managerApproverId: string;
    managerApproverIds?: string[];
    managerApprovedByIds?: string[];
  },
  role: "manager" | "director",
  actorId?: string,
) {
  if (role === "director") return record.status === "PENDING_DIRECTOR_APPROVAL";
  return (
    pettyCashWorkflow(record).managerApprovalEnabled &&
    record.status === "PENDING_MANAGER_APPROVAL" &&
    (!actorId ||
      ([
        record.managerApproverId,
        ...(record.managerApproverIds ?? []),
      ].includes(actorId) &&
        !record.managerApprovedByIds?.includes(actorId)))
  );
}
export function assertPettyCashDifferentActor(
  requesterId: string,
  actorId: string,
  role: string,
) {
  if (requesterId === actorId)
    throw Error(
      `Another ${role} must handle this Petty Cash request. You cannot approve or process your own request.`,
    );
}
export function pettyCashRequesterRole(
  identity: {
    primaryRole: PettyCashRole;
    roles: string[];
    isProjectManager: boolean;
  },
  requested?: PettyCashRole,
): PettyCashRole {
  const role = requested ?? identity.primaryRole;
  if (
    role === "staff" ||
    (role === "manager" && identity.isProjectManager) ||
    (role === "director" && identity.roles.includes("DIRECTOR")) ||
    (role === "finance" && identity.roles.includes("FINANCE_ADMIN"))
  )
    return role;
  throw Error("This request workspace is not available to your account.");
}
