import { paymentDateKey } from "@/domain/payment-vouchers/payment-timing";

// Runs stay on their calendar dates, including weekends and public holidays.
// February uses its last day instead of a nonexistent 30th. Cutoff remains 17:00 MYT.
export function nextClaimPaymentRun(value: string | Date) {
  const key = paymentDateKey(value);
  const [year, month] = key.split("-").map(Number);
  const reference =
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(key + "T00:00:00+08:00").getTime()
      : new Date(value).getTime();
  for (let offset = 0; offset <= 2; offset += 1) {
    const base = new Date(Date.UTC(year, month - 1 + offset, 1));
    const last = new Date(
      Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0),
    ).getUTCDate();
    for (const day of [15, Math.min(30, last)]) {
      const date = new Date(
        Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), day),
      )
        .toISOString()
        .slice(0, 10);
      const run = date + "T17:00:00+08:00";
      if (Date.parse(run) >= reference) return run;
    }
  }
  throw new Error("A payment run could not be calculated.");
}

export function isClaimPaymentRunDate(value: string) {
  try {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    paymentDateKey(value);
    const [year, month, day] = value.split("-").map(Number);
    const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return day === 15 || day === Math.min(30, last);
  } catch {
    return false;
  }
}
