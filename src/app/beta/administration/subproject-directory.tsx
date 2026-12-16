'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';

import {
  SUBPROJECT_NAME_MAX_LENGTH,
  SUBPROJECT_SUFFIX_MAX_LENGTH,
  SUBPROJECT_SUFFIX_PATTERN,
  subprojectCode,
  type AdminSubproject,
  type AdminSubprojectInput,
  type SubprojectDirectoryData,
  type SubprojectParent,
} from '@/features/administration/subprojects';
import { Actions, Directory, PAGE_SIZE, Status, Table } from './directory';
import { SubprojectSheetImport } from './subproject-sheet-import';
import styles from './administration.module.css';

const endpoint = '/api/v1/administration/subprojects';

function projectLabel(project: SubprojectParent) {
  const label =
    project.name === project.code
      ? project.name
      : `${project.name} (${project.code})`;
  return project.is_archived ? `${label} (removed)` : label;
}

async function requestData<T>(init?: RequestInit): Promise<T> {
  const response = await fetch(endpoint, { cache: 'no-store', ...init });
  if (response.status === 204) return undefined as T;
  const body = (await response.json()) as { data?: T; message?: string };
  if (!response.ok || body.data === undefined) {
    throw new Error(
      body.message ?? 'The subproject request failed. Try again.'
    );
  }
  return body.data;
}

function mutation(
  method: 'POST' | 'PATCH' | 'DELETE',
  body: object
): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

export function SubprojectDirectory() {
  const [directory, setDirectory] = useState<SubprojectDirectoryData | null>(
    null
  );
  const [loadError, setLoadError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [projectFilter, setProjectFilter] = useState('');
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState<{ item?: AdminSubproject } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void requestData<SubprojectDirectoryData>({ signal: controller.signal })
      .then(setDirectory)
      .catch((caught: Error) => {
        if (!controller.signal.aborted) setLoadError(caught.message);
      });
    return () => controller.abort();
  }, [loadAttempt]);

  async function save(input: AdminSubprojectInput, id?: string) {
    const saved = await requestData<AdminSubproject>(
      id ? mutation('PATCH', { ...input, id }) : mutation('POST', input)
    );
    setDirectory((current) => {
      if (!current) return current;
      return {
        projects: current.projects.map((project) =>
          project.code === saved.project.code ? saved.project : project
        ),
        subprojects: [
          ...current.subprojects.filter((item) => item.id !== saved.id),
          saved,
        ],
      };
    });
    setMessage(id ? 'Subproject updated.' : 'Subproject added.');
    setEditor(null);
  }

  async function remove(item: AdminSubproject) {
    if (!window.confirm(`Delete subproject ${item.code}?`)) return;
    setDeleting(true);
    setError('');
    setMessage('');
    try {
      await requestData<void>(mutation('DELETE', { id: item.id }));
      setDirectory(
        (current) =>
          current && {
            ...current,
            subprojects: current.subprojects.filter(
              (entry) => entry.id !== item.id
            ),
          }
      );
      setMessage('Subproject deleted.');
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'The subproject could not be deleted.'
      );
    } finally {
      setDeleting(false);
    }
  }

  if (!directory) {
    return (
      <section className={styles.state}>
        {loadError ? (
          <>
            <p role="alert">{loadError}</p>
            <button
              className={styles.inlineEdit}
              onClick={() => {
                setLoadError('');
                setLoadAttempt((attempt) => attempt + 1);
              }}
              type="button"
            >
              Retry
            </button>
          </>
        ) : (
          <p role="status">Loading subprojects…</p>
        )}
      </section>
    );
  }

  const term = query.trim().toLowerCase();
  const filtered = directory.subprojects
    .filter(
      (item) =>
        (status === 'all' || item.active === (status === 'active')) &&
        (!projectFilter || item.project.code === projectFilter) &&
        `${item.code} ${item.name} ${item.project.name}`
          .toLowerCase()
          .includes(term)
    )
    .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  const first =
    (Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))) - 1) *
    PAGE_SIZE;

  function openEditor(item?: AdminSubproject) {
    setError('');
    setMessage('');
    setEditor({ item });
  }

  return (
    <>
      <SubprojectSheetImport
        onApplied={({ created, updated, directory: next }) => {
          setDirectory(next);
          setError('');
          setMessage(
            `Spreadsheet applied. ${created} added, ${updated} updated.`
          );
        }}
      />
      {message && (
        <div className={styles.feedback} role="status">
          {message}
        </div>
      )}
      {error && (
        <div className={styles.accessError} role="alert">
          {error}
        </div>
      )}
      <Directory
        title="Subproject directory"
        count={filtered.length}
        noun={filtered.length === 1 ? 'subproject' : 'subprojects'}
        action="+ Add subproject"
        add={() => openEditor()}
        addDisabled={!directory.projects.length || deleting}
        query={query}
        setQuery={(value) => {
          setQuery(value);
          setPage(1);
        }}
        placeholder="Search code, subproject or project name"
        status={status}
        setStatus={(value) => {
          setStatus(value);
          setPage(1);
        }}
        filter={
          <select
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(event) => {
              setProjectFilter(event.target.value);
              setPage(1);
            }}
          >
            <option value="">Project: All</option>
            {directory.projects.map((project) => (
              <option key={project.id} value={project.code}>
                {projectLabel(project)}
              </option>
            ))}
          </select>
        }
        clearExtraFilters={() => setProjectFilter('')}
        page={page}
        setPage={setPage}
      >
        <Table
          headers={['Code', 'Subproject Name', 'Project', 'Status', 'Actions']}
        >
          {filtered.slice(first, first + PAGE_SIZE).map((item) => (
            <tr key={item.id}>
              <td>
                <strong>{item.code}</strong>
              </td>
              <td>{item.name}</td>
              <td>
                {item.project.name}
                {item.project.is_archived && ' (removed)'}
              </td>
              <Status active={item.active} />
              <Actions
                edit={() => openEditor(item)}
                remove={() => void remove(item)}
                disabled={deleting}
              />
            </tr>
          ))}
          {filtered.length === 0 && (
            <tr>
              <td colSpan={5}>
                {directory.projects.length === 0
                  ? 'Add a project before adding a subproject.'
                  : 'No subprojects match these filters.'}
              </td>
            </tr>
          )}
        </Table>
      </Directory>
      {editor && (
        <SubprojectEditor
          item={editor.item}
          projects={directory.projects}
          save={save}
          close={() => setEditor(null)}
        />
      )}
    </>
  );
}

