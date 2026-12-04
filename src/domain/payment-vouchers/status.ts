export const PAYMENT_VOUCHER_STATUSES = [
  "DRAFT",
  "PENDING_DIRECTOR_APPROVAL",
  "REJECTED",
  "APPROVED_FOR_PAYMENT",
  "FINANCE_PROCESSING",
  "PAYMENT_PROCESSED",
  "APPROVED_IN_BANK",
  "AWAITING_RECIPIENT_SIGNATURE",
  "AWAITING_STAFF_CONFIRMATION",
  "PENDING_FINANCE_VERIFICATION",
  "COMPLETED",
  "INACTIVE",
  "AWAITING_SIGNED_PV_UPLOAD",
  "AWAITING_STAFF_VERIFICATION",
  "AWAITING_SIGNATURE",
] as const;

export type PaymentVoucherStatus = (typeof PAYMENT_VOUCHER_STATUSES)[number];
export type PaymentVoucherStatusTone =
  | "draft"
  | "pending"
  | "rejected"
  | "approved"
  | "processing";

export const PAYMENT_VOUCHER_STATUS_LABELS: Record<
  PaymentVoucherStatus,
  string
> = {
  DRAFT: "Draft",
  PENDING_DIRECTOR_APPROVAL: "Pending Director Approval",
  REJECTED: "Rejected",
  APPROVED_FOR_PAYMENT: "Approved for Payment",
  FINANCE_PROCESSING: "Finance Processing",
  PAYMENT_PROCESSED: "Payment Processed · Waiting for Director",
  APPROVED_IN_BANK: "Approved in Bank · Generate PV",
  AWAITING_RECIPIENT_SIGNATURE: "Awaiting Recipient Signature",
  AWAITING_STAFF_CONFIRMATION: "Awaiting Staff Confirmation",
  PENDING_FINANCE_VERIFICATION: "Pending Finance Verification",
  COMPLETED: "Completed",
  INACTIVE: "Inactive",
  AWAITING_SIGNED_PV_UPLOAD: "Awaiting Signed PV Upload",
  AWAITING_STAFF_VERIFICATION: "Awaiting Staff Verification",
  AWAITING_SIGNATURE: "Awaiting Signature",
};

export const PAYMENT_VOUCHER_STATUS_TONES: Record<
  PaymentVoucherStatus,
  PaymentVoucherStatusTone
> = {
  DRAFT: "draft",
  PENDING_DIRECTOR_APPROVAL: "pending",
  REJECTED: "rejected",
  APPROVED_FOR_PAYMENT: "approved",
  FINANCE_PROCESSING: "processing",
  PAYMENT_PROCESSED: "pending",
  APPROVED_IN_BANK: "approved",
  AWAITING_RECIPIENT_SIGNATURE: "pending",
  AWAITING_STAFF_CONFIRMATION: "pending",
  PENDING_FINANCE_VERIFICATION: "processing",
  COMPLETED: "approved",
  INACTIVE: "draft",
  AWAITING_SIGNED_PV_UPLOAD: "pending",
  AWAITING_STAFF_VERIFICATION: "pending",
  AWAITING_SIGNATURE: "pending",
};

export const getPaymentVoucherStatusLabel = (status: PaymentVoucherStatus) =>
  PAYMENT_VOUCHER_STATUS_LABELS[status];

export const getPaymentVoucherStatusTone = (status: PaymentVoucherStatus) =>
  PAYMENT_VOUCHER_STATUS_TONES[status];
