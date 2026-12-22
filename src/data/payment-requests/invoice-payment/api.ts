import { INVOICE_REJECTION_MESSAGE } from "@/domain/payment-requests/invoice-payment/workflow";
import type {
  CreateInvoicePaymentRequestInput,
  InvoicePaymentRequestRecord,
  PaymentRequestDocument,
} from "@/domain/payment-requests/invoice-payment/types";

type Envelope<T> = { data?: T; message?: string };

const BASE_PATH = "/api/v1/payment-requests/invoice-payment";
const JSON_HEADERS = { "Content-Type": "application/json" };

async function read<T>(response: Response) {
  const body = (await response.json().catch(() => null)) as Envelope<T> | null;
  if (!response.ok) {
    throw new Error(
      body?.message ?? `Invoice Payment request failed (${response.status}).`,
    );
  }
  if (!body || body.data === undefined) {
    throw new Error("The Invoice Payment API returned no data.");
  }
  return body.data;
}

function request(path: string, init?: RequestInit) {
  return fetch(path, init);
}

function jsonRequest(path: string, method: "POST" | "PATCH", body: unknown) {
  return request(path, {
    method,
    headers: JSON_HEADERS,
    body: JSON.stringify(body),
  });
}

function itemPath(id: string, suffix = "") {
  const encodedId = encodeURIComponent(id);
  return suffix
    ? `${BASE_PATH}/${encodedId}/${suffix}`
    : `${BASE_PATH}/${encodedId}`;
}

export async function createInvoicePayment(
  input: CreateInvoicePaymentRequestInput,
) {
  return read<InvoicePaymentRequestRecord>(
    await jsonRequest(BASE_PATH, "POST", input),
  );
}

export async function resubmitInvoicePayment(
  id: string,
  input: CreateInvoicePaymentRequestInput,
) {
  void id;
  void input;
  throw new Error(INVOICE_REJECTION_MESSAGE);
}

export async function fetchInvoicePayments(scope: {
  role: "staff" | "manager" | "director" | "finance";
  userId: string;
  includeAll?: boolean;
  approvalOnly?: boolean;
}) {
  const query = new URLSearchParams({ role: scope.role, userId: scope.userId });
  if (scope.includeAll) query.set("includeAll", "1");
  if (scope.approvalOnly) query.set("approvalOnly", "1");
  return read<InvoicePaymentRequestRecord[]>(
    await request(`${BASE_PATH}?${query}`, { cache: "no-store" }),
  );
}

export async function fetchInvoicePayment(id: string) {
  return read<InvoicePaymentRequestRecord>(
    await request(itemPath(id), { cache: "no-store" }),
  );
}

async function action(id: string, name: string, body: object) {
  return read<InvoicePaymentRequestRecord>(
    await jsonRequest(itemPath(id, name), "POST", body),
  );
}

export const reviewInvoicePaymentByManager = (id: string, managerId: string) =>
  action(id, "manager-review", { managerId });

export const decideInvoicePaymentInBank = (
  id: string,
  directorId: string,
  decision: "APPROVED_IN_BANK" | "RETURN_TO_FINANCE",
  reason?: string,
) => action(id, "bank-decision", { directorId, decision, reason });

export const returnInvoicePaymentByManager = (
  id: string,
  managerId: string,
  remarks: string,
) => action(id, "manager-return", { managerId, remarks });

export const reviewInvoicePaymentByDirector = (
  id: string,
  directorId: string,
) => action(id, "director-review", { directorId });

export const returnInvoicePaymentByDirector = (
  id: string,
  directorId: string,
  remarks: string,
) => action(id, "director-return", { directorId, remarks });

export const processInvoicePaymentByFinance = (
  id: string,
  financeId: string,
  paymentDate: string,
  paymentReference: string,
) =>
  action(id, "finance-complete", {
    action: "PROCESS_PAYMENT",
    financeId,
    paymentDate,
    paymentReference,
  });

export const uploadInvoicePaymentProofByFinance = (
  id: string,
  financeId: string,
  transactionProof: PaymentRequestDocument,
) =>
  action(id, "finance-complete", {
    action: "UPLOAD_PROOF",
    financeId,
    transactionProof,
  });

export const completeInvoicePaymentByFinance = (
  id: string,
  financeId: string,
) => action(id, "finance-complete", { action: "COMPLETE", financeId });

export const returnInvoicePaymentByFinance = (
  id: string,
  financeId: string,
  remarks: string,
) => action(id, "finance-return", { financeId, remarks });
