import type { PettyCashRecord } from "@/domain/payment-requests/petty-cash/types";

export function pettyCashSupportingDocumentUrl(id: string) {
  return "/api/v1/payment-requests/petty-cash/" + encodeURIComponent(id) + "/supporting-document";
}

export function PettyCashSupportingDocumentLink({ record }: { record: PettyCashRecord }) {
  if (!record.supportingDocument) return null;
  return (
    <a href={pettyCashSupportingDocumentUrl(record.id)} target="_blank" rel="noreferrer">
      {record.supportingDocument.fileName}
    </a>
  );
}
