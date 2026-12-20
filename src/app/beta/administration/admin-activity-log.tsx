'use client';

import { useEffect, useState } from 'react';

import styles from './administration.module.css';

type Change = { field: string; before: string | number | boolean | null; after: string | number | boolean | null };
type Item = {
  id: string;
  createdAt: string;
  action: string;
  admin: string;
  adminEmail: string;
  payload: { subject?: string; changes?: Change[]; actingAs?: string } | null;
};

const actionLabels: Record<string, string> = {
  'programme.created': 'Added project',
  'programme.updated': 'Edited project',
  'programme.removed': 'Removed project',
  'subproject.created': 'Added subproject',
  'subproject.updated': 'Edited subproject',
  'subproject.deleted': 'Deleted subproject',
  'accounting_code.created': 'Added accounting code',
  'accounting_code.updated': 'Edited accounting code',
  'accounting_code.deactivated': 'Deactivated accounting code',
  'employee.created': 'Added employee',
  'employee.updated': 'Edited employee',
  'employee.removed': 'Removed employee',
  'employee.slack_link_updated': 'Changed Slack link',
  'project_budget.updated': 'Changed project budget',
  'claim_policy.updated': 'Changed claim entitlements',
  'claim_override.updated': 'Changed employee Claim entitlements',
};

const fieldLabels: Record<string, string> = {
  manager: 'Manager', active: 'Active', archived: 'Archived', project: 'Project',
  slackUserId: 'Slack account', amount: 'Budget',
  medicalAnnualLimit: 'Medical annual limit', pdAnnualLimit: 'PD annual limit',
  prorateByEmploymentDate: 'Prorate by joining date',
  internetCommuteLimit: 'Internet/commute limit',
  techStandardLimit: 'Tech standard limit', techExtendedLimit: 'Tech extended limit',
  techExtendedLockYears: 'Tech lock years',
  employmentStartDate: 'Employment start date',
  position: 'Position',
  phoneNumber: 'Phone number',
};

function valueText(value: Change['before']) {
  if (value === null || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

export function AdminActivityLog() {
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<Item[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) setLoading(true); });
    fetch(`/api/v1/administration/activity?page=${page}`, { cache: 'no-store' })
      .then(async (response) => {
        const body = await response.json() as { data?: { items: Item[]; hasMore: boolean }; message?: string };
        if (!response.ok || !body.data) throw new Error(body.message ?? 'Activity could not be loaded.');
        if (active) {
          setItems(body.data.items);
          setHasMore(body.data.hasMore);
          setError('');
        }
      })
      .catch((caught) => { if (active) setError(caught instanceof Error ? caught.message : 'Activity could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page]);

  return (
    <section className={styles.activitySection}>
      <h2>Administrator activity</h2>
      <p>Changes made in Administration from this release onward. Times are shown in Malaysia time.</p>
      {loading && <p>Loading activity…</p>}
      {error && <p role="alert">{error}</p>}
      {!loading && !error && !items.length && <p>No changes recorded yet.</p>}
      {!loading && !error && items.length > 0 && (
        <div className={styles.tableWrap}>
          <table>
            <thead><tr><th>When</th><th>Administrator</th><th>Action</th><th>Item and changes</th></tr></thead>
            <tbody>{items.map((item) => (
              <tr key={item.id}>
                <td>{new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date(item.createdAt))}</td>
                <td>{item.admin}<br /><small>{item.adminEmail}</small></td>
                <td>{actionLabels[item.action] ?? item.action}{item.payload?.actingAs && <small> · Test role: {item.payload.actingAs}</small>}</td>
                <td><strong>{item.payload?.subject ?? 'Setting'}</strong>
                  <ul>{item.payload?.changes?.map((change, index) => (
                    <li key={`${change.field}-${index}`}>{fieldLabels[change.field] ?? change.field}: {valueText(change.before)} → {valueText(change.after)}</li>
                  ))}</ul>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <div className={styles.activityPagination}>
        <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}>Previous</button>
        <span>Page {page}</span>
        <button type="button" disabled={!hasMore || loading} onClick={() => setPage((current) => current + 1)}>Next</button>
      </div>
    </section>
  );
}
