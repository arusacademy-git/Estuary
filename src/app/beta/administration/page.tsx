"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { readBetaSession } from "@/lib/auth/beta-accounts";
import {
  canAccessAdministration,
  cacheClaimOverride,
  createDefaultAdminSettings,
  effectiveClaimPolicy,
  loadSharedProgrammes,
  saveAdminSettings,
  type AdminAccountingCode,
  type AdminEmployee,
  type AdminProgramme,
  type AdminSettings,
} from "@/features/administration/admin-settings";
import { EmployeeAccessDirectory } from "./employee-access-directory";
import { BulkSheetImport } from "./bulk-sheet-import";
import { AdminActivityLog } from './admin-activity-log';
import { EmployeeClaimOverride } from './employee-claim-override';
import styles from "./administration.module.css";

type Section = "programmes" | "accounting" | "employees" | "claims" | "activity";
type Modal =
  | { kind: "programme"; item: AdminProgramme }
  | { kind: "account"; item: AdminAccountingCode }
  | { kind: "employee"; item: AdminEmployee }
  | { kind: "claims" };
const blankProgramme = (): AdminProgramme => ({
  id: "",
  code: "",
  name: "",
  managerId: "",
  active: true,
});
const blankAccount = (): AdminAccountingCode => ({
  id: "",
  code: "",
  name: "",
  description: "",
  active: true,
});
const blankEmployee = (): AdminEmployee => ({
  id: "",
  name: "",
  email: "",
  role: "staff",
  programmeId: "",
  joinedAt: new Date().toISOString().slice(0, 10),
  active: true,
});
const makeId = (prefix: string) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const PAGE_SIZE = 10;

