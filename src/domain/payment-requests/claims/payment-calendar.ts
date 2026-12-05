// Kuala Lumpur + national holidays, including replacement/observed dates.
// Maintain when BKPP announces additions. Source: https://www.kabinet.gov.my/hari-kelepasan-am/
export const CLAIM_HOLIDAY_YEARS = [2026, 2027] as const;
export const CLAIM_PUBLIC_HOLIDAYS: readonly string[] = [
  '2026-01-01', '2026-02-01', '2026-02-02', '2026-02-17', '2026-02-18',
  '2026-03-07', '2026-03-20', '2026-03-21', '2026-03-22', '2026-03-23',
  '2026-05-01', '2026-05-27', '2026-05-31', '2026-06-01', '2026-06-02',
  '2026-06-17', '2026-08-25', '2026-08-31', '2026-09-16', '2026-11-08',
  '2026-11-09', '2026-12-25',
  '2027-01-01', '2027-01-22', '2027-02-01', '2027-02-06', '2027-02-07',
  '2027-02-08', '2027-02-24', '2027-03-10', '2027-03-11', '2027-05-01',
  '2027-05-17', '2027-05-20', '2027-06-06', '2027-06-07', '2027-06-08',
  '2027-08-15', '2027-08-16', '2027-08-31', '2027-09-16', '2027-10-28', '2027-12-25',
];

function malaysiaDay(value: string | Date) {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error('A valid date is required.');
  return new Date(date.getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function claimCalendarCovered(value: string | Date) {
  return (CLAIM_HOLIDAY_YEARS as readonly number[]).includes(Number(malaysiaDay(value).slice(0, 4)));
}

export function nextClaimPaymentRun(value: string | Date, holidays: readonly string[] = CLAIM_PUBLIC_HOLIDAYS) {
  const key = malaysiaDay(value);
  const [year, month] = key.split('-').map(Number);
  const blocked = new Set(holidays);
  const candidates: string[] = [];
  // Previous month matters when a shifted month-end run lands in this month.
  for (let offset = -1; offset <= 2; offset += 1) {
    const base = new Date(Date.UTC(year, month - 1 + offset, 1));
    const last = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0)).getUTCDate();
    for (const day of [15, Math.min(30, last)]) {
      const run = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), day));
      while ([0, 6].includes(run.getUTCDay()) || blocked.has(run.toISOString().slice(0, 10))) run.setUTCDate(run.getUTCDate() + 1);
      const target = run.toISOString().slice(0, 10);
      if (target >= key) candidates.push(target);
    }
  }
  const target = candidates.sort()[0];
  if (!target) throw new Error('A payment run could not be calculated.');
  return `${target}T17:00:00+08:00`;
}

export function isClaimPaymentRunDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value && nextClaimPaymentRun(value).slice(0, 10) === value;
}
