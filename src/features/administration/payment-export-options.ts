export const paymentExportTypes = {
  PAYMENT_VOUCHER: 'Payment Voucher',
  INVOICE_PAYMENT: 'Invoice Payment',
  CASH_ADVANCE: 'Cash Advance',
  TRAVEL_ALLOWANCE: 'Travel Allowance',
  PETTY_CASH_TOPUP: 'Petty Cash',
  CLAIM: 'Claims',
} as const;

export type PaymentExportType = keyof typeof paymentExportTypes;
