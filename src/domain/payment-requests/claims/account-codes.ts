import type { ClaimLine, ClaimType } from "./types";

export const CLAIM_INTERNET_COMMUTE_ACCOUNTS = {
  INTERNET: "907-001 STAFF WELFARE - INTERNET",
  COMMUTE: "907-006 COMMUTE CLAIM",
} as const;

const fixedAccounts: Partial<Record<ClaimType, string>> = {
  PD: "907-004 STAFF WELFARE - PD",
  TECH: "907-002 STAFF WELFARE - TECH",
  MEDICAL: "907-003 STAFF WELFARE - MEDICAL",
};

export function applyClaimAccountCode(claimType: ClaimType, line: ClaimLine): ClaimLine {
  const fixedAccount = fixedAccounts[claimType];
  if (fixedAccount) return { ...line, accountType: fixedAccount };
  if (claimType !== "INTERNET_COMMUTE") return line;

  const savedCode = line.accountType?.trim().split(/\s+/)[0];
  const kind = line.internetCommuteKind ?? (
    savedCode === "907-001" ? "INTERNET" :
    savedCode === "907-006" ? "COMMUTE" : undefined
  );
  return {
    ...line,
    internetCommuteKind: kind,
    accountType: kind ? CLAIM_INTERNET_COMMUTE_ACCOUNTS[kind] : "",
  };
}
