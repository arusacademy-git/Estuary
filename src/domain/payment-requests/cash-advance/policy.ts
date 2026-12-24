import type {
  CashAdvanceExpense,
  CashAdvanceParticipant,
  CashAdvanceRequestLine,
} from "./types";

export const CASH_ADVANCE_MINIMUM = 300;
export const CASH_ADVANCE_RECONCILIATION_DAYS = 30;

export function cashAdvanceReconciliationDueAt(paymentMadeAt: string) {
  const due = new Date(paymentMadeAt);
  if (Number.isNaN(due.getTime()))
    throw new Error("A valid payment timestamp is required.");
  due.setUTCDate(due.getUTCDate() + CASH_ADVANCE_RECONCILIATION_DAYS);
  return due.toISOString();
}

export function cashAdvanceRequestedTotal(lines: CashAdvanceRequestLine[]) {
  return lines.reduce((total, line) => total + Number(line.amount || 0), 0);
}

export function cashAdvanceExpenseTotal(expenses: CashAdvanceExpense[]) {
  return expenses.reduce(
    (total, expense) => total + Number(expense.amount || 0),
    0,
  );
}

export function cashAdvanceParticipantTotal(
  participants: CashAdvanceParticipant[],
) {
  return participants.reduce(
    (total, participant) => total + Number(participant.amount || 0),
    0,
  );
}

export function cashAdvanceBalance(advanceAmount: number, totalSpent: number) {
  return Number((advanceAmount - totalSpent).toFixed(2));
}

export function cashAdvanceOutcome(balance: number) {
  if (balance > 0) return "UNDERSPEND" as const;
  if (balance < 0) return "OVERSPEND" as const;
  return "EXACT" as const;
}

export function addCalendarDays(dateValue: string, days: number) {
  const date = new Date(`${dateValue}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function validateCashAdvanceRequest(lines: CashAdvanceRequestLine[]) {
  if (!lines.length) return "Add at least one requested expense.";
  if (
    lines.some(
      (line) =>
        !line.description.trim() || !line.purpose.trim() || line.amount <= 0,
    )
  ) {
    return "Complete the description, purpose and amount for every expense.";
  }
  if (cashAdvanceRequestedTotal(lines) < CASH_ADVANCE_MINIMUM) {
    return `Cash Advance requests must be at least RM ${CASH_ADVANCE_MINIMUM.toFixed(2)}.`;
  }
  return null;
}

/** Acknowledgement never controls the required approval/payment stages. */
export function canAcknowledgeCashAdvance(status: string) {
  return [
    "PENDING_MANAGER_APPROVAL",
    "PENDING_DIRECTOR_APPROVAL",
    "PENDING_FINANCE_PROCESSING",
    "PAYMENT_PROCESSED",
    "APPROVED_IN_BANK",
    "TRANSACTION_PROOF_UPLOADED",
    "PENDING_RECONCILIATION",
    "PENDING_FINANCE_RECONCILIATION",
    "RETURNED_TO_STAFF",
  ].includes(status);
}

/** Missing snapshots retain the previous Manager-OFF routing. */
export function cashAdvanceWorkflow(record?: { workflow?: unknown }) {
  const saved = record?.workflow;
  if (saved === undefined)
    return {
      version: 1 as const,
      managerApprovalEnabled: false,
      directorApprovalEnabled: true as const,
    };
  if (!saved || typeof saved !== "object" || Array.isArray(saved))
    throw new Error("The saved Cash Advance workflow is invalid.");
  const value = saved as Record<string, unknown>;
  if (
    value.version !== 1 ||
    typeof value.managerApprovalEnabled !== "boolean" ||
    value.directorApprovalEnabled !== true
  )
    throw new Error("The saved Cash Advance workflow is invalid.");
  return {
    version: 1 as const,
    managerApprovalEnabled: value.managerApprovalEnabled,
    directorApprovalEnabled: true as const,
  };
}
export function cashAdvanceCanReview(
  record: { status: string; workflow?: unknown },
  role: "manager" | "director",
) {
  const workflow = cashAdvanceWorkflow(record);
  return role === "manager"
    ? workflow.managerApprovalEnabled &&
    record.status === "PENDING_MANAGER_APPROVAL"
    : record.status === "PENDING_DIRECTOR_APPROVAL";
}
export function cashAdvanceRequestRejected(record: {
  status: string;
  returnedStage?: string;
}) {
  return (
    record.status === "REJECTED" ||
    (record.status === "RETURNED_TO_STAFF" &&
      record.returnedStage !== "RECONCILIATION")
  );
}
export function assertCashAdvanceDifferentActor(
  requesterId: string,
  actorId: string,
  role: string,
) {
  if (requesterId === actorId)
    throw new Error(
      `Another ${role} must handle this Cash Advance; you cannot review or process your own request.`,
    );
}
export function cashAdvanceRequesterRole(
  identity: {
    primaryRole: "staff" | "manager" | "director" | "finance";
    roles: string[];
    isProjectManager: boolean;
  },
  requested?: "staff" | "manager" | "director" | "finance",
) {
  const role = requested ?? identity.primaryRole;
  if (
    role === "staff" ||
    (role === "manager" && identity.isProjectManager) ||
    (role === "director" && identity.roles.includes("DIRECTOR")) ||
    (role === "finance" && identity.roles.includes("FINANCE_ADMIN"))
  )
    return role;
  throw new Error("This request workspace is not available to your account.");
}

/** Reconciliation inherits the approved request's project snapshot, not today's directory. */
export function cashAdvanceReconciliationExpenses(
  request: { projectName: string; projectSubCode?: string },
  expenses: CashAdvanceExpense[],
): CashAdvanceExpense[] {
  return expenses.map((expense) => ({
    ...expense,
    division: request.projectName,
    projectSubCode: request.projectSubCode || undefined,
  }));
}
