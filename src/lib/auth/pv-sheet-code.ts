import { decode, encode } from "next-auth/jwt";

import { canSubmitBulkVouchers, type BulkVoucherActor } from "@/data/payment-vouchers/bulk-voucher-job";

export type PvSheetCodePurpose = "options" | "transfer";
const secret = () => process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;

export async function issuePvSheetCode(actor: BulkVoucherActor, purpose: PvSheetCodePurpose) {
  const key = secret();
  if (!key) return null;
  const salt = `estuary-pv-sheet-${purpose}`;
  return encode({
    token: { sub: actor.userId, organizationId: actor.organizationId, purpose: salt },
    secret: key, salt, maxAge: 300,
  });
}

export async function readPvSheetCode(request: Request, purpose: PvSheetCodePurpose) {
  const code = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  const key = secret();
  const salt = `estuary-pv-sheet-${purpose}`;
  if (!code || code.length >= 4096 || !key) return null;
  const token = await decode({ token: code, secret: key, salt }).catch(() => null);
  if (token?.purpose !== salt || typeof token.sub !== "string" || typeof token.organizationId !== "string") return null;
  return { userId: token.sub, organizationId: token.organizationId };
}

export async function authorizedPvSheetTransfer(request: Request) {
  const actor = await readPvSheetCode(request, "transfer");
  return actor && await canSubmitBulkVouchers(actor) ? actor : null;
}
