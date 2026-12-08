export const PV_PAYMENT_HOURS = 24;
/** @deprecated Kept for older consumers; these are elapsed, not business, hours. */
export const PV_PAYMENT_BUSINESS_HOURS = PV_PAYMENT_HOURS;

export function addCalendarHours(value: string | Date, hours: number) {
  const start = new Date(value);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(hours) || hours < 0)
    throw new Error("A valid timestamp and nonnegative hours are required.");
  const due = new Date(start.getTime() + hours * 60 * 60 * 1000);
  if (!Number.isFinite(due.getTime()))
    throw new Error("The deadline is outside the supported date range.");
  return due.toISOString();
}

export function paymentVoucherProofDueAt(submittedAt: string | Date) {
  return addCalendarHours(submittedAt, PV_PAYMENT_HOURS);
}

/** Calendar date in Malaysia; date-only input is validated without a timezone shift. */
export function paymentDateKey(value: string | Date): string {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parsed = new Date(value + "T00:00:00Z");
    if (
      !Number.isNaN(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    )
      return value;
    throw new Error("A valid calendar date is required.");
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime()))
    throw new Error("A valid timestamp is required.");
  return new Date(date.getTime() + 8 * 3600000).toISOString().slice(0, 10);
}
