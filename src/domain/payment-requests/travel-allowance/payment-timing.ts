import { CLAIM_PUBLIC_HOLIDAYS, claimCalendarCovered } from '@/domain/payment-requests/claims/payment-calendar';

export function travelAllowancePaymentTarget(travelDates: readonly string[], holidays: readonly string[] = CLAIM_PUBLIC_HOLIDAYS) {
  if (!travelDates.length) throw new Error('At least one travel date is required.');
  for (const value of travelDates) {
    const parsed = new Date(`${value}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new Error('A valid travel date is required.');
  }
  const firstTravelDate = [...travelDates].sort()[0];
  const date = new Date(`${firstTravelDate}T00:00:00Z`);
  const blocked = new Set(holidays);
  do { date.setUTCDate(date.getUTCDate() - 1); }
  while ([0, 6].includes(date.getUTCDay()) || blocked.has(date.toISOString().slice(0, 10)));
  const dueDate = date.toISOString().slice(0, 10);
  return {
    firstTravelDate,
    dueDate,
    dueAt: `${dueDate}T17:00:00+08:00`,
    calendarCovered: claimCalendarCovered(firstTravelDate) && claimCalendarCovered(dueDate),
  };
}
