'use client';

import { useState } from 'react';

import {
  paymentExportTypes,
  type PaymentExportType,
} from '@/features/administration/payment-export-options';

import styles from './administration.module.css';

function calendarYear(year: number) {
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}

export function PaymentExportPanel() {
  const year = Number(
    new Intl.DateTimeFormat('en', {
      year: 'numeric',
      timeZone: 'Asia/Kuala_Lumpur',
    }).format(new Date())
  );
  const [range, setRange] = useState(() => calendarYear(year));
  const [types, setTypes] = useState<PaymentExportType[]>(
    () => Object.keys(paymentExportTypes) as PaymentExportType[]
  );

  return (
    <form
      action="/api/v1/administration/payment-export"
      method="get"
      className={styles.sheetImport}
    >
      <div>
        <h2>Download completed payments</h2>
        <span>
          Export one folder per request with its documents and an index of
          missing files. Dates refer to completion or reconciliation in Malaysia
          time.
        </span>
      </div>
      <div className={styles.exportDates}>
        <label>
          From
          <input
            type="date"
            name="from"
            required
            value={range.from}
            max={range.to || undefined}
            onChange={(event) =>
              setRange({ ...range, from: event.target.value })
            }
          />
        </label>
        <label>
          To
          <input
            type="date"
            name="to"
            required
            value={range.to}
            min={range.from || undefined}
            onChange={(event) => setRange({ ...range, to: event.target.value })}
          />
        </label>
        <button type="button" onClick={() => setRange(calendarYear(year))}>
          This year
        </button>
        <button type="button" onClick={() => setRange(calendarYear(year - 1))}>
          Last year
        </button>
      </div>
      <fieldset className={styles.exportTypes}>
        <legend>Payment types</legend>
        {(
          Object.entries(paymentExportTypes) as [PaymentExportType, string][]
        ).map(([type, label]) => (
          <label key={type}>
            <input
              type="checkbox"
              name="type"
              value={type}
              checked={types.includes(type)}
              onChange={(event) =>
                setTypes(
                  event.target.checked
                    ? [...types, type]
                    : types.filter((item) => item !== type)
                )
              }
            />
            {label}
          </label>
        ))}
      </fieldset>
      <div className={styles.sheetImportForm}>
        <button type="submit" disabled={!types.length}>
          Download ZIP
        </button>
      </div>
    </form>
  );
}
