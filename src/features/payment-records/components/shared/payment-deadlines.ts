import holidayDates from "@/generated/payment-holidays.json";

/** Payment turnaround dates are evaluated in Malaysia time (UTC+8). */
export const paymentHolidays: readonly string[] = holidayDates;
const MALAYSIA_OFFSET_MS = 8 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

function malaysiaParts(value: string | Date) {
  const date = new Date(new Date(value).getTime() + MALAYSIA_OFFSET_MS);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

function dateKey(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function localEnd(year: number, month: number, day: number) {
  return new Date(Date.UTC(year, month - 1, day, 17) - MALAYSIA_OFFSET_MS);
}

function dateOnly(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() + 1 !== month ||
    parsed.getUTCDate() !== day
  ) return null;
  return parsed;
}

function isBusinessDay(date: Date, holidays: readonly string[]) {
  const day = date.getUTCDay();
  return day !== 0 && day !== 6 &&
    !holidays.includes(dateKey(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()));
}

function businessDayEnd(date: Date) {
  return localEnd(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

/** The following working day ends at 17:00 MYT. */
export function nextBusinessDayEnd(value: string | Date, holidays: readonly string[] = paymentHolidays) {
  const { year, month, day } = malaysiaParts(value);
  const date = new Date(Date.UTC(year, month - 1, day + 1));
  while (!isBusinessDay(date, holidays)) date.setUTCDate(date.getUTCDate() + 1);
  return businessDayEnd(date).toISOString();
}

export function previousBusinessDayEnd(dateValue: string, holidays: readonly string[] = paymentHolidays) {
  const date = dateOnly(dateValue);
  if (!date) return null;
  date.setUTCDate(date.getUTCDate() - 1);
  while (!isBusinessDay(date, holidays)) date.setUTCDate(date.getUTCDate() - 1);
  return businessDayEnd(date).toISOString();
}

export function calendarHoursAfter(value: string | Date, hours: number) {
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? new Date(time + hours * HOUR_MS).toISOString() : null;
}

export function dateEndInMalaysia(dateValue: string) {
  const date = dateOnly(dateValue);
  return date ? businessDayEnd(date).toISOString() : null;
}

export function formatMalaysiaDeadline(value: string) {
  return new Intl.DateTimeFormat("en-MY", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Kuala_Lumpur",
  }).format(new Date(value));
}

/** Claim runs occur on the 15th and 30th (month-end in shorter months). */
export function nextClaimRunEnd(value: string | Date, holidays: readonly string[] = paymentHolidays) {
  const submittedAt = new Date(value).getTime();
  if (!Number.isFinite(submittedAt)) return null;
  const { year, month } = malaysiaParts(value);
  for (let offset = 0; offset < 14; offset++) {
    const base = new Date(Date.UTC(year, month - 1 + offset, 1));
    const runYear = base.getUTCFullYear();
    const runMonth = base.getUTCMonth() + 1;
    const lastDay = new Date(Date.UTC(runYear, runMonth, 0)).getUTCDate();
    for (const day of [15, Math.min(30, lastDay)]) {
      const date = new Date(Date.UTC(runYear, runMonth - 1, day));
      while (!isBusinessDay(date, holidays)) date.setUTCDate(date.getUTCDate() + 1);
      const due = businessDayEnd(date);
      if (due.getTime() > submittedAt) return due.toISOString();
    }
  }
  return null;
}
