import type { InvoicePaymentRequestRecord } from "@/domain/payment-requests/invoice-payment/types";
import { type BetaAccount } from "@/lib/auth/beta-accounts";

export function notifyManagerInvoicePaymentSubmitted(
  request: InvoicePaymentRequestRecord,
  staff: BetaAccount,
) {
  // Persisted atomically by the Invoice repository; retained for existing callers.
  void request;
  void staff;
}
export function notifyDirectorInvoicePaymentApprovedByManager(
  request: InvoicePaymentRequestRecord,
  manager: BetaAccount,
) {
  // Persisted atomically by the Invoice repository; retained for existing callers.
  void request;
  void manager;
}

export function notifyFinanceInvoicePaymentApprovedByDirector(
  request: InvoicePaymentRequestRecord,
  director: BetaAccount,
) {
  // Persisted atomically by the Invoice repository; retained for existing callers.
  void request;
  void director;
}

export function notifyStaffInvoicePaymentReturned(
  request: InvoicePaymentRequestRecord,
  actor: BetaAccount,
  stage: "Manager" | "Director" | "Finance",
) {
  // Persisted atomically by the Invoice repository; retained for existing callers.
  void request;
  void actor;
  void stage;
}

export function notifyStaffInvoicePaymentCompleted(
  request: InvoicePaymentRequestRecord,
  finance: BetaAccount,
) {
  // Persisted atomically by the Invoice repository; retained for existing callers.
  void request;
  void finance;
}
