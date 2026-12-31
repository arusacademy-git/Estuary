"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { readBetaSession } from "@/lib/auth/beta-accounts";
import {
  canAccessAdministration,
  defaultPaymentWorkflowSettings,
  loadPaymentWorkflowSettings,
  saveInvoiceManagerApproval,
  paymentWorkflowTypes,
  cacheClaimOverride,
  createDefaultAdminSettings,
  effectiveClaimPolicy,
  loadSharedProgrammes,
  savedProjectManagerName,
  saveAdminSettings,
  type AdminAccountingCode,
  type AdminEmployee,
  type AdminProgramme,
  type AdminSettings,
} from "@/features/administration/admin-settings";
import { EmployeeAccessDirectory } from "./employee-access-directory";
import { BulkSheetImport } from "./bulk-sheet-import";
import { AdminActivityLog } from "./admin-activity-log";
import { EmployeeClaimOverride } from "./employee-claim-override";
import { Actions, Directory, PAGE_SIZE, Status, Table } from "./directory";
import { SubprojectDirectory } from "./subproject-directory";
import { PaymentExportPanel } from "./payment-export-panel";
import styles from "./administration.module.css";

type Section =
  | "programmes"
  | "subprojects"
  | "accounting"
  | "employees"
  | "claims"
  | "activity"
  | "payment-exports"
  | "workflows";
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
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const [paymentWorkflows, setPaymentWorkflows] = useState(
    defaultPaymentWorkflowSettings,
  );
  const [workflowReady, setWorkflowReady] = useState(false);
  const [workflowSaving, setWorkflowSaving] = useState(false);
  const [workflowError, setWorkflowError] = useState("");
  const [workflowMessage, setWorkflowMessage] = useState("");
  async function reloadWorkflows() {
    setWorkflowError("");
    setWorkflowReady(false);
    try {
      setPaymentWorkflows(await loadPaymentWorkflowSettings());
      setWorkflowReady(true);
    } catch (error) {
      setWorkflowError(
        error instanceof Error
          ? error.message
          : "Payment approval settings are unavailable.",
      );
    }
  }
  async function toggleInvoiceManager(
    paymentType: "INVOICE_PAYMENT" | "CASH_ADVANCE" | "PETTY_CASH",
  ) {
    if (!allowed || !workflowReady || workflowSaving) return;
    setWorkflowSaving(true);
    setWorkflowError("");
    setWorkflowMessage("");
    try {
      const enabled = !paymentWorkflows.managerApproval[paymentType];
      setPaymentWorkflows(
        await saveInvoiceManagerApproval(enabled, !enabled, paymentType),
      );
      setWorkflowMessage(
        `${paymentType === "PETTY_CASH" ? "Petty Cash" : paymentType === "CASH_ADVANCE" ? "Cash Advance" : "Invoice"} Manager approval is ${enabled ? "on" : "off"} for new requests. Existing requests keep their saved workflow.`,
      );
    } catch (error) {
      setWorkflowError(
        error instanceof Error
          ? error.message
          : "Payment approval setting could not be saved.",
      );
    } finally {
      setWorkflowSaving(false);
    }
  }
  const managers = useMemo(
    () => settings.employees.filter((employee) => employee.active),
    [settings.employees],
  );
  const managerFilters = useMemo(() => {
    const namesById = new Map(managers.map(({ id, name }) => [id, name]));
    for (const project of settings.programmes) {
      if (namesById.has(project.managerId)) continue;
      const name = savedProjectManagerName(project, settings.employees);
      if (name) namesById.set(project.managerId, name);
    }
    return [...namesById];
  }, [managers, settings.employees, settings.programmes]);
  useEffect(() => {
    let active = true;
    void (async () => {
      const access = canAccessAdministration(readBetaSession());
      if (!active) return;
      setAllowed(access);
      if (access) {
        try {
          const loaded = await loadSharedProgrammes();
          const employeeResponse = await fetch(
            "/api/v1/administration/employees",
            { cache: "no-store" },
          );
          const employeeBody = (await employeeResponse.json()) as {
            data?: Array<{
              id: string;
              name: string;
              email: string;
              role: AdminEmployee["role"];
              joinedAt: string;
              employmentStartDate: string | null;
              active: boolean;
            }>;
          };
          if (active)
            setSettings({
              ...loaded,
              employees:
                employeeResponse.ok && employeeBody.data
                  ? employeeBody.data.map((employee) => ({
                      ...employee,
                      programmeId: "",
                    }))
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
      if (access) {
        try {
          const workflow = await loadPaymentWorkflowSettings();
          if (active) {
            setPaymentWorkflows(workflow);
            setWorkflowReady(true);
          }
        } catch (error) {
          if (active)
            setWorkflowError(
              error instanceof Error
                ? error.message
                : "Payment approval settings are unavailable.",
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
    setSaveError("");
    setSaving(true);
    try {
      const saved = await saveAdminSettings(next);
      setSettings(saved);
      setMessage(text);
      setModal(null);
    } catch (caught) {
      const detail =
        caught instanceof Error
          ? caught.message
          : "Administration changes could not be saved.";
      if (modal) setSaveError(detail);
      else setMessage(detail);
    } finally {
      setSaving(false);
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
      } catch {
        /* Keep the current view if the database is unavailable. */
      }
      const detail =
        caught instanceof Error
          ? caught.message
          : "Bulk changes could not be saved.";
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
          <strong>Administrator access</strong>
          <small>Only administrators can change organization settings.</small>
        </aside>
      </header>
      <section className={styles.notice}>
        <strong>
          Administrative changes affect future access and selections.
        </strong>
        <span>
          Employee access, projects, Manager assignments, accounting codes,
          budgets and Claim entitlements are stored in the shared database.
          Existing payment records retain their saved information.
        </span>
      </section>
      {section !== "subprojects" && section !== "workflows" && section !== "payment-exports" && (
        <BulkSheetImport settings={settings} apply={applyBulk} />
      )}
      <div className={styles.tabs} role="tablist">
        {(
          [
            ["programmes", "Projects & managers"],
            ["subprojects", "Subprojects"],
            ["accounting", "Accounting codes"],
            ["employees", "Employees"],
            ["claims", "Claim entitlements"],
            ["workflows", "Payment approvals"],
            ["payment-exports", "Payment exports"],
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
      {section === "payment-exports" && <PaymentExportPanel />}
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
              {managerFilters.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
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
                  {savedProjectManagerName(x, settings.employees) ?? (
                    <span className={styles.muted}>Unassigned</span>
                  )}
                </td>
                <Status active={x.active} />
                <Actions
                  edit={() => setModal({ kind: "programme", item: x })}
                  remove={() => remove("programme", x.id, `project ${x.code}`)}
                />
              </tr>
            ))}
          </Table>
        </Directory>
      )}
      {section === "subprojects" && <SubprojectDirectory />}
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
      {section === "workflows" && (
        <section
          className={styles.directory}
          aria-label="Payment approval settings"
        >
          <div className={styles.directoryTitle}>
            <div>
              <p>Payment workflows</p>
              <h2>Manager approval by payment type</h2>
            </div>
            <button
              type="button"
              onClick={() => void reloadWorkflows()}
              disabled={workflowSaving}
            >
              Reload settings
            </button>
          </div>
          <div className={styles.workflowNotice}>
            <strong>Applies to new submitted requests only.</strong>
            <p>
              When enabled for Invoice, the assigned Manager approves or rejects
              before Director approval. Turning it off later does not change
              requests already submitted. Drafts use the setting in effect when
              submitted.
            </p>
          </div>
          {workflowError && (
            <p className={styles.policyError} role="alert">
              {workflowError}
            </p>
          )}
          {workflowMessage && (
            <p className={styles.feedback} role="status">
              {workflowMessage}
            </p>
          )}
          {!workflowReady && !workflowError && (
            <p role="status">Loading payment approval settings…</p>
          )}
          <Table headers={["Payment type", "Manager approval", "Applies to"]}>
            {paymentWorkflowTypes.map((item) => {
              const noManagerApproval =
                item.type === "TRAVEL_ALLOWANCE" ||
                item.type === "PAYMENT_VOUCHER" ||
                item.type === "EXPENSE_CLAIM";
              const checked = paymentWorkflows.managerApproval[item.type];
              return (
                <tr key={item.type}>
                  <td>
                    <strong>{item.label}</strong>
                  </td>
                  <td>
                    {noManagerApproval ? (
                      <span>Not required</span>
                    ) : (
                      <button
                        className={styles.workflowToggle}
                        type="button"
                        role="switch"
                        aria-checked={checked}
                        aria-label={`Require Manager approval for ${item.label}`}
                        disabled={
                          !item.available || !workflowReady || workflowSaving
                        }
                        data-on={checked}
                        onClick={() => {
                          if (
                            item.type === "INVOICE_PAYMENT" ||
                            item.type === "CASH_ADVANCE" ||
                            item.type === "PETTY_CASH"
                          )
                            void toggleInvoiceManager(item.type);
                        }}
                      >
                        <span aria-hidden="true" />
                        {checked ? "On" : "Off"}
                      </button>
                    )}
                  </td>
                  <td>
                    {item.type === "TRAVEL_ALLOWANCE"
                      ? "Manager requests only"
                      : item.type === "PAYMENT_VOUCHER" || item.type === "EXPENSE_CLAIM"
                        ? "Managers notified only"
                        : item.available
                          ? "New requests only"
                          : "Available after this payment workflow is updated"}
                  </td>
                </tr>
              );
            })}
          </Table>
          <p className={styles.workflowFootnote}>
            Only administrators can change these settings. Director request
            approval and bank approval are unchanged.
          </p>
        </section>
      )}
      {section === "activity" && <AdminActivityLog />}
      {modal && (
        <ModalOverlay
          modal={modal}
          managers={managers}
          settings={settings}
          close={() => {
            if (saving) return;
            setSaveError("");
            setModal(null);
          }}
          save={commit}
          saveError={saveError}
          saving={saving}
        />
      )}
    </main>
  );
}

function Claims({
  settings,
  edit,
  onOverrideSaved,
}: {
  settings: AdminSettings;
  edit: () => void;
  onOverrideSaved: (
    userId: string,
    override: AdminSettings["claimOverrides"][string],
  ) => void;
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
            if (!event.currentTarget.contains(event.relatedTarget))
              policyMenu.current?.removeAttribute("open");
          }}
          ref={policyMenu}
        >
          <summary>Edit claim policy</summary>
          <div>
            <button
              onClick={() => {
                policyMenu.current?.removeAttribute("open");
                edit();
              }}
              type="button"
            >
              Organization policy
            </button>
            <button
              onClick={() => {
                policyMenu.current?.removeAttribute("open");
                setEmployeeEditorOpen(true);
              }}
              type="button"
            >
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
            ? prorata(x.employmentStartDate ?? "", year)
            : 1;
          return (
            <tr key={x.id}>
              <td>
                <strong>{x.name}</strong>
              </td>
              <td>{x.employmentStartDate ?? "Not set"}</td>
              <td>RM {(policy.medicalAnnualLimit * factor).toFixed(2)}</td>
              <td>RM {(policy.pdAnnualLimit * factor).toFixed(2)}</td>
              <td>
                {Object.keys(settings.claimOverrides[x.id] ?? {}).length
                  ? "Employee exception"
                  : "Organization"}
              </td>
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
            policyMenu.current?.querySelector("summary")?.focus();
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
  saveError,
  saving,
}: {
  modal: Modal;
  managers: AdminEmployee[];
  settings: AdminSettings;
  close: () => void;
  save: (next: AdminSettings, text: string) => Promise<void>;
  saveError: string;
  saving: boolean;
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
  const savedManagerId = modal.kind === "programme" ? modal.item.managerId : "";
  const savedManagerName = modal.kind === "programme"
    ? savedProjectManagerName(modal.item, settings.employees)
    : undefined;
  const showSavedManager = savedManagerId && !managers.some((manager) => manager.id === savedManagerId);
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
          {saveError && (
            <p className={styles.notice} role="alert">
              {saveError}
            </p>
          )}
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
                  {showSavedManager && (
                    <option value={savedManagerId}>
                      {savedManagerName} (current assignment)
                    </option>
                  )}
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
          <button disabled={saving} onClick={submit} type="button">
            {saving ? "Saving…" : "Save changes"}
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
