import type {
  CreateInvoicePaymentRequestInput,
  PaymentRequestStatus,
  InvoiceWorkflowSnapshot,
} from "./types";

// Defaults for legacy requests and new Invoice snapshots. Manager approval for NEW
// submissions comes from the organization Admin setting, never a request body.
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
// Missing snapshots mean the previous Manager-OFF behavior. Current Admin settings
// are deliberately never consulted while reading or acting on an existing request.
export function invoiceWorkflow(record?: {
  workflow?: unknown;
}): InvoiceWorkflowSnapshot {
  const saved = record?.workflow;
  if (saved === undefined)
    return {
      version: 1,
      managerApprovalEnabled: false,
      directorApprovalEnabled: true,
      completeOnProofUpload: true,
    };
  if (!saved || typeof saved !== "object" || Array.isArray(saved))
    throw new Error("The saved Invoice workflow is invalid.");
  const value = saved as Record<string, unknown>;
  if (
    value.version !== 1 ||
    typeof value.managerApprovalEnabled !== "boolean" ||
    typeof value.directorApprovalEnabled !== "boolean" ||
    typeof value.completeOnProofUpload !== "boolean"
  )
    throw new Error("The saved Invoice workflow is invalid.");
  return {
    version: 1,
    managerApprovalEnabled: value.managerApprovalEnabled,
    directorApprovalEnabled: value.directorApprovalEnabled,
    completeOnProofUpload: value.completeOnProofUpload,
  };
}
export function invoiceStatus(
  status: string,
  workflow: InvoiceWorkflowSnapshot = invoiceWorkflow(),
): PaymentRequestStatus {
  if (invoiceIsRejected(status)) return "REJECTED";
  if (["PENDING_MANAGER_REVIEW", "PENDING_MANAGER_APPROVAL"].includes(status))
    return workflow.managerApprovalEnabled
      ? "PENDING_MANAGER_REVIEW"
      : workflow.directorApprovalEnabled
        ? "PENDING_DIRECTOR_REVIEW"
        : "PENDING_FINANCE_REVIEW";
  if (status === "PENDING_DIRECTOR_APPROVAL") return "PENDING_DIRECTOR_REVIEW";
  return status as PaymentRequestStatus;
}
export function invoiceInitialState(
  workflow: InvoiceWorkflowSnapshot = invoiceWorkflow(),
): PaymentRequestStatus {
  return workflow.managerApprovalEnabled
    ? "PENDING_MANAGER_REVIEW"
    : workflow.directorApprovalEnabled
      ? "PENDING_DIRECTOR_REVIEW"
      : "PENDING_FINANCE_REVIEW";
}
export function invoiceCanReview(
  status: string,
  role: "manager" | "director",
  workflow: InvoiceWorkflowSnapshot = invoiceWorkflow(),
) {
  return role === "manager"
    ? workflow.managerApprovalEnabled &&
        invoiceStatus(status, workflow) === "PENDING_MANAGER_REVIEW"
    : workflow.directorApprovalEnabled &&
        invoiceStatus(status, workflow) === "PENDING_DIRECTOR_REVIEW";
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
