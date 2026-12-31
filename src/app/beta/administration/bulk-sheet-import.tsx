'use client';

import { useState } from 'react';

import type { AdminSettings } from '@/features/administration/admin-settings';
import {
  ADMIN_SHEET_TEMPLATE_COPY_URL,
  upsertAccountingCodesFromCsv,
  upsertProgrammesFromCsv,
} from '@/features/administration/admin-settings-import';

import styles from './administration.module.css';

type Preview = {
  next: AdminSettings;
  programmes: { created: number; updated: number };
  accounts: { created: number; updated: number };
};

export function BulkSheetImport({
  settings,
  apply,
}: {
  settings: AdminSettings;
  apply: (next: AdminSettings, message: string) => Promise<void>;
}) {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);

  async function load() {
    setBusy(true);
    setError('');
    setPreview(null);
    try {
      const [sheetResponse, employeeResponse] = await Promise.all([
        fetch('/api/v1/administration/google-sheet', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: url.trim() }),
        }),
        fetch('/api/v1/administration/employees', { cache: 'no-store' }),
      ]);
      const sheet = await sheetResponse.json() as { data?: { programmeCsv: string; accountCsv: string }; message?: string };
      const employees = await employeeResponse.json() as { data?: Array<{ id: string; email: string; role: 'staff' | 'director' | 'finance'; active: boolean }>; message?: string };
      if (!sheetResponse.ok || !sheet.data) throw new Error(sheet.message ?? 'The Google Sheet could not be read.');
      if (!employeeResponse.ok || !employees.data) throw new Error(employees.message ?? 'Employee access could not be loaded.');
      const programmes = upsertProgrammesFromCsv(sheet.data.programmeCsv, settings.programmes, employees.data);
      const accounts = upsertAccountingCodesFromCsv(sheet.data.accountCsv, settings.accountingCodes);
      if (!programmes.created && !programmes.updated && !accounts.created && !accounts.updated) {
        throw new Error('There are no project or accounting code rows to apply. For subproject rows, use Bulk edit in Administration → Subprojects.');
      }
      setPreview({
        next: { ...settings, programmes: programmes.items, accountingCodes: accounts.items },
        programmes,
        accounts,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The Google Sheet could not be read.');
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (!preview) return;
    setBusy(true);
    setError('');
    try {
      await apply(
        preview.next,
        `Sheet applied: ${preview.programmes.created} projects and ${preview.accounts.created} accounting codes created; ${preview.programmes.updated} projects and ${preview.accounts.updated} accounting codes updated.`,
      );
      setPreview(null);
    } catch (caught) {
      setPreview(null);
      setError(caught instanceof Error ? caught.message : 'The sheet could not be applied.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.sheetImport} aria-label="Bulk edit from Google Sheets">
      <div>
        <p>Bulk edit</p>
        <h2>Projects, managers and accounting codes</h2>
        <span>Make a copy of the shared template, then add the project and accounting code rows you want to change. Use the same copy in Administration → Subprojects to apply rows from the Subprojects tab.</span>
      </div>
      <div className={styles.sheetImportSteps}>
        <a href={ADMIN_SHEET_TEMPLATE_COPY_URL} target="_blank" rel="noopener noreferrer">1. Make a copy of the Google Sheets template ↗</a>
        <span>Set Active to Yes or No. For Manager Email, use an active employee’s work email or leave it blank to remove the assignment. The existing template headings remain supported, and you can also use Project Code and Project Name. Share your copy as “Anyone with the link can view” so Estuary can read it.</span>
      </div>
      <form className={styles.sheetImportForm} onSubmit={(event) => { event.preventDefault(); void load(); }}>
        <input
          aria-label="Google Sheet link"
          type="url"
          value={url}
          onChange={(event) => { setUrl(event.target.value); setPreview(null); }}
          placeholder="Paste your completed Google Sheet link"
          required
        />
        <button disabled={busy || !url.trim()} type="submit">{busy ? 'Reading…' : '2. Preview changes'}</button>
      </form>
      {error && <p className={styles.importError} role="alert">{error}</p>}
      {preview && (
        <div className={styles.sheetPreview}>
          <strong>Ready to apply</strong>
          <span>Projects & managers: {preview.programmes.created} new, {preview.programmes.updated} matching codes to update.</span>
          <span>Accounting codes: {preview.accounts.created} new, {preview.accounts.updated} matching codes to update.</span>
          <button disabled={busy} onClick={() => void confirm()} type="button">3. Apply changes</button>
        </div>
      )}
    </section>
  );
}
