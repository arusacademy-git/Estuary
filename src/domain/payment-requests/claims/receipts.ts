import { validHttpUrl } from "@/domain/validation/common-validation";
import type { ClaimLine, ClaimReceipt } from "./types";

export const CLAIM_RECEIPT_SLOTS = [1, 2] as const;
export type ClaimReceiptSlot = (typeof CLAIM_RECEIPT_SLOTS)[number];

export function emptyClaimReceipt(): ClaimReceipt {
  return { receiptFileName: "", receiptMimeType: "", receiptFileSize: 0 };
}

export function claimReceiptFileKey(lineId: string, slot: ClaimReceiptSlot) {
  return slot === 1 ? lineId : lineId + ":additional";
}

export function claimReceipts(line: ClaimLine): ClaimReceipt[] {
  return [line, line.additionalReceipt].filter(
    (receipt): receipt is ClaimReceipt => Boolean(
      receipt && (receipt.receiptDocumentId || receipt.receiptLink?.trim() ||
        (receipt.receiptFileName && receipt.receiptFileSize > 0)),
    ),
  );
}

export function claimReceiptLinks(line: ClaimLine, viewerId: string) {
  return claimReceipts(line).flatMap((receipt) => {
    const link = receipt.receiptLink?.trim();
    const href = receipt.receiptDocumentId
      ? "/api/v1/payment-requests/claims/documents/" + encodeURIComponent(receipt.receiptDocumentId) + "?userId=" + encodeURIComponent(viewerId)
      : link && !validHttpUrl(link, "Supporting document link") ? link : undefined;
    if (!href) return [];
    return [{ ...receipt, href, name: receipt.receiptFileName || "Supporting document link" }];
  });
}
