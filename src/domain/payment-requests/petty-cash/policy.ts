import type {
  CreatePettyCashInput,
  PettyCashRequestLine,
} from './types';

export const PETTY_CASH_MONTHLY_ALLOCATION = 500;
export const PETTY_CASH_REQUEST_LIMIT = 300;
export const PETTY_CASH_RECONCILIATION_HOURS = 24;

// Same Monday-Friday, 09:00-17:00 business window used by payment progress.
// Use Malaysia time explicitly so server timezone does not change the deadline.
export function pettyCashReconciliationDueAt(releasedAt: string, holidays: readonly string[] = []) {
  const local = new Date(new Date(releasedAt).getTime() + 8 * 60 * 60 * 1000);
  if (Number.isNaN(local.getTime())) throw new Error('A valid cash release timestamp is required.');
  let remaining = PETTY_CASH_RECONCILIATION_HOURS * 60 * 60 * 1000;
  while (remaining > 0) {
    const day = local.getUTCDay();
    const key = local.toISOString().slice(0, 10);
    if (day === 0 || day === 6 || holidays.includes(key) || local.getUTCHours() >= 17) {
      local.setUTCDate(local.getUTCDate() + 1); local.setUTCHours(9, 0, 0, 0); continue;
    }
    if (local.getUTCHours() < 9) local.setUTCHours(9, 0, 0, 0);
    const end = new Date(local); end.setUTCHours(17, 0, 0, 0);
    const used = Math.min(remaining, end.getTime() - local.getTime());
    local.setTime(local.getTime() + used); remaining -= used;
  }
  return new Date(local.getTime() - 8 * 60 * 60 * 1000).toISOString();
}

export function pettyCashTotal(lines: PettyCashRequestLine[]) {
  return lines.reduce((sum, line) => sum + Number(line.amount || 0), 0);
}

export function validatePettyCashInput(input: CreatePettyCashInput) {
  if (!input.requestDate || !input.requesterContact.trim()) {
    return 'Complete the request date and contact number.';
  }
  if (!input.location) return 'Select the Petty Cash location.';
  if (input.requesterRole === 'staff' && (!input.managerApproverId || !input.directorApproverId)) {
    return 'Select the Manager reviewer and Director previewer.';
  }
  if (input.requesterRole === 'manager' && !input.directorApproverId) {
    return 'Select the Director previewer.';
  }
  if (input.requesterRole === 'director' && !input.directorApproverId) {
    return 'The Director requester could not be identified.';
  }
  if (input.requesterRole === 'finance') {
    if (!input.financeReviewerId || !input.financeReviewerRole) {
      return 'Select another Finance user, Manager or Director to preview this request.';
    }
    if (input.financeReviewerId === input.requesterId) {
      return 'A Finance requester cannot preview their own Petty Cash request.';
    }
  }
  if (!input.lines.length) return 'Add at least one expense.';

  const incomplete = input.lines.some((line) =>
    !line.details.trim() ||
    !line.accountType.trim() ||
    !line.division.trim() ||
    !Number.isFinite(Number(line.amount)) ||
    Number(line.amount) <= 0,
  );
  if (incomplete) return 'Complete every planned expense, account, division and positive amount.';

  const total = pettyCashTotal(input.lines);
  if (total <= 0) return 'The request total must be greater than RM0.00.';
  if (total >= PETTY_CASH_REQUEST_LIMIT) {
    return 'Petty Cash requests must be below RM300.00.';
  }
  return '';
}
