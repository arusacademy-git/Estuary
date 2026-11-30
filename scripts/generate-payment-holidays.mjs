import { mkdir, writeFile } from 'node:fs/promises';
import Holidays from 'date-holidays';

// Arus observes the union of Penang (MY-07) and Kuala Lumpur (MY-14) holidays.
const states = [new Holidays('MY', '07'), new Holidays('MY', '14')];
const dates = new Set();
for (let year = 2020; year <= 2030; year++) {
  for (const state of states) {
    for (const holiday of state.getHolidays(year)) {
      if (holiday.type === 'public') dates.add(holiday.date.slice(0, 10));
    }
  }
}

// The published 2027 Cabinet schedule supersedes the package's estimated
// lunar dates. It also includes Thaipusam and the observed June/August days.
// https://www.kabinet.gov.my/storage/2026/08/HKA_2027.pdf
// 2026 substitute days: https://docs.jpa.gov.my/docs/akhbar/2026/siaran_media08012026.pdf
// and https://www.kabinet.gov.my/hari-kelepasan-am/
for (const date of ['2026-02-02', '2026-06-02']) dates.add(date);
for (const date of ['2027-03-09', '2027-05-16', '2027-08-14']) dates.delete(date);
for (const date of [
  '2027-01-22', '2027-03-11', '2027-05-17', '2027-05-20',
  '2027-06-08', '2027-08-15', '2027-08-16',
]) dates.add(date);

await mkdir('src/generated', { recursive: true });
await writeFile(
  'src/generated/payment-holidays.json',
  `${JSON.stringify([...dates].sort(), null, 2)}\n`,
);
