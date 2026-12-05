import type {
  CreatePettyCashInput,
  PettyCashFinanceInput,
  PettyCashLedgerSummary,
  PettyCashLocation,
  PettyCashReconciliationInput,
  PettyCashRecord,
  PettyCashRole,
} from '@/domain/payment-requests/petty-cash/types';

type Envelope<T> = { data?: T; message?: string };

const BASE_PATH = '/api/v1/payment-requests/petty-cash';
const JSON_HEADERS = { 'Content-Type': 'application/json' };

async function read<T>(response: Response) {
  const body = (await response.json().catch(() => null)) as Envelope<T> | null;
  if (!response.ok) {
    throw new Error(body?.message ?? `Petty Cash request failed (${response.status}).`);
  }
  if (!body || body.data === undefined) {
    throw new Error('The Petty Cash API returned no data.');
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
  return read<PettyCashRecord>(await jsonRequest(itemPath(id, route), 'POST', body));
}

export async function createPettyCashRequest(input: CreatePettyCashInput) {
  return read<PettyCashRecord>(await jsonRequest(BASE_PATH, 'POST', input));
}

export async function fetchPettyCashRequests(scope: {
  role: PettyCashRole;
  userId: string;
  month?: string;
  includeAll?: boolean;
}) {
  const query = new URLSearchParams({ role: scope.role, userId: scope.userId });
  if (scope.month) query.set('month', scope.month);
  if (scope.includeAll) query.set('includeAll', '1');
  return read<PettyCashRecord[]>(await request(`${BASE_PATH}?${query}`, { cache: 'no-store' }));
}

export async function fetchPettyCashRequest(id: string) {
  return read<PettyCashRecord>(await request(itemPath(id), { cache: 'no-store' }));
}

export const approvePettyCashByManager = (id: string, managerId: string) =>
  action(id, 'manager-approve', { managerId });

export const returnPettyCashByManager = (id: string, managerId: string, reason: string) =>
  action(id, 'manager-return', { managerId, reason });

export const approvePettyCashByDirector = (id: string, directorId: string) =>
  action(id, 'director-approve', { directorId });

export const reviewPettyCashByFinancePeer = (id: string, reviewerId: string) =>
  action(id, 'finance-review', { reviewerId });

export const returnPettyCashByDirector = (id: string, directorId: string, reason: string) =>
  action(id, 'director-return', { directorId, reason });

export const returnPettyCashByFinance = (id: string, financeId: string, reason: string) =>
  action(id, 'finance-return', { financeId, reason });

export const verifyPettyCashByFinance = (id: string, input: PettyCashFinanceInput) =>
  action(id, 'finance-verify', input);

export const markPettyCashPaid = (id: string, financeId: string) =>
  action(id, 'mark-paid', { financeId });

export const decidePettyCashInBank = (
  id: string,
  directorId: string,
  decision: 'APPROVED_IN_BANK' | 'RETURN_TO_FINANCE',
  reason?: string,
) => action(id, 'bank-decision', { directorId, decision, reason });

export const submitPettyCashReconciliation = (id: string, input: PettyCashReconciliationInput) =>
  action(id, 'reconciliation', input);

export const verifyPettyCashReconciliation = (id: string, financeId: string) =>
  action(id, 'finance-reconcile', { financeId });

export const returnPettyCashReconciliation = (id: string, financeId: string, reason: string) =>
  action(id, 'reconciliation-return', { financeId, reason });

export const resubmitPettyCashRequest = (id: string, input: CreatePettyCashInput) =>
  action(id, 'resubmit', input);

export async function fetchPettyCashLedger(input: {
  organizationId: string;
  month: string;
  location?: PettyCashLocation;
}) {
  const query = new URLSearchParams({ organizationId: input.organizationId, month: input.month });
  if (input.location) query.set('location', input.location);
  return read<PettyCashLedgerSummary[]>(
    await request(`${BASE_PATH}/ledger?${query}`, { cache: 'no-store' }),
  );
}