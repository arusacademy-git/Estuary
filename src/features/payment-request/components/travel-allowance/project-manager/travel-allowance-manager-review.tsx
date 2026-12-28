"use client";
import { TravelAllowanceRecordDetail } from "@/features/payment-records/components/travel-allowance/travel-allowance-record-detail";
export function TravelAllowanceManagerReview({
  requestId,
}: {
  requestId: string;
}) {
  return <TravelAllowanceRecordDetail requestId={requestId} />;
}