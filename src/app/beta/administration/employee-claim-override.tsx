'use client';

import { useEffect, useRef, useState } from 'react';

import type { AdminClaimOverride, AdminClaimPolicy, AdminEmployee } from '@/features/administration/admin-settings';
import { claimPolicyOverrideSchema } from '@/features/administration/claim-policy-settings';
import styles from './administration.module.css';

const amountFields = [
  ['medicalAnnualLimit', 'Medical annual limit', 'RM'],
  ['pdAnnualLimit', 'PD annual limit', 'RM'],
  ['internetCommuteLimit', 'Internet/commute limit', 'RM'],
  ['techStandardLimit', 'Tech standard limit', 'RM'],
  ['techExtendedLimit', 'Tech extended limit', 'RM'],
  ['techExtendedLockYears', 'Tech extended lock', 'years'],
] as const;

export function EmployeeClaimOverride({
  employees, policy, overrides, onSaved, onClose,
}: {
  employees: AdminEmployee[];
  policy: AdminClaimPolicy;
  overrides: Record<string, AdminClaimOverride>;
  onSaved: (userId: string, override: AdminClaimOverride) => void;
  onClose: () => void;
}) {
  const [selectedId, setSelectedId] = useState('');
  const employeeSelect = useRef<HTMLSelectElement>(null);
  useEffect(() => { employeeSelect.current?.focus(); }, []);
  const employee = employees.find((item) => item.id === selectedId);
  return (
    <div
      className={styles.backdrop}
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
      role="presentation"
    >
      <section
        aria-label="Employee-specific Claim entitlements"
        aria-modal="true"
        className={`${styles.modal} ${styles.claimOverrideDialog}`}
        onKeyDown={(event) => { if (event.key === 'Escape') onClose(); }}
        role="dialog"
      >
        <header>
          <div>
            <p>Claim entitlements</p>
            <h2>Employee-specific entitlement</h2>
          </div>
          <button aria-label="Close" onClick={onClose} type="button">×</button>
        </header>
        <div className={styles.claimOverrideEditor}>
          <p>Set an exception for one employee. Leave a field blank to use the organization policy. Changes apply to future Claim validation.</p>
          <label>
            Employee
            <select ref={employeeSelect} value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
              <option value="">Choose an employee</option>
              {employees.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.email})</option>)}
            </select>
          </label>
          {employee && (
            <OverrideForm
              key={employee.id}
              employee={employee}
              policy={policy}
              initial={overrides[employee.id] ?? {}}
              onSaved={onSaved}
            />
          )}
        </div>
      </section>
    </div>
  );
}

function OverrideForm({ employee, policy, initial, onSaved }: {
  employee: AdminEmployee;
  policy: AdminClaimPolicy;
  initial: AdminClaimOverride;
  onSaved: (userId: string, override: AdminClaimOverride) => void;
}) {
  const [draft, setDraft] = useState<Record<string, string>>(() => Object.fromEntries(
    amountFields.map(([field]) => [field, initial[field]?.toString() ?? '']),
  ));
  const [prorate, setProrate] = useState(initial.prorateByEmploymentDate === undefined
    ? 'inherit' : String(initial.prorateByEmploymentDate));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function persist(override: AdminClaimOverride) {
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/v1/administration/claim-overrides', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: employee.id, override }),
      });
      const body = await response.json() as { data?: AdminClaimOverride; message?: string };
      if (!response.ok || !body.data) throw new Error(body.message ?? 'Employee entitlements could not be saved.');
      onSaved(employee.id, body.data);
      setDraft(Object.fromEntries(amountFields.map(([field]) => [field, body.data?.[field]?.toString() ?? ''])));
      setProrate(body.data.prorateByEmploymentDate === undefined ? 'inherit' : String(body.data.prorateByEmploymentDate));
      setMessage(Object.keys(body.data).length ? 'Employee entitlements saved.' : 'Employee now uses the organization policy.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Employee entitlements could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  function save() {
    const override: Record<string, number | boolean> = {};
    for (const [field] of amountFields) {
      const value = draft[field]?.trim();
      if (value) override[field] = Number(value);
    }
    if (prorate !== 'inherit') override.prorateByEmploymentDate = prorate === 'true';
    const parsed = claimPolicyOverrideSchema.safeParse(override);
    if (!parsed.success) {
      setError('Enter valid non-negative limits. Tech lock years must be a whole number.');
      return;
    }
    void persist(parsed.data);
  }

  return (
    <div className={styles.claimOverrideFields}>
      {amountFields.map(([field, label, unit]) => (
        <label key={field}>
          {label} ({unit})
          <input
            type="number"
            min="0"
            max={field === 'techExtendedLockYears' ? 100 : 1000000}
            step={field === 'techExtendedLockYears' ? 1 : 0.01}
            placeholder={`Organization: ${policy[field]}`}
            value={draft[field] ?? ''}
            onChange={(event) => setDraft((current) => ({ ...current, [field]: event.target.value }))}
          />
        </label>
      ))}
      <label>
        Proration
        <select value={prorate} onChange={(event) => setProrate(event.target.value)}>
          <option value="inherit">Use organization setting</option>
          <option value="true">On</option>
          <option value="false">Off</option>
        </select>
      </label>
      <div className={styles.claimOverrideActions}>
        <button disabled={saving} onClick={save} type="button">{saving ? 'Saving…' : 'Save employee entitlements'}</button>
        <button disabled={saving || !Object.keys(initial).length} onClick={() => void persist({})} type="button">Clear exceptions</button>
      </div>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