export default function AdministrationPage() {
  const [checked, setChecked] = useState(false),
    [allowed, setAllowed] = useState(false);
  const [settings, setSettings] = useState<AdminSettings>(() =>
    createDefaultAdminSettings(),
  );
  const [section, setSection] = useState<Section>("programmes"),
    [modal, setModal] = useState<Modal | null>(null);
  const [query, setQuery] = useState(""),
    [status, setStatus] = useState<"all" | "active" | "inactive">("all"),
    [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1),
    [message, setMessage] = useState("");
  const managers = useMemo(
    () =>
      settings.employees.filter(
        (item) =>
          (item.role === "staff" || String(item.role) === "manager") &&
          item.active,
      ),
    [settings.employees],
  );
  useEffect(() => {
    let active = true;
    void (async () => {
      const access = canAccessAdministration(readBetaSession());
      if (!active) return;
      setAllowed(access);
      if (access) {
        try {
          const loaded = await loadSharedProgrammes();
          const employeeResponse = await fetch('/api/v1/administration/employees', { cache: 'no-store' });
          const employeeBody = await employeeResponse.json() as { data?: Array<{ id: string; name: string; email: string; role: AdminEmployee['role']; joinedAt: string; employmentStartDate: string | null; active: boolean }> };
          if (active) setSettings({
            ...loaded,
            employees: employeeResponse.ok && employeeBody.data
              ? employeeBody.data.map((employee) => ({ ...employee, programmeId: '' }))
              : loaded.employees,
          });
        } catch (caught) {
          if (active)
            setMessage(
              caught instanceof Error
                ? caught.message
                : "Administration data could not be loaded.",
            );
        }
      }
      if (active) setChecked(true);
    })();
    return () => {
      active = false;
    };
  }, []);
  const commit = async (next: AdminSettings, text: string) => {
    try {
      const saved = await saveAdminSettings(next);
      setSettings(saved);
      setMessage(text);
      setModal(null);
    } catch (caught) {
      setMessage(
        caught instanceof Error
          ? caught.message
          : "Administration changes could not be saved.",
      );
    }
  };
  const applyBulk = async (next: AdminSettings, text: string) => {
    try {
      const saved = await saveAdminSettings(next);
      setSettings(saved);
      setMessage(text);
    } catch (caught) {
      try {
        setSettings(await loadSharedProgrammes());
      } catch { /* Keep the current view if the database is unavailable. */ }
      const detail = caught instanceof Error ? caught.message : 'Bulk changes could not be saved.';
      const explanation = `${detail} One directory may have saved; review the current rows before retrying.`;
      setMessage(explanation);
      throw new Error(explanation);
    }
  };
  const matches = <T extends { active: boolean }>(
    items: T[],
    text: (item: T) => string,
  ) =>
    items.filter(
      (item) =>
        (status === "all" || item.active === (status === "active")) &&
        (!query.trim() ||
          text(item).toLowerCase().includes(query.trim().toLowerCase())),
    );
  const slice = <T,>(items: T[]) =>
    items.slice(
      (Math.min(page, Math.max(1, Math.ceil(items.length / PAGE_SIZE))) - 1) *
        PAGE_SIZE,
      Math.min(page, Math.max(1, Math.ceil(items.length / PAGE_SIZE))) *
        PAGE_SIZE,
    );
  function remove(
    kind: "programme" | "account" | "employee",
    id: string,
    label: string,
  ) {
    if (
      !window.confirm(
        `Deactivate ${label}? Existing records retain saved information.`,
      )
    )
      return;
    if (kind === "programme")
      void commit(
        {
          ...settings,
          programmes: settings.programmes.filter((x) => x.id !== id),
        },
        "Project deactivated.",
      );
    if (kind === "account")
      void commit(
        {
          ...settings,
          accountingCodes: settings.accountingCodes.filter((x) => x.id !== id),
        },
        "Accounting code deactivated.",
      );
    if (kind === "employee")
      void commit(
        {
          ...settings,
          employees: settings.employees.filter((x) => x.id !== id),
        },
        "Employee access suspended.",
      );
  }
  if (!checked)
    return (
      <main className={styles.state}>
        <h1>Loading administration…</h1>
        <p>Checking your access permission.</p>
      </main>
    );
  if (!allowed)
    return (
      <main className={styles.state}>
        <h1>Administration access required</h1>
        <p>This workspace is restricted to authorized administrators.</p>
        <Link href="/beta/dashboard">Back to dashboard</Link>
      </main>
    );

  const programmes = matches(
    settings.programmes.filter(
      (x) =>
        filter === "all" ||
        (filter === "unassigned" ? !x.managerId : x.managerId === filter),
    ),
    (x) => `${x.code} ${x.name}`,
  );
  const accounts = matches(
    settings.accountingCodes,
    (x) => `${x.code} ${x.name} ${x.description}`,
  );
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <p>Restricted workspace</p>
          <h1>Administration</h1>
          <span>
            Maintain project ownership, employees, claim entitlements and
            accounting reference data.
          </span>
        </div>
        <aside>
          <strong>Director access</strong>
          <small>
            Admin and IT access can be added when those roles are introduced.
          </small>
        </aside>
      </header>
      <section className={styles.notice}>
        <strong>Administrative changes affect future access and selections.</strong>
        <span>
          Employee access, projects, Manager assignments, accounting codes,
          budgets and Claim entitlements are stored in the shared database.
          Existing payment records retain their saved information.
        </span>
      </section>
      <BulkSheetImport settings={settings} apply={applyBulk} />
      <div className={styles.tabs} role="tablist">
        {(
          [
            ["programmes", "Projects & managers"],
            ["accounting", "Accounting codes"],
            ["employees", "Employees"],
            ["claims", "Claim entitlements"],
            ["activity", "Activity log"],
          ] as const
        ).map(([key, label]) => (
          <button
            aria-selected={section === key}
            data-active={section === key}
            key={key}
            onClick={() => {
              setSection(key);
              setFilter("all");
              setMessage("");
            }}
            role="tab"
            type="button"
          >
            {label}
          </button>
        ))}
      </div>
      {message && (
        <div className={styles.feedback} role="status">
          {message}
        </div>
      )}
      {section === "programmes" && (
        <Directory
          title="Project directory"
          count={programmes.length}
          noun="projects"
          action="+ Add project"
          add={() => setModal({ kind: "programme", item: blankProgramme() })}
          query={query}
          setQuery={setQuery}
          placeholder="Search code or project name"
          status={status}
          setStatus={setStatus}
          filter={
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="all">Manager: All</option>
              <option value="unassigned">Unassigned</option>
              {managers.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          }
          page={page}
          setPage={setPage}
        >
          <Table
            headers={["Code", "Project Name", "Manager", "Status", "Actions"]}
          >
            {slice(programmes).map((x) => (
              <tr key={x.id}>
                <td>
                  <strong>{x.code}</strong>
                </td>
                <td>{x.name}</td>
                <td>
                  {managers.find((m) => m.id === x.managerId)?.name ?? (
                    <span className={styles.muted}>Unassigned</span>
                  )}
                </td>
                <Status active={x.active} />
                <Actions
                  edit={() => setModal({ kind: "programme", item: x })}
                  remove={() =>
                    remove("programme", x.id, `project ${x.code}`)
                  }
                />
              </tr>
            ))}
          </Table>
        </Directory>
      )}
      {section === "accounting" && (
        <Directory
          title="Accounting code directory"
          count={accounts.length}
          noun="accounting codes"
          action="+ Add accounting code"
          add={() => setModal({ kind: "account", item: blankAccount() })}
          query={query}
          setQuery={setQuery}
          placeholder="Search code or account"
          status={status}
          setStatus={setStatus}
          page={page}
          setPage={setPage}
        >
          <Table
            headers={["Code", "Account", "Description", "Status", "Actions"]}
          >
            {slice(accounts).map((x) => (
              <tr key={x.id}>
                <td>
                  <strong>{x.code}</strong>
                </td>
                <td>{x.name}</td>
                <td>{x.description || "—"}</td>
                <Status active={x.active} />
                <Actions
                  edit={() => setModal({ kind: "account", item: x })}
                  remove={() =>
                    remove("account", x.id, `accounting code ${x.code}`)
                  }
                />
              </tr>
            ))}
          </Table>
        </Directory>
      )}
      {section === "employees" && <EmployeeAccessDirectory />}
      {section === "claims" && (
        <Claims
          settings={settings}
          edit={() => setModal({ kind: "claims" })}
          onOverrideSaved={(userId, override) => {
            const claimOverrides = cacheClaimOverride(userId, override);
            setSettings((current) => ({ ...current, claimOverrides }));
          }}
        />
      )}
      {section === 'activity' && <AdminActivityLog />}
      {modal && (
        <ModalOverlay
          modal={modal}
          managers={managers}
          settings={settings}
          close={() => setModal(null)}
          save={commit}
        />
      )}
    </main>
  );
}

