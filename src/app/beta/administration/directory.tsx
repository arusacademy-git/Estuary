import type { ReactNode } from 'react';
import styles from './administration.module.css';

export const PAGE_SIZE = 10;

export function Directory({
  title,
  count,
  noun,
  action,
  add,
  addDisabled,
  query,
  setQuery,
  placeholder,
  status,
  setStatus,
  filter,
  clearExtraFilters,
  page,
  setPage,
  children,
}: {
  title: string;
  count: number;
  noun: string;
  action: string;
  add: () => void;
  addDisabled?: boolean;
  query: string;
  setQuery: (v: string) => void;
  placeholder: string;
  status: 'all' | 'active' | 'inactive';
  setStatus: (v: 'all' | 'active' | 'inactive') => void;
  filter?: ReactNode;
  clearExtraFilters?: () => void;
  page: number;
  setPage: (v: number) => void;
  children: ReactNode;
}) {
  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE)),
    safe = Math.min(page, pages),
    first = count ? (safe - 1) * PAGE_SIZE + 1 : 0,
    last = Math.min(safe * PAGE_SIZE, count);
  return (
    <section className={styles.directory}>
      <div className={styles.directoryTitle}>
        <div>
          <p>{title}</p>
          <h2>
            {count} {noun}
          </h2>
        </div>
        <button disabled={addDisabled} onClick={add} type="button">
          {action}
        </button>
      </div>
      <div className={styles.filters}>
        <input
          aria-label="Search"
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          type="search"
          value={query}
        />
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => setStatus(e.target.value as typeof status)}
        >
          <option value="all">Status: All</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        {filter}
        <button
          className={styles.clear}
          onClick={() => {
            setQuery('');
            setStatus('all');
            clearExtraFilters?.();
          }}
          type="button"
        >
          Clear filters
        </button>
      </div>
      {children}
      <footer className={styles.pagination}>
        <span>
          Showing {first}–{last} of {count}
        </span>
        <div>
          <button
            disabled={safe === 1}
            onClick={() => setPage(safe - 1)}
            type="button"
          >
            ‹ Prev
          </button>
          <button
            disabled={safe === pages}
            onClick={() => setPage(safe + 1)}
            type="button"
          >
            Next ›
          </button>
        </div>
      </footer>
    </section>
  );
}
export function Table({
  headers,
  children,
}: {
  headers: string[];
  children: ReactNode;
}) {
  return (
    <div className={styles.tableWrap}>
      <table>
        <thead>
          <tr>
            {headers.map((x) => (
              <th key={x}>{x}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
export function Status({ active }: { active: boolean }) {
  return (
    <td>
      <span className={styles.status} data-active={active}>
        {active ? 'Active' : 'Inactive'}
      </span>
    </td>
  );
}
export function Actions({
  edit,
  remove,
  disabled,
}: {
  edit: () => void;
  remove: () => void;
  disabled?: boolean;
}) {
  return (
    <td>
      <div className={styles.rowActions}>
        <button disabled={disabled} onClick={edit} type="button">
          Edit
        </button>
        <button
          className={styles.danger}
          disabled={disabled}
          onClick={remove}
          type="button"
        >
          Delete
        </button>
      </div>
    </td>
  );
}
