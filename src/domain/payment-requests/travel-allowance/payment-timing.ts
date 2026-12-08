import { paymentDateKey } from "@/domain/payment-vouchers/payment-timing";

export function travelAllowancePaymentTarget(travelDates: readonly string[]) {
  if (!travelDates.length)
    throw new Error("At least one travel date is required.");
  for (const value of travelDates) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value))
      throw new Error("A valid travel date is required.");
    paymentDateKey(value);
  }
  const firstTravelDate = [...travelDates].sort()[0];
  const date = new Date(firstTravelDate + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() - 1);
  const dueDate = date.toISOString().slice(0, 10);
  return { firstTravelDate, dueDate, dueAt: dueDate + "T17:00:00+08:00" };
}