function Directory({
  title,
  count,
  noun,
  action,
  add,
  query,
  setQuery,
  placeholder,
  status,
  setStatus,
  filter,
  page,
  setPage,
  children,
}: {
  title: string;
  count: number;
  noun: string;
  action: string;
  add: () => void;
  query: string;
  setQuery: (v: string) => void;
  placeholder: string;
  status: "all" | "active" | "inactive";
  setStatus: (v: "all" | "active" | "inactive") => void;
  filter?: ReactNode;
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
        <button onClick={add} type="button">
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
            setQuery("");
            setStatus("all");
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
function Table({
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
function Status({ active }: { active: boolean }) {
  return (
    <td>
      <span className={styles.status} data-active={active}>
        {active ? "Active" : "Inactive"}
      </span>
    </td>
  );
}
function Actions({ edit, remove }: { edit: () => void; remove: () => void }) {
  return (
    <td>
      <div className={styles.rowActions}>
        <button onClick={edit} type="button">
          Edit
        </button>
        <button className={styles.danger} onClick={remove} type="button">
          Delete
        </button>
      </div>
    </td>
  );
}

function Claims({
  settings,
  edit,
  onOverrideSaved,
}: {
  settings: AdminSettings;
  edit: () => void;
  onOverrideSaved: (userId: string, override: AdminSettings['claimOverrides'][string]) => void;
}) {
  const policyMenu = useRef<HTMLDetailsElement>(null);
  const [employeeEditorOpen, setEmployeeEditorOpen] = useState(false);
  const year = new Date().getFullYear();
  const employees = settings.employees.filter((x) => x.active);
  return (
    <section className={styles.directory}>
      <div className={styles.directoryTitle}>
        <div>
          <p>Claim entitlements</p>
          <h2>Annual employee allowances</h2>
        </div>
        <details
          className={styles.policyActionMenu}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) policyMenu.current?.removeAttribute('open');
          }}
          ref={policyMenu}
        >
          <summary>Edit claim policy</summary>
          <div>
            <button onClick={() => { policyMenu.current?.removeAttribute('open'); edit(); }} type="button">
              Organization policy
            </button>
            <button onClick={() => { policyMenu.current?.removeAttribute('open'); setEmployeeEditorOpen(true); }} type="button">
              Employee-specific entitlement
            </button>
          </div>
        </details>
      </div>
      <div className={styles.policyCards}>
        <article>
          <span>Medical claim</span>
          <strong>
            RM {settings.claimPolicy.medicalAnnualLimit.toFixed(2)}
          </strong>
          <small>Per employee, per year</small>
        </article>
        <article>
          <span>PD claim</span>
          <strong>RM {settings.claimPolicy.pdAnnualLimit.toFixed(2)}</strong>
          <small>Per employee, per year</small>
        </article>
        <article>
          <span>Proration preview</span>
          <strong>
            {settings.claimPolicy.prorateByEmploymentDate
              ? "Enabled"
              : "Disabled"}
          </strong>
          <small>Uses stored employment start dates</small>
        </article>
      </div>
      <div className={styles.claimExplanation}>
        <strong>Employee-based proration</strong>
        <p>
          An Administrator can set each employee’s employment start date in
          Employees. Medical and PD Claims use this date when proration is
          enabled. Employees without a start date receive the full annual limit.
        </p>
      </div>
      <Table
        headers={[
          "Employee",
          "Employment start",
          "Medical entitlement",
          "PD entitlement",
          "Policy",
        ]}
      >
        {employees.map((x) => {
          const policy = effectiveClaimPolicy(x.id, settings);
          const factor = policy.prorateByEmploymentDate
            ? prorata(x.employmentStartDate ?? '', year)
            : 1;
          return (
            <tr key={x.id}>
              <td>
                <strong>{x.name}</strong>
              </td>
              <td>{x.employmentStartDate ?? 'Not set'}</td>
              <td>
                RM{" "}
                {(policy.medicalAnnualLimit * factor).toFixed(2)}
              </td>
              <td>
                RM {(policy.pdAnnualLimit * factor).toFixed(2)}
              </td>
              <td>{Object.keys(settings.claimOverrides[x.id] ?? {}).length ? 'Employee exception' : 'Organization'}</td>
            </tr>
          );
        })}
      </Table>
      <footer className={styles.pagination}>
        <span>
          Showing {employees.length ? 1 : 0}–{employees.length} of{" "}
          {employees.length}
        </span>
      </footer>
      {employeeEditorOpen && (
        <EmployeeClaimOverride
          employees={employees}
          policy={settings.claimPolicy}
          overrides={settings.claimOverrides}
          onSaved={onOverrideSaved}
          onClose={() => {
            setEmployeeEditorOpen(false);
            policyMenu.current?.querySelector('summary')?.focus();
          }}
        />
      )}
    </section>
  );
}
function prorata(joined: string, year: number) {
  const date = new Date(`${joined}T00:00:00`);
  if (!joined || date.getFullYear() < year) return 1;
  if (date.getFullYear() > year) return 0;
  return (12 - date.getMonth()) / 12;
}

function ModalOverlay({
  modal,
  managers,
  settings,
  close,
  save,
}: {
  modal: Modal;
  managers: AdminEmployee[];
  settings: AdminSettings;
  close: () => void;
  save: (next: AdminSettings, text: string) => Promise<void>;
}) {
  const [programme, setProgramme] = useState(
      modal.kind === "programme" ? modal.item : blankProgramme(),
    ),
    [account, setAccount] = useState(
      modal.kind === "account" ? modal.item : blankAccount(),
    ),
    [employee, setEmployee] = useState(
      modal.kind === "employee" ? modal.item : blankEmployee(),
    );
  const [medical, setMedical] = useState(
      String(settings.claimPolicy.medicalAnnualLimit),
    ),
    [pd, setPd] = useState(String(settings.claimPolicy.pdAnnualLimit)),
    [prorate, setProrate] = useState(
      settings.claimPolicy.prorateByEmploymentDate,
    );
  const submit = () => {
    if (modal.kind === "programme") {
      const item = {
        ...programme,
        id: programme.id || makeId("programme"),
        code: programme.code.trim().toUpperCase(),
        name: programme.name.trim(),
      };
      if (!item.code || !item.name) return;
      void save(
        {
          ...settings,
          programmes: programme.id
            ? settings.programmes.map((x) => (x.id === item.id ? item : x))
            : [...settings.programmes, item],
        },
        "Project saved.",
      );
    }
    if (modal.kind === "account") {
      const item = {
        ...account,
        id: account.id || makeId("account"),
        code: account.code.trim().toUpperCase(),
        name: account.name.trim(),
      };
      if (!item.code || !item.name) return;
      void save(
        {
          ...settings,
          accountingCodes: account.id
            ? settings.accountingCodes.map((x) => (x.id === item.id ? item : x))
            : [...settings.accountingCodes, item],
        },
        "Accounting code saved.",
      );
    }
    if (modal.kind === "employee") {
      const item = {
        ...employee,
        id: employee.id || makeId("employee"),
        name: employee.name.trim(),
        email: employee.email.trim().toLowerCase(),
      };
      if (!item.name || !item.email || !item.joinedAt) return;
      void save(
        {
          ...settings,
          employees: employee.id
            ? settings.employees.map((x) => (x.id === item.id ? item : x))
            : [...settings.employees, item],
        },
        "Employee saved.",
      );
    }
    if (modal.kind === "claims")
      void save(
        {
          ...settings,
          claimPolicy: {
            ...settings.claimPolicy,
            medicalAnnualLimit: Math.max(0, Number(medical) || 0),
            pdAnnualLimit: Math.max(0, Number(pd) || 0),
            prorateByEmploymentDate: prorate,
          },
        },
        "Claim policy saved.",
      );
  };
  const title =
    modal.kind === "programme"
      ? `${programme.id ? "Edit" : "Add"} project`
      : modal.kind === "account"
        ? `${account.id ? "Edit" : "Add"} accounting code`
        : modal.kind === "employee"
          ? `${employee.id ? "Edit" : "Add"} employee`
          : "Edit claim entitlements";
  return (
    <div
      className={styles.backdrop}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      role="presentation"
    >
      <section aria-modal="true" className={styles.modal} role="dialog">
        <header>
          <div>
            <p>Administration</p>
            <h2>{title}</h2>
          </div>
          <button aria-label="Close" onClick={close} type="button">
            ×
          </button>
        </header>
        <div className={styles.modalBody}>
          {modal.kind === "programme" && (
            <>
              <Field label="Project code *">
                <input
                  value={programme.code}
                  onChange={(e) =>
                    setProgramme({ ...programme, code: e.target.value })
                  }
                />
              </Field>
              <Field label="Project Name *">
                <input
                  value={programme.name}
                  onChange={(e) =>
                    setProgramme({ ...programme, name: e.target.value })
                  }
                />
              </Field>
              <Field label="Assigned manager">
                <select
                  value={programme.managerId}
                  onChange={(e) =>
                    setProgramme({ ...programme, managerId: e.target.value })
                  }
                >
                  <option value="">Unassigned</option>
                  {managers.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Check
                checked={programme.active}
                set={(active) => setProgramme({ ...programme, active })}
              >
                Project is active
              </Check>
            </>
          )}
          {modal.kind === "account" && (
            <>
              <Field label="Accounting code *">
                <input
                  value={account.code}
                  onChange={(e) =>
                    setAccount({ ...account, code: e.target.value })
                  }
                />
              </Field>
              <Field label="Account name *">
                <input
                  value={account.name}
                  onChange={(e) =>
                    setAccount({ ...account, name: e.target.value })
                  }
                />
              </Field>
              <Field label="Description">
                <textarea
                  rows={3}
                  value={account.description}
                  onChange={(e) =>
                    setAccount({ ...account, description: e.target.value })
                  }
                />
              </Field>
              <Check
                checked={account.active}
                set={(active) => setAccount({ ...account, active })}
              >
                Accounting code is active
              </Check>
            </>
          )}
          {modal.kind === "employee" && (
            <>
              <Field label="Employee name *">
                <input
                  value={employee.name}
                  onChange={(e) =>
                    setEmployee({ ...employee, name: e.target.value })
                  }
                />
              </Field>
              <Field label="Email *">
                <input
                  type="email"
                  value={employee.email}
                  onChange={(e) =>
                    setEmployee({ ...employee, email: e.target.value })
                  }
                />
              </Field>
              <div className={styles.twoFields}>
                <Field label="Role">
                  <select
                    value={employee.role}
                    onChange={(e) =>
                      setEmployee({
                        ...employee,
                        role: e.target.value as AdminEmployee["role"],
                      })
                    }
                  >
                    <option value="staff">Staff</option>
                    <option value="manager">Manager</option>
                    <option value="director">Director</option>
                    <option value="finance">Finance</option>
                  </select>
                </Field>
                <Field label="Joined date *">
                  <input
                    type="date"
                    value={employee.joinedAt}
                    onChange={(e) =>
                      setEmployee({ ...employee, joinedAt: e.target.value })
                    }
                  />
                </Field>
              </div>
              <Field label="Project Name">
                <select
                  value={employee.programmeId}
                  onChange={(e) =>
                    setEmployee({ ...employee, programmeId: e.target.value })
                  }
                >
                  <option value="">Unassigned</option>
                  {settings.programmes
                    .filter((x) => x.active)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.code}
                      </option>
                    ))}
                </select>
              </Field>
              <Check
                checked={employee.active}
                set={(active) => setEmployee({ ...employee, active })}
              >
                Employee is active
              </Check>
            </>
          )}
          {modal.kind === "claims" && (
            <>
              <Field label="Medical annual limit (RM)">
                <input
                  inputMode="decimal"
                  value={medical}
                  onChange={(e) => setMedical(e.target.value)}
                />
              </Field>
              <Field label="PD annual limit (RM)">
                <input
                  inputMode="decimal"
                  value={pd}
                  onChange={(e) => setPd(e.target.value)}
                />
              </Field>
              <Check checked={prorate} set={setProrate}>
                Prorate Medical and PD entitlements by employment start month
              </Check>
              <div className={styles.modalNote}>
                Default: RM500 Medical and RM500 PD per employee. Employees
                without an employment start date use the full annual limit.
              </div>
            </>
          )}
        </div>
        <footer>
          <button className={styles.cancel} onClick={close} type="button">
            Cancel
          </button>
          <button onClick={submit} type="button">
            Save changes
          </button>
        </footer>
      </section>
    </div>
  );
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className={styles.field}>
      <span>{label}</span>
      {children}
    </label>
  );
}

function Check({
  checked,
  set,
  children,
}: {
  checked: boolean;
  set: (value: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className={styles.check}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => set(event.target.checked)}
      />
      {children}
    </label>
  );
}
