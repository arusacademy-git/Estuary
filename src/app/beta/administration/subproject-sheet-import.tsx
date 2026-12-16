'use client';

import { useState } from 'react';

import { ADMIN_SHEET_TEMPLATE_COPY_URL } from '@/features/administration/admin-settings-import';
import {
  MAX_SUBPROJECT_IMPORT_ROWS,
  type SubprojectSheetPreview,
} from '@/features/administration/subproject-spreadsheet';
import type { SubprojectDirectoryData } from '@/features/administration/subprojects';
import styles from './administration.module.css';

const endpoint = '/api/v1/administration/subprojects/spreadsheet';
type AppliedImport = {
  created: number;
  updated: number;
  directory: SubprojectDirectoryData;
};

async function submit<T>(init: RequestInit) {
  const response = await fetch(endpoint, init);
  const body = (await response.json()) as { data?: T; message?: string };
  if (!response.ok || !body.data)
    throw new Error(
      body.message ?? 'The subproject spreadsheet could not be processed.'
    );
  return body.data;
}

export function SubprojectSheetImport({
  onApplied,
}: {
  onApplied: (result: AppliedImport) => void;
}) {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState<'preview' | 'apply' | null>(null);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<SubprojectSheetPreview | null>(null);

  function clearPreview() {
    setPreview(null);
    setError('');
  }

  async function read() {
    clearPreview();
    setBusy('preview');
    try {
      setPreview(
        await submit<SubprojectSheetPreview>({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: url.trim() }),
        })
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Could not preview the spreadsheet.'
      );
    } finally {
      setBusy(null);
    }
  }

  async function apply() {
    if (!preview) return;
    setError('');
    setBusy('apply');
    try {
      const result = await submit<AppliedImport>({
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rows: preview.rows,
          revision: preview.revision,
        }),
      });
      setPreview(null);
      onApplied(result);
    } catch (caught) {
      setPreview(null);
      setError(
        caught instanceof Error
          ? caught.message
          : 'Could not apply the spreadsheet.'
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className={styles.sheetImport} aria-label="Bulk edit subprojects">
      <div>
        <p>Bulk edit</p>
        <h2>Subprojects from Google Sheets</h2>
        <span>
          Edit names and status by matching the Subproject Code, or enter new
          codes to add. Include up to {MAX_SUBPROJECT_IMPORT_ROWS} rows at a
          time. Unlisted subprojects stay in the directory.
        </span>
      </div>
      <div className={styles.sheetImportSteps}>
        <a href={ADMIN_SHEET_TEMPLATE_COPY_URL} target="_blank" rel="noopener noreferrer">
          1. Make a copy of the Google Sheets template ↗
        </a>
        <span>
          Use the Subprojects tab in the shared Projects and Accounting Codes
          template. Enter Yes or No under Active and give anyone with the link
          Viewer access so Estuary can read your copy.
        </span>
      </div>
      <form
        className={styles.sheetImportForm}
        onSubmit={(event) => {
          event.preventDefault();
          void read();
        }}
      >
        <input
          aria-label="Google Sheets link"
          disabled={Boolean(busy)}
          onChange={(event) => {
            setUrl(event.target.value);
            clearPreview();
          }}
          placeholder="Paste your completed Google Sheet link"
          required
          type="url"
          value={url}
        />
        <button disabled={Boolean(busy) || !url.trim()} type="submit">
          {busy === 'preview' ? 'Reading…' : '2. Preview changes'}
        </button>
      </form>{' '}
      {error && (
        <p className={styles.importError} role="alert">
          {error}
        </p>
      )}
      {preview && (
        <div className={styles.sheetPreview}>
          <strong>
            {preview.created} to add, {preview.updated} to update,{' '}
            {preview.unchanged} unchanged
          </strong>
          {preview.changes.length > 0 && (
            <>
              <ul>
                {preview.changes.slice(0, 10).map((item) => (
                  <li key={item.code}>
                    {item.action} {item.code} · {item.name} ·{' '}
                    {item.active ? 'Active' : 'Inactive'}
                  </li>
                ))}
              </ul>
              {preview.changes.length > 10 && (
                <span>
                  Showing the first 10 of {preview.changes.length} changes.
                </span>
              )}
              <button
                disabled={Boolean(busy)}
                onClick={() => void apply()}
                type="button"
              >
                {busy === 'apply' ? 'Applying…' : '3. Apply changes'}
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
