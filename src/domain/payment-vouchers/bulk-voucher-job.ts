export const bulkVoucherLimit = 100;

export type BulkVoucherResult = {
  id: string;
  status: "PENDING" | "RUNNING" | "COMPLETE" | "FAILED";
  canResume: boolean;
  items: {
    number: number;
    recipientName: string;
    voucherId?: string;
    voucherNumber?: string;
    error?: string;
    details?: {
      pvDate: string;
      purpose: string;
      division: string;
      projectSubCode?: string;
      directorId: string;
      amount: number;
    };
  }[];
};

export function bulkVoucherSheetKey(value: string) {
  const url = new URL(value);
  const match = /^\/spreadsheets\/d\/([a-zA-Z0-9_-]+)(?:\/|$)/.exec(url.pathname);
  const gid = url.searchParams.get("gid") ?? new URLSearchParams(url.hash.slice(1)).get("gid");
  if (url.origin !== "https://docs.google.com" || !match || !gid || !/^\d+$/.test(gid))
    throw new Error("Copy the exact Google Sheets tab link, including its gid.");
  return `${match[1]}:${gid}`;
}
