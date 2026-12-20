'use client';

import { useEffect, useMemo, useState } from 'react';

import {
  EMPLOYEE_PHONE_MAX_LENGTH,
  EMPLOYEE_POSITION_MAX_LENGTH,
  type EmployeeAccessRecord,
  type EmployeeAccessRole,
} from '@/features/administration/employee-access';

import styles from './administration.module.css';

type Editor = {
  id?: string;
  name: string;
  email: string;
  role: EmployeeAccessRole;
  position: string;
  phoneNumber: string;
  active: boolean;
  employmentStartDate: string | null;
};

const blankEditor = (): Editor => ({
  name: '',
  email: '',
  role: 'staff',
  position: '',
  phoneNumber: '',
  active: true,
  employmentStartDate: null,
});

export function EmployeeAccessDirectory() {
  const [employees, setEmployees] = useState<EmployeeAccessRecord[]>([]);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<'all' | EmployeeAccessRole>('all');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [linkingId, setLinkingId] = useState<string | null>(null);
  const [matchingAll, setMatchingAll] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    void fetch('/api/v1/administration/employees', { cache: 'no-store' })
      .then(async (response) => {
        const body = (await response.json()) as {
          data?: EmployeeAccessRecord[];
          message?: string;
        };
        if (!response.ok || !body.data) {
          throw new Error(
            body.message ?? 'Employee access could not be loaded.'
          );
        }
        if (active) setEmployees(body.data);
      })
      .catch((caught: unknown) => {
        if (active) {
          setError(
            caught instanceof Error
              ? caught.message
              : 'Employee access could not be loaded.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const text = query.trim().toLocaleLowerCase();
    return employees.filter(
      (employee) =>
        (role === 'all' || employee.role === role) &&
        (!text ||
          `${employee.name} ${employee.email}`
            .toLocaleLowerCase()
            .includes(text))
    );
  }, [employees, query, role]);

  async function save() {
    if (!editor || !editor.name.trim() || !editor.email.trim()) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/v1/administration/employees', {
        method: editor.id ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editor),
      });
      const body = (await response.json()) as {
        data?: EmployeeAccessRecord[];
        message?: string;
      };
      if (!response.ok || !body.data) {
        throw new Error(body.message ?? 'Employee access could not be saved.');
      }
      setEmployees(body.data);
      setEditor(null);
      setMessage(
        editor.id ? 'Employee access updated.' : 'Employee access created.'
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Employee access could not be saved.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function removeEmployee(employee: EmployeeAccessRecord) {
    if (
      !window.confirm(
        `Remove ${employee.name} from Estuary? They will lose sign-in access, but their financial history will be preserved.`
      )
    ) {
      return;
    }

    setDeletingId(employee.id);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/v1/administration/employees', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: employee.id }),
      });
      const body = (await response.json()) as {
        data?: EmployeeAccessRecord[];
        message?: string;
      };
      if (!response.ok || !body.data) {
        throw new Error(body.message ?? 'Employee could not be removed.');
      }
      setEmployees(body.data);
      setMessage(
        `${employee.name} was removed. Their financial history was preserved.`
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Employee could not be removed.'
      );
    } finally {
      setDeletingId(null);
    }
  }

  async function linkSlack(employee: EmployeeAccessRecord, mode: 'lookup' | 'manual' | 'clear') {
    const slackUserId = mode === 'manual'
      ? window.prompt('Enter the Slack member ID (starts with U or W):', employee.slackUserId ?? '')
      : undefined;
    if (mode === 'manual' && slackUserId === null) return;
    setLinkingId(employee.id);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/v1/administration/employees/slack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: employee.id, mode, slackUserId }),
      });
      const result = await response.json() as { slackUserId?: string | null; message?: string };
      if (!response.ok) throw new Error(result.message ?? 'Slack account could not be linked.');
      setEmployees((current) => current.map((item) =>
        item.id === employee.id ? { ...item, slackUserId: result.slackUserId ?? null } : item
      ));
      setMessage(mode === 'clear' ? `${employee.name}'s Slack link was removed.` : `${employee.name}'s Slack account was linked.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Slack account could not be linked.');
    } finally {
      setLinkingId(null);
    }
  }

  async function matchAllSlack() {
    setMatchingAll(true);
    setError('');
    const unmatched = employees.filter((employee) => !employee.slackUserId && employee.active);
    let matched = 0;
    for (const employee of unmatched) {
      try {
        const response = await fetch('/api/v1/administration/employees/slack', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: employee.id, mode: 'lookup' }),
        });
        const result = await response.json() as { slackUserId?: string; message?: string };
        if (!response.ok) {
          if (response.status === 404) continue;
          throw new Error(result.message ?? 'Slack matching failed.');
        }
        matched++;
        setEmployees((current) => current.map((item) =>
          item.id === employee.id ? { ...item, slackUserId: result.slackUserId ?? null } : item
        ));
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'Slack matching failed.');
        break;
      }
    }
    setMessage(`${matched} Slack account${matched === 1 ? '' : 's'} matched. Review unmatched employees below.`);
    setMatchingAll(false);
  }

  return (
    <section className={styles.directory}>
      <div className={styles.directoryTitle}>
        <div>
          <p>Google sign-in access</p>
          <h2>Employee directory</h2>
        </div>
        <div className={styles.directoryActions}>
          <button disabled={matchingAll} onClick={() => void matchAllSlack()} type="button">
            {matchingAll ? 'Matching…' : 'Match all Slack accounts'}
          </button>
          <button onClick={() => setEditor(blankEditor())} type="button">
            + Add employee
          </button>
        </div>
      </div>
      <div className={styles.accessExplanation}>
        An employee signs in with the exact Google email saved here.
        Deactivation temporarily blocks access. Removing an employee revokes
        organization access while preserving their financial history. Project
        Manager access is assigned separately per project.
        Slack accounts can be matched by Google email or linked by member ID.
      </div>
      <div className={styles.filters}>
        <input
          aria-label="Search employees"
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search name or Google email"
          type="search"
          value={query}
        />
        <select
          aria-label="Filter employee role"
          onChange={(event) =>
            setRole(event.target.value as 'all' | EmployeeAccessRole)
          }
          value={role}
        >
          <option value="all">Role: All</option>
          <option value="staff">Staff</option>
          <option value="director">Director</option>
          <option value="finance">Finance</option>
        </select>
      </div>
      {message && (
        <div className={styles.accessMessage} role="status">
          {message}
        </div>
      )}
      {error && (
        <div className={styles.accessError} role="alert">
          {error}
        </div>
      )}
      {loading ? (
        <p className={styles.accessState}>Loading employee access…</p>
      ) : (
        <div className={styles.tableWrap}>
          <table>
            <thead>
              <tr>
                <th>Employee</th>
                <th>Google email</th>
                <th>Phone number</th>
                <th>Slack</th>
                <th>Role</th>
                <th>Position</th>
                <th>Status</th>
                <th>Added</th>
                <th>Employment start</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((employee) => (
                <tr key={employee.id}>
                  <td>
                    <strong>{employee.name}</strong>
                  </td>
                  <td>{employee.email}</td>
                  <td>{employee.phoneNumber ?? 'Not set'}</td>
                  <td>{employee.slackUserId ?? 'Not linked'}</td>
                  <td>{employee.role}</td>
                  <td>{employee.position ?? 'Not set'}</td>
                  <td>
                    <span
                      className={styles.status}
                      data-active={employee.active}
                    >
                      {employee.active ? 'Active' : 'Suspended'}
                    </span>
                  </td>
                  <td>{employee.joinedAt}</td>
                  <td>{employee.employmentStartDate ?? 'Not set'}</td>
                  <td className={styles.rowActions}>
                    <button
                      disabled={linkingId === employee.id}
                      onClick={() => void linkSlack(employee, 'lookup')}
                      type="button"
                    >
                      Match Slack
                    </button>
                    <button
                      disabled={linkingId === employee.id}
                      onClick={() => void linkSlack(employee, 'manual')}
                      type="button"
                    >
                      Set ID
                    </button>
                    {employee.slackUserId && <button
                      disabled={linkingId === employee.id}
                      onClick={() => void linkSlack(employee, 'clear')}
                      type="button"
                    >
                      Unlink
                    </button>}
                    <button
                      onClick={() =>
                        setEditor({
                          id: employee.id,
                          name: employee.name,
                          email: employee.email,
                          role: employee.role,
                          position: employee.position ?? '',
                          phoneNumber: employee.phoneNumber ?? '',
                          active: employee.active,
                          employmentStartDate: employee.employmentStartDate,
                        })
                      }
                      type="button"
                    >
                      Edit access
                    </button>
                    <button
                      className={styles.danger}
                      disabled={deletingId === employee.id}
                      onClick={() => void removeEmployee(employee)}
                      type="button"
                    >
                      {deletingId === employee.id ? 'Removing…' : 'Delete'}
                    </button>
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td colSpan={10}>No employees match this filter.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      <div className={styles.pagination}>
        <span>{filtered.length} employees</span>
      </div>

      {editor && (
        <div
          className={styles.backdrop}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving)
              setEditor(null);
          }}
          role="presentation"
        >
          <section aria-modal="true" className={styles.modal} role="dialog">
            <header>
              <div>
                <p>Google sign-in access</p>
                <h2>{editor.id ? 'Edit employee' : 'Add employee'}</h2>
              </div>
              <button
                aria-label="Close"
                disabled={saving}
                onClick={() => setEditor(null)}
                type="button"
              >
                ×
              </button>
            </header>
            <div className={styles.modalBody}>
              <label className={styles.field}>
                <span>Employee name *</span>
                <input
                  onChange={(event) =>
                    setEditor({ ...editor, name: event.target.value })
                  }
                  value={editor.name}
                />
              </label>
              <label className={styles.field}>
                <span>Google email *</span>
                <input
                  onChange={(event) =>
                    setEditor({ ...editor, email: event.target.value })
                  }
                  placeholder="name@arusacademy.org.my"
                  type="email"
                  value={editor.email}
                />
              </label>
              <label className={styles.field}>
                <span>Organization role</span>
                <select
                  onChange={(event) =>
                    setEditor({
                      ...editor,
                      role: event.target.value as EmployeeAccessRole,
                    })
                  }
                  value={editor.role}
                >
                  <option value="staff">Staff</option>
                  <option value="director">Director</option>
                  <option value="finance">Finance</option>
                </select>
              </label>
              <label className={styles.field}>
                <span>Position</span>
                <input
                  maxLength={EMPLOYEE_POSITION_MAX_LENGTH}
                  onChange={(event) => setEditor({ ...editor, position: event.target.value })}
                  value={editor.position}
                />
              </label>
              <label className={styles.field}>
                <span>Phone number</span>
                <input
                  autoComplete="off"
                  maxLength={EMPLOYEE_PHONE_MAX_LENGTH}
                  onChange={(event) => setEditor({ ...editor, phoneNumber: event.target.value })}
                  type="tel"
                  value={editor.phoneNumber}
                />
                <small>Prefills contact details on payment requests.</small>
              </label>
              <label className={styles.field}>
                <span>Employment start date</span>
                <input
                  onChange={(event) => setEditor({ ...editor, employmentStartDate: event.target.value || null })}
                  type="date"
                  value={editor.employmentStartDate ?? ''}
                />
              </label>
              <label className={styles.check}>
                <input
                  checked={editor.active}
                  onChange={(event) =>
                    setEditor({ ...editor, active: event.target.checked })
                  }
                  type="checkbox"
                />
                <span>Employee can sign in</span>
              </label>
              <div className={styles.modalNote}>
                No password is stored. Google verifies the account; Estuary uses
                this record for roles and access.
              </div>
              {error && <p className={styles.policyError}>{error}</p>}
            </div>
            <footer>
              <button
                className={styles.cancel}
                disabled={saving}
                onClick={() => setEditor(null)}
                type="button"
              >
                Cancel
              </button>
              <button
                disabled={saving}
                onClick={() => void save()}
                type="button"
              >
                {saving ? 'Saving…' : 'Save access'}
              </button>
            </footer>
          </section>
        </div>
      )}
    </section>
  );
}
