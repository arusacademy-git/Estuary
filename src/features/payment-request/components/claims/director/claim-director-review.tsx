"use client";
import { ClaimRecordDetail } from "@/features/payment-records/components/claims/claim-record-detail";
export function ClaimDirectorReview({ requestId }: { requestId: string }) {
  return <ClaimRecordDetail requestId={requestId} />;
}