"use client";
import { PettyCashDetail } from "../staff/petty-cash-detail";
export function PettyCashManagerReview({ requestId }: { requestId: string }) {
  return <PettyCashDetail requestId={requestId} showRoleAction />;
}
