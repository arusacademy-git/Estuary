import type { BusinessCalendar } from "./payment-progress-types";

function validDate(value: string | Date | null | undefined) {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Continuous elapsed minutes; weekends, holidays and nights all count. */
export function elapsedMinutesBetween(
  startValue: string | Date | null | undefined,
  endValue: string | Date | null | undefined,
) {
  const start = validDate(startValue),
    end = validDate(endValue);
  if (!start || !end || end <= start) return 0;
  return Math.floor((end.getTime() - start.getTime()) / 60_000);
}

export function formatElapsedDuration(minutes: number) {
  const value = Number.isFinite(minutes) ? Math.max(0, Math.floor(minutes)) : 0;
  if (value < 1) return "Less than 1 minute";
  if (value < 60) return value + " min";
  const days = Math.floor(value / 1440);
  const hours = Math.floor((value % 1440) / 60);
  const remainder = value % 60;
  return [
    days ? days + " day" + (days === 1 ? "" : "s") : "",
    hours ? hours + "h" : "",
    remainder ? remainder + "m" : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/** @deprecated Compatibility names now use elapsed calendar time too. */
export function businessMinutesBetween(
  startValue: string | Date | null | undefined,
  endValue: string | Date | null | undefined,
  calendar?: BusinessCalendar,
) {
  void calendar;
  return elapsedMinutesBetween(startValue, endValue);
}
/** @deprecated Compatibility name: a displayed day is now 24 hours. */
export function formatBusinessDuration(
  minutes: number,
  calendar?: BusinessCalendar,
) {
  void calendar;
  return formatElapsedDuration(minutes);
}

export function formatTimelineTimestamp(
  value: string | Date | null | undefined,
) {
  const date = validDate(value);
  if (!date) return null;
  return new Intl.DateTimeFormat("en-MY", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Kuala_Lumpur",
  }).format(date);
}
