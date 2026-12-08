import { addCalendarHours } from "@/domain/payment-vouchers/payment-timing";
import type { CreatePettyCashInput, PettyCashRequestLine } from "./types";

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
  if (
    input.requesterRole === "staff" &&
    (!input.managerApproverId || !input.directorApproverId)
  ) {
    return "Select the Manager reviewer and Director previewer.";
  }
  if (input.requesterRole === "manager" && !input.directorApproverId) {
    return "Select the Director previewer.";
  }
  if (input.requesterRole === "director" && !input.directorApproverId) {
    return "The Director requester could not be identified.";
  }
  if (input.requesterRole === "finance") {
    if (!input.financeReviewerId || !input.financeReviewerRole) {
      return "Select another Finance user, Manager or Director to preview this request.";
    }
    if (input.financeReviewerId === input.requesterId) {
      return "A Finance requester cannot preview their own Petty Cash request.";
    }
  }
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
