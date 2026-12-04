import type { PaymentVoucherStatus } from "./status";

const allowedTransitions: Record<PaymentVoucherStatus, PaymentVoucherStatus[]> =
{
  DRAFT: ["PENDING_DIRECTOR_APPROVAL"],
  PENDING_DIRECTOR_APPROVAL: ["REJECTED", "APPROVED_FOR_PAYMENT"],
  REJECTED: ["PENDING_DIRECTOR_APPROVAL"],
  APPROVED_FOR_PAYMENT: ["FINANCE_PROCESSING", "INACTIVE"],
  FINANCE_PROCESSING: ["PAYMENT_PROCESSED", "INACTIVE"],
  PAYMENT_PROCESSED: ["APPROVED_IN_BANK", "FINANCE_PROCESSING", "INACTIVE"],
  APPROVED_IN_BANK: ["AWAITING_RECIPIENT_SIGNATURE", "INACTIVE"],
  AWAITING_RECIPIENT_SIGNATURE: ["AWAITING_STAFF_CONFIRMATION", "INACTIVE"],
  AWAITING_STAFF_CONFIRMATION: [
    "PENDING_FINANCE_VERIFICATION",
    "AWAITING_RECIPIENT_SIGNATURE",
    "INACTIVE",
  ],
  PENDING_FINANCE_VERIFICATION: [
    "COMPLETED",
    "AWAITING_RECIPIENT_SIGNATURE",
    "INACTIVE",
  ],
  COMPLETED: [],
  INACTIVE: [],
  AWAITING_SIGNED_PV_UPLOAD: [
    "PENDING_FINANCE_VERIFICATION",
    "AWAITING_STAFF_CONFIRMATION",
    "INACTIVE",
  ],
  AWAITING_STAFF_VERIFICATION: ["AWAITING_SIGNATURE", "INACTIVE"],
  AWAITING_SIGNATURE: ["COMPLETED", "INACTIVE"],
};

export function canTransitionPaymentVoucher(
  currentStatus: PaymentVoucherStatus,
  nextStatus: PaymentVoucherStatus,
) {
  return allowedTransitions[currentStatus].includes(nextStatus);
}

export function assertPaymentVoucherTransition(
  currentStatus: PaymentVoucherStatus,
  nextStatus: PaymentVoucherStatus,
) {
  if (!canTransitionPaymentVoucher(currentStatus, nextStatus)) {
    throw new Error(
      `Payment Voucher cannot move from ${currentStatus} to ${nextStatus}.`,
    );
  }
}