function SubprojectEditor({
  item,
  projects,
  save,
  close,
}: {
  item?: AdminSubproject;
  projects: SubprojectParent[];
  save: (input: AdminSubprojectInput, id?: string) => Promise<void>;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [projectId, setProjectId] = useState(item?.project.id ?? '');
  const [suffix, setSuffix] = useState(item?.suffix ?? '');
  const [name, setName] = useState(item?.name ?? '');
  const [active, setActive] = useState(item?.active ?? true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const options =
    item && !projects.some((project) => project.id === item.project.id)
      ? [...projects, item.project]
      : projects;
  const parent = options.find((project) => project.id === projectId);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      await save({ projectId, suffix, name, active }, item?.id);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'The subproject could not be saved.'
      );
      setSaving(false);
    }
  }

  return (
    <dialog
      aria-labelledby="subproject-editor-title"
      className={`${styles.modal} ${styles.subprojectDialog}`}
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault();
        if (!saving) close();
      }}
    >
      <form onSubmit={(event) => void submit(event)}>
        <header>
          <h2 id="subproject-editor-title">
            {item ? 'Edit subproject' : 'Add subproject'}
          </h2>
        </header>
        <div className={styles.modalBody}>
          <label className={styles.field}>
            Project
            <select
              value={projectId}
              onChange={(event) => setProjectId(event.target.value)}
              required
            >
              <option value="">Select a project</option>
              {options.map((project) => (
                <option key={project.id} value={project.id}>
                  {projectLabel(project)}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            Code suffix
            <input
              value={suffix}
              onChange={(event) => setSuffix(event.target.value.toUpperCase())}
              placeholder="C1"
              pattern={SUBPROJECT_SUFFIX_PATTERN}
              maxLength={SUBPROJECT_SUFFIX_MAX_LENGTH}
              required
            />
          </label>
          {parent && suffix && (
            <div className={styles.modalNote}>
              Full code <strong>{subprojectCode(parent.code, suffix)}</strong>
            </div>
          )}
          <label className={styles.field}>
            Subproject name
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Cohort 1"
              maxLength={SUBPROJECT_NAME_MAX_LENGTH}
              required
            />
          </label>
          <label className={styles.field}>
            Status
            <select
              value={active ? 'active' : 'inactive'}
              onChange={(event) => setActive(event.target.value === 'active')}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>
          {error && (
            <p className={styles.policyError} role="alert">
              {error}
            </p>
          )}
        </div>
        <footer>
          <button
            className={styles.cancel}
            disabled={saving}
            onClick={close}
            type="button"
          >
            Cancel
          </button>
          <button disabled={saving} type="submit">
            {saving ? 'Saving…' : 'Save subproject'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
