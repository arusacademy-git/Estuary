"use client";
import { InvoicePaymentRecordDetail } from "@/features/payment-records/components/invoice-payment/invoice-payment-record-detail";
export function InvoicePaymentManagerReview({
  requestId,
}: {
  requestId: string;
}) {
  return <InvoicePaymentRecordDetail requestId={requestId} />;
}