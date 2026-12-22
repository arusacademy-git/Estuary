import type {
  CreateInvoicePaymentRequestInput,
  PaymentRequestStatus,
} from "./types";

// Shared by API, persistence and UI. Change stage switches here, never in a request body.
export const INVOICE_WORKFLOW: Readonly<{
  managerApprovalEnabled: boolean;
  directorApprovalEnabled: boolean;
  completeOnProofUpload: boolean;
}> = {
  managerApprovalEnabled: false,
  directorApprovalEnabled: true,
  completeOnProofUpload: true,
};
export const INVOICE_REJECTION_MESSAGE =
  "Rejected requests cannot be edited or resubmitted. Start a new Invoice Payment request if payment is still needed.";
export type InvoiceRequesterRole = NonNullable<
  CreateInvoicePaymentRequestInput["requesterRole"]
>;
export function invoiceRequesterRole(
  identity: {
    primaryRole: InvoiceRequesterRole;
    roles: string[];
    isProjectManager: boolean;
  },
  requested?: InvoiceRequesterRole,
): InvoiceRequesterRole {
  const role = requested ?? identity.primaryRole;
  if (role === "staff") return role;
  if (role === "manager" && identity.isProjectManager) return role;
  if (role === "director" && identity.roles.includes("DIRECTOR")) return role;
  if (role === "finance" && identity.roles.includes("FINANCE_ADMIN"))
    return role;
  throw new Error("This request workspace is not available to your account.");
}
export function invoiceIsRejected(status: string) {
  return ["REJECTED", "PAYMENT_REJECTED", "RETURNED_TO_STAFF"].includes(status);
}
export function invoiceStatus(status: string): PaymentRequestStatus {
  if (invoiceIsRejected(status)) return "REJECTED";
  if (
    ["PENDING_MANAGER_REVIEW", "PENDING_MANAGER_APPROVAL"].includes(status) &&
    !INVOICE_WORKFLOW.managerApprovalEnabled
  )
    return INVOICE_WORKFLOW.directorApprovalEnabled
      ? "PENDING_DIRECTOR_REVIEW"
      : "PENDING_FINANCE_REVIEW";
  if (status === "PENDING_DIRECTOR_APPROVAL") return "PENDING_DIRECTOR_REVIEW";
  return status as PaymentRequestStatus;
}
export function invoiceInitialState(): PaymentRequestStatus {
  return INVOICE_WORKFLOW.managerApprovalEnabled
    ? "PENDING_MANAGER_REVIEW"
    : INVOICE_WORKFLOW.directorApprovalEnabled
      ? "PENDING_DIRECTOR_REVIEW"
      : "PENDING_FINANCE_REVIEW";
}
export function invoiceCanReview(status: string, role: "manager" | "director") {
  return role === "manager"
    ? INVOICE_WORKFLOW.managerApprovalEnabled &&
        status === "PENDING_MANAGER_REVIEW"
    : INVOICE_WORKFLOW.directorApprovalEnabled &&
        invoiceStatus(status) === "PENDING_DIRECTOR_REVIEW";
}
export function invoiceCanProcess(
  record: { staffId: string; status: string },
  actorId: string,
) {
  return (
    actorId !== record.staffId &&
    [
      "PENDING_FINANCE_REVIEW",
      "APPROVED_IN_BANK",
      "TRANSACTION_PROOF_UPLOADED",
    ].includes(record.status)
  );
}
export function assertInvoiceDifferentActor(
  requesterId: string,
  actorId: string,
  role: "Director" | "Finance",
) {
  if (requesterId === actorId)
    throw new Error(
      role === "Director"
        ? "Choose another Director; you cannot approve your own Invoice Payment."
        : "Another Finance user must process this Invoice Payment. Switching to Staff does not allow you to process your own request.",
    );
}
