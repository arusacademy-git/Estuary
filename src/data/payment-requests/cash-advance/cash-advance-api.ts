import type {
  CashAdvanceDocument,
  CashAdvanceReconciliationInput,
  CashAdvanceRecord,
  CashAdvanceRole,
  CreateCashAdvanceInput,
} from '@/domain/payment-requests/cash-advance/types';

type Envelope<T> = {
  data?: T;
  message?: string;
  details?: {
    fieldErrors?: Record<string, string[]>;
    formErrors?: string[];
  };
};

const BASE_PATH = '/api/v1/payment-requests/cash-advance';
const JSON_HEADERS = { 'Content-Type': 'application/json' };

function formatErrorMessage(body: Envelope<unknown> | null, status: number) {
  const fieldMessages = Object.entries(body?.details?.fieldErrors ?? {}).flatMap(
    ([field, messages]) => messages.filter(Boolean).map((message) => `${field}: ${message}`),
  );
  const messages = [...(body?.details?.formErrors ?? []), ...fieldMessages];

  if (messages.length) return messages.join(' ');
  return body?.message ?? `Cash Advance request failed (${status}).`;
}

async function read<T>(response: Response) {
  const body = (await response.json().catch(() => null)) as Envelope<T> | null;
  if (!response.ok) {
    throw new Error(formatErrorMessage(body, response.status));
  }
  if (!body || body.data === undefined) {
    throw new Error('The Cash Advance API returned no data.');
  }
  return body.data;
}

function request(path: string, init?: RequestInit) {
  return fetch(path, init);
}

function jsonRequest(path: string, method: 'POST', body: unknown) {
  return request(path, {
    method,
    headers: JSON_HEADERS,
    body: JSON.stringify(body),
  });
}

function itemPath(id: string, suffix = '') {
  const encodedId = encodeURIComponent(id);
  return suffix ? `${BASE_PATH}/${encodedId}/${suffix}` : `${BASE_PATH}/${encodedId}`;
}

async function action(id: string, route: string, body: unknown) {
  const response = await jsonRequest(itemPath(id, route), 'POST', body);
  return read<CashAdvanceRecord>(response);
}

export async function createCashAdvance(input: CreateCashAdvanceInput) {
  const response = await jsonRequest(BASE_PATH, 'POST', input);
  return read<CashAdvanceRecord>(response);
}

export async function fetchCashAdvances(scope: {
  role: CashAdvanceRole;
  userId: string;
  month?: string;
  includeAll?: boolean;
  approvalOnly?: boolean;
}) {
  const query = new URLSearchParams({ role: scope.role, userId: scope.userId });
  if (scope.month) query.set('month', scope.month);
  if (scope.includeAll) query.set('includeAll', '1');
  if (scope.approvalOnly) query.set('approvalOnly', '1');

  const response = await request(`${BASE_PATH}?${query}`, { cache: 'no-store' });
  return read<CashAdvanceRecord[]>(response);
}

export async function fetchCashAdvance(id: string) {
  const response = await request(itemPath(id), { cache: 'no-store' });
  return read<CashAdvanceRecord>(response);
}

export const approveCashAdvanceByManager = (id: string, managerId: string, signatureKey: string) =>
  action(id, 'manager-approve', { managerId, signatureKey });

export const decideCashAdvanceInBank = (
  id: string,
  directorId: string,
  decision: 'APPROVED_IN_BANK' | 'RETURN_TO_FINANCE',
  reason?: string,
) => action(id, 'bank-decision', { directorId, decision, reason });

export const previewCashAdvanceByManager = (id: string, managerId: string) =>
  action(id, 'manager-preview', { managerId });

export const returnCashAdvanceByManager = (id: string, managerId: string, reason: string) =>
  action(id, 'manager-return', { managerId, reason });

export const approveCashAdvanceByDirector = (
  id: string,
  directorId: string,
  signatureKey: string,
) => action(id, 'director-approve', { directorId, signatureKey });

export const returnCashAdvanceByDirector = (id: string, directorId: string, reason: string) =>
  action(id, 'director-return', { directorId, reason });

export const payCashAdvanceByFinance = (
  id: string,
  financeId: string,
  paymentDate: string,
  paymentReference: string,
  transactionProof?: CashAdvanceDocument,
) =>
  action(id, 'finance-pay', {
    financeId,
    paymentDate,
    paymentReference,
    transactionProof,
  });

export const returnCashAdvanceByFinance = (id: string, financeId: string, reason: string) =>
  action(id, 'finance-return', { financeId, reason });

export const resubmitCashAdvance = (id: string, input: CreateCashAdvanceInput) =>
  action(id, 'resubmit', input);

export const submitCashAdvanceReconciliation = (
  id: string,
  input: CashAdvanceReconciliationInput,
) => action(id, 'reconciliation', input);

export const saveCashAdvanceReconciliationDraft = (
  id: string,
  input: CashAdvanceReconciliationInput,
) => action(id, 'reconciliation-draft', input);

export const returnCashAdvanceReconciliation = (id: string, financeId: string, reason: string) =>
  action(id, 'reconciliation-return', { financeId, reason });

export const completeCashAdvance = (id: string, financeId: string) =>
  action(id, 'complete', { financeId });