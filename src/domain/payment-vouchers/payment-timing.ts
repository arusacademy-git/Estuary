export const PV_PAYMENT_BUSINESS_HOURS = 24;

// Malaysia time; same Mon-Fri 09:00-17:00 window as payment progress.
export function paymentVoucherProofDueAt(submittedAt: string | Date, holidays: readonly string[] = []) {
  const cursor = new Date(new Date(submittedAt).getTime() + 8 * 60 * 60 * 1000);
  if (Number.isNaN(cursor.getTime())) throw new Error('A valid submission timestamp is required.');
  let remaining = PV_PAYMENT_BUSINESS_HOURS * 60 * 60 * 1000;
  while (remaining > 0) {
    if ([0, 6].includes(cursor.getUTCDay()) || holidays.includes(cursor.toISOString().slice(0, 10)) || cursor.getUTCHours() >= 17) {
      cursor.setUTCDate(cursor.getUTCDate() + 1); cursor.setUTCHours(9, 0, 0, 0); continue;
    }
    if (cursor.getUTCHours() < 9) cursor.setUTCHours(9, 0, 0, 0);
    const end = new Date(cursor); end.setUTCHours(17, 0, 0, 0);
    const used = Math.min(remaining, end.getTime() - cursor.getTime());
    cursor.setTime(cursor.getTime() + used); remaining -= used;
  }
  return new Date(cursor.getTime() - 8 * 60 * 60 * 1000).toISOString();
}
