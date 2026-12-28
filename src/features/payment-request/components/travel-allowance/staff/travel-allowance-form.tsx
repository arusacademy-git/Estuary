"use client";

import { type ChangeEvent, useEffect, useMemo, useRef, useState } from "react";

import { createTravelAllowance } from "@/data/payment-requests/travel-allowance/api";
import { notifyTravelAllowanceSubmitted } from "@/features/payment-request/notifications/travel-allowance-notifications";
import { ManualDraftConfirmation } from "../../shared/manual-draft-confirmation";
import { ManualDraftStatus } from "../../shared/manual-draft-status";
import { useManualFormDraft } from "@/features/payment-request/components/shared/use-manual-form-draft";
import { useRequesterProfile } from "@/features/payment-request/components/shared/use-requester-contact";
import { ProjectBudgetWarning } from "@/features/payment-request/components/shared/project-budget-warning";
import {
  type TravelAllowanceValidationErrors,
  validateTravelAllowance,
} from "@/domain/payment-requests/travel-allowance/validation";
import { hasValidationErrors } from "@/domain/validation/common-validation";
import {
  FieldError,
  invalidFieldProps,
} from "@/features/validation/field-error";
import type {
  PaymentRequestDocument,
  TravelAllowanceLine,
  TravelAllowanceRecord,
  TravelMealType,
} from "@/domain/payment-requests/travel-allowance/types";
import {
  TRAVEL_MEAL_RATES,
  travelLineMealSubtotal,
  travelLineTotal,
} from "@/domain/payment-requests/travel-allowance/types";
import { readBetaSession } from "@/lib/auth/beta-accounts";
import { useActiveDirectors } from "@/features/payment-request/components/shared/use-active-directors";
import {
  projectManagersFor,
  useProjectManagerDirectory,
} from "@/features/payment-request/components/shared/use-project-manager-directory";
import type { InvoiceSubprojectChoices } from "@/features/administration/subprojects";
import { TravelEntryDialog } from "./travel-entry-dialog";
import { isProjectManagerAccount } from "@/features/administration/admin-settings";
import { EMPLOYEE_OPTIONS } from "@/shared/constants/employee-options";
import { TravelAllowanceConfirmation } from "./travel-allowance-confirmation";
import { TravelAllowanceGroupedTable } from "../travel-allowance-grouped-table";
import styles from "./travel-allowance.module.css";

const MAX_LINES = 100;
const MAX_DOCUMENT_SIZE = 2.5 * 1024 * 1024;
const meals: TravelMealType[] = ["BREAKFAST", "LUNCH", "DINNER"];
type EditableTravelLine = TravelAllowanceLine & { groupId?: string };

function today() {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
}

function uniqueId(prefix = "line") {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${prefix}-${Date.now()}-${Math.random()}`;
}

function newLine(employeeId = "", employeeName = ""): EditableTravelLine {
  const id = uniqueId();
  return {
    id,
    groupId: id,
    travelDate: "",
    employeeId,
    employeeName,
    projectName: "",
    projectSubCode: "",
    isOtherProject: false,
    reason: "",
    meals: [],
    specialAllowance: 0,
  };
}

function submissionLine(line: EditableTravelLine): TravelAllowanceLine {
  const copy = {
    ...line,
    entryGroupId: line.groupId ?? line.entryGroupId ?? line.id,
  };
  delete copy.groupId;
  return copy;
}

function money(value: number) {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(value);
}

function readDocument(file: File): Promise<PaymentRequestDocument> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve({
            id: `${file.name}-${file.size}-${file.lastModified}`,
            fileName: file.name,
            mimeType: file.type,
            size: file.size,
            dataUrl: reader.result,
          })
        : reject(new Error(`${file.name} could not be read.`));
    reader.onerror = () => reject(new Error(`${file.name} could not be read.`));
    reader.readAsDataURL(file);
  });
}

function ManagerTravelAllowanceForm({
  mode = "manager",
  initialRecord,
}: {
  mode?: "staff" | "manager";
  initialRecord?: TravelAllowanceRecord;
}) {
  const requestMode = initialRecord?.requesterRole ?? mode;
  const [account] = useState(() => readBetaSession());
  const [requestDate, setRequestDate] = useState(
    initialRecord?.requestDate ?? today(),
  );
  const { contact, setContact, position } = useRequesterProfile(
    account?.id,
    initialRecord?.contact,
  );
  const requesterPosition = position || account?.position || "";
  const [projectDirectorId, setProjectDirectorId] = useState(
    initialRecord?.projectDirectorId ?? "",
  );
  const [lines, setLines] = useState<EditableTravelLine[]>(
    () =>
      initialRecord?.lines.map((line) => ({
        ...line,
        groupId: line.entryGroupId ?? line.id,
      })) ?? [],
  );
  const [documents, setDocuments] = useState<PaymentRequestDocument[]>(
    initialRecord?.supportingDocuments ?? [],
  );
  const [remarks, setRemarks] = useState(initialRecord?.remarks ?? "");
  const [stage, setStage] = useState<"FORM" | "REVIEW" | "CONFIRMATION">(
    "FORM",
  );
  const [draftSaved, setDraftSaved] = useState(false);
  const [record, setRecord] = useState<TravelAllowanceRecord | null>(null);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] =
    useState<TravelAllowanceValidationErrors>({});
  const formRef = useRef<HTMLFormElement>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [editingGroup, setEditingGroup] = useState<string | null>(null);
  const beforeEdit = useRef<EditableTravelLine[]>([]);

  const { directors: allDirectors, directorDirectoryError } =
    useActiveDirectors(account);
  const directors = allDirectors.filter((d) => d.id !== account?.id);
  const isDirector = account?.role === "director";
  const projects = useProjectManagerDirectory();
  const availableProjects = projects.map((project) => project.code);
  const managers = projectManagersFor(
    projects,
    lines.map((line) => line.projectName),
  );
  const assignedManagerIds = managers.map((manager) => manager.id);
  const managerApproverId = account?.id ?? "";
  const employees = EMPLOYEE_OPTIONS;
  const [subprojects, setSubprojects] = useState<
    Record<string, { data?: InvoiceSubprojectChoices; error?: string }>
  >({});
  const [directoryVersion, setDirectoryVersion] = useState(0);
  const projectKey = [
    ...new Set(
      lines
        .map((line) => line.projectName.trim().toUpperCase())
        .filter(Boolean),
    ),
  ]
    .sort()
    .join("|");
  useEffect(() => {
    const refresh = () => setDirectoryVersion((v) => v + 1);
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    for (const projectCode of projectKey.split("|").filter(Boolean)) {
      void fetch(
        `/api/v1/administration/subprojects?routing=1&projectCode=${encodeURIComponent(projectCode)}`,
        { cache: "no-store", signal: controller.signal },
      )
        .then(async (response) => {
          const body = await response.json();
          if (!response.ok)
            throw Error(body.message || "Unable to load project sub-codes.");
          const data = body.data as InvoiceSubprojectChoices;
          if (
            data?.projectCode?.toUpperCase() !== projectCode ||
            !Array.isArray(data.options)
          )
            throw Error("Unable to load project sub-codes.");
          return data;
        })
        .then((data) => {
          if (!controller.signal.aborted)
            setSubprojects((current) => ({
              ...current,
              [projectCode]: { data },
            }));
        })
        .catch((error) => {
          if (!controller.signal.aborted)
            setSubprojects((current) => ({
              ...current,
              [projectCode]: {
                error:
                  error instanceof Error
                    ? error.message
                    : "Unable to load project sub-codes.",
              },
            }));
        });
    }
    return () => controller.abort();
  }, [projectKey, directoryVersion]);
  const draft = useManualFormDraft({
    paymentType: "TRAVEL_ALLOWANCE",
    requesterId: account?.id,
    disabled: Boolean(initialRecord),
    getSnapshot: () => ({
      requestDate,
      contact,
      projectDirectorId,
      managerApproverId,
      lines,
      documents,
      remarks,
    }),
    restoreSnapshot: (value: {
      requestDate?: string;
      contact?: string;
      projectDirectorId?: string;
      lines?: EditableTravelLine[];
      documents?: PaymentRequestDocument[];
      remarks?: string;
    }) => {
      if (value.requestDate) setRequestDate(value.requestDate);
      setContact(value.contact?.trim() ? value.contact : undefined);
      setProjectDirectorId(value.projectDirectorId ?? "");
      setLines(
        (value.lines ?? []).map((line) => ({
          ...line,
          groupId: line.groupId ?? line.id,
        })),
      );
      setDocuments(value.documents ?? []);
      setRemarks(value.remarks ?? "");
    },
  });
  const total = useMemo(
    () => lines.reduce((sum, line) => sum + travelLineTotal(line), 0),
    [lines],
  );

  function updateLine(id: string, patch: Partial<TravelAllowanceLine>) {
    if ("projectName" in patch)
      patch = { ...patch, projectSubCode: "", projectSubproject: undefined };
    setLines((current) =>
      current.map((line) => {
        const target = current.find((item) => item.id === id);
        return line.groupId === target?.groupId ? { ...line, ...patch } : line;
      }),
    );
    const fields = Object.keys(patch) as Array<keyof TravelAllowanceLine>;
    setFieldErrors((current) => {
      if (!current.lines) return current;
      const nextLines = { ...current.lines };
      const target = lines.find((line) => line.id === id);
      lines
        .filter(
          (line) =>
            (line.groupId ?? line.id) === (target?.groupId ?? target?.id),
        )
        .forEach((line) => {
          const currentLine = nextLines[line.id];
          if (!currentLine) return;
          const nextLine = { ...currentLine };
          if (fields.includes("employeeId")) nextLine.employeeId = undefined;
          if (fields.includes("travelDate")) nextLine.travelDate = undefined;
          if (fields.includes("projectName")) nextLine.projectName = undefined;
          if (fields.includes("projectSubCode"))
            nextLine.projectSubCode = undefined;
          if (fields.includes("reason")) nextLine.reason = undefined;
          if (fields.includes("meals")) nextLine.allowance = undefined;
          if (fields.includes("specialAllowance")) {
            nextLine.allowance = undefined;
            nextLine.specialAllowance = undefined;
            nextLine.specialAllowanceReason = undefined;
          }
          if (fields.includes("specialAllowanceReason")) {
            nextLine.specialAllowanceReason = undefined;
          }
          nextLines[line.id] = nextLine;
        });
      return { ...current, lines: nextLines };
    });
  }

  function clearFieldError(field: keyof TravelAllowanceValidationErrors) {
    if (!fieldErrors[field]) return;
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  }

  function toggleGroupEmployee(line: EditableTravelLine, employeeId: string) {
    const employee = employees.find((item) => item.id === employeeId);
    if (!employee) return;
    const groupId = line.groupId ?? line.id;
    setLines((current) => {
      const group = current.filter(
        (item) => (item.groupId ?? item.id) === groupId,
      );
      const existing = group.find((item) => item.employeeId === employeeId);
      if (existing) {
        if (group.length === 1) {
          return current.map((item) =>
            item.id === existing.id
              ? { ...item, employeeId: "", employeeName: "" }
              : item,
          );
        }
        return current.filter((item) => item.id !== existing.id);
      }
      const template = group[0] ?? line;
      if (!template.employeeId) {
        return current.map((item) =>
          item.id === template.id
            ? { ...item, groupId, employeeId, employeeName: employee.name }
            : item,
        );
      }
      if (current.length >= MAX_LINES) return current;
      return [
        ...current,
        {
          ...template,
          id: uniqueId(),
          groupId,
          employeeId,
          employeeName: employee.name,
        },
      ];
    });
    setFieldErrors((current) => {
      if (!current.lines) return current;
      const groupId = line.groupId ?? line.id;
      return {
        ...current,
        lines: Object.fromEntries(
          Object.entries(current.lines).map(([id, errors]) => [
            id,
            lines.some(
              (item) => item.id === id && (item.groupId ?? item.id) === groupId,
            )
              ? { ...errors, employeeId: undefined }
              : errors,
          ]),
        ),
      };
    });
  }

  function toggleMeal(line: TravelAllowanceLine, meal: TravelMealType) {
    updateLine(line.id, {
      meals: line.meals.includes(meal)
        ? line.meals.filter((item) => item !== meal)
        : [...line.meals, meal],
    });
  }

  async function selectDocuments(event: ChangeEvent<HTMLInputElement>) {
    setError("");
    const selected = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    const invalid = selected.find(
      (file) =>
        !["application/pdf", "image/png", "image/jpeg"].includes(file.type),
    );
    if (invalid)
      return setError(`${invalid.name} is not supported. Use PDF, PNG or JPG.`);
    const size = [...documents, ...selected].reduce(
      (sum, item) => sum + item.size,
      0,
    );
    if (size > MAX_DOCUMENT_SIZE)
      return setError(
        "Supporting documents must be smaller than 2.5 MB combined for local testing.",
      );
    try {
      const next = await Promise.all(selected.map(readDocument));
      setDocuments((current) => [...current, ...next]);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The documents could not be read.",
      );
    }
  }

  function accountValidationMessage() {
    if (
      !account ||
      (requestMode === "staff"
        ? account.role !== "staff"
        : !(isDirector || isProjectManagerAccount(account)))
    )
      return `Sign in using a ${requestMode === "staff" ? "Staff" : "Manager"} account.`;
    return null;
  }

  function validate() {
    const errors = validateTravelAllowance({
      requestMode,
      requestDate,
      contact,
      managerApproverId,
      projectDirectorId,
      lines: lines.map((line) => ({
        ...line,
        projectSubCode: line.projectSubCode ?? "",
      })),
      availableProjects,
      isDirector,
      assignedManagerCount: assignedManagerIds.length,
      projectSubCodeOptions: Object.fromEntries(
        Object.entries(subprojects).map(([code, value]) => [
          code,
          value.data?.options.map((option) => option.suffix) ?? [],
        ]),
      ),
    });
    if (requestMode === "manager" && !managerApproverId) {
      errors.managerApproverId =
        managers.length > 1
          ? "Submit separate requests for projects with different Managers."
          : "Select a project with a Manager assigned in Administration.";
    }
    if (
      !initialRecord &&
      projectDirectorId &&
      !directors.some((director) => director.id === projectDirectorId)
    ) {
      errors.projectDirectorId =
        "Choose an active Director from Administration.";
    }
    return errors;
  }

  function openEntry(groupId?: string) {
    beforeEdit.current = lines;
    setFieldErrors({});
    if (groupId) {
      setEditingGroup(groupId);
      return;
    }
    if (lines.length >= MAX_LINES) return;
    const next = newLine();
    setLines((current) => [...current, next]);
    setEditingGroup(next.groupId ?? next.id);
  }

  function cancelEntry() {
    setLines(beforeEdit.current);
    setEditingGroup(null);
    setFieldErrors({});
  }

  function saveEntry(another: boolean) {
    const errors = validate();
    const entryErrors = Object.fromEntries(
      Object.entries(errors.lines ?? {}).filter(([id]) =>
        lines.some(
          (line) =>
            line.id === id && (line.groupId ?? line.id) === editingGroup,
        ),
      ),
    );
    if (
      Object.values(entryErrors).some((value) => hasValidationErrors(value))
    ) {
      setFieldErrors({ lines: entryErrors });
      return;
    }
    setFieldErrors({});
    if (another && lines.length < MAX_LINES) {
      beforeEdit.current = lines;
      const next = newLine();
      setLines((current) => [...current, next]);
      setEditingGroup(next.id);
    } else {
      setEditingGroup(null);
    }
  }

  function review(event: React.FormEvent) {
    event.preventDefault();
    const accountMessage = accountValidationMessage();
    if (accountMessage) return setError(accountMessage);
    setError("");
    const nextFieldErrors = validate();
    if (hasValidationErrors(nextFieldErrors)) {
      setFieldErrors(nextFieldErrors);
      const invalidLine = lines.find((line) =>
        hasValidationErrors(nextFieldErrors.lines?.[line.id]),
      );
      if (invalidLine) {
        beforeEdit.current = lines;
        setEditingGroup(invalidLine.groupId ?? invalidLine.id);
      }
      requestAnimationFrame(() => {
        formRef.current
          ?.querySelector<HTMLElement>('[aria-invalid="true"]')
          ?.focus();
      });
      return;
    }
    setFieldErrors({});
    setStage("REVIEW");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit() {
    const accountMessage = accountValidationMessage();
    const nextFieldErrors = validate();
    if (accountMessage || hasValidationErrors(nextFieldErrors) || !account) {
      setFieldErrors(nextFieldErrors);
      setError(accountMessage ?? "");
      setStage("FORM");
      return;
    }
    setIsSaving(true);
    try {
      const input = {
        organizationId: "beta-arus-org",
        requestDate,
        requesterId: account.id,
        requesterName: account.name,
        requesterRole: requestMode,
        requesterPosition,
        contact: contact.trim(),
        managerApproverId,
        projectDirectorId,
        currency: "MYR",
        lines: lines.map(submissionLine),
        supportingDocuments: documents,
        remarks: remarks.trim() || undefined,
      } as const;
      const created = await createTravelAllowance(input);
      notifyTravelAllowanceSubmitted(created, account);
      await draft.clearDraft();
      setRecord(created);
      setStage("CONFIRMATION");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The Travel Allowance could not be saved.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  if (draftSaved) {
    return (
      <ManualDraftConfirmation
        createHref="/beta/payment-requests/travel-allowance/new"
        paymentType="TRAVEL_ALLOWANCE"
        recordsHref="/beta/payment-records/travel-allowances?scope=mine"
      />
    );
  }

  if (stage === "CONFIRMATION" && record) {
    return (
      <TravelAllowanceConfirmation
        request={record}
        onCreateAnother={() =>
          window.location.assign("/beta/payment-requests/travel-allowance/new")
        }
      />
    );
  }

  if (stage === "REVIEW") {
    return (
      <TravelAllowanceReview
        accountName={account?.name ?? ""}
        requesterPosition={requesterPosition}
        contact={contact}
        directorName={
          directors.find((item) => item.id === projectDirectorId)?.name ?? ""
        }
        lines={lines}
        remarks={remarks}
        requestDate={requestDate}
        total={total}
        isSaving={isSaving}
        onBack={() => setStage("FORM")}
        onSubmit={submit}
      />
    );
  }

  return (
    <main className={`${styles.page} ${styles.travelPrototype}`}>
      <header className={styles.pageHeader}>
        <div>
          <p>
            <b>TA</b> Travel Allowance · On behalf of Staff
          </p>
          <h1>
            {initialRecord
              ? `Edit ${initialRecord.requestNumber}`
              : "New Travel Allowance request"}
          </h1>
          <span>
            Enter each project-travel meal allowance. Estuary will calculate and
            generate the official TA form.
          </span>
        </div>
        <strong>Draft</strong>
      </header>
      {initialRecord && (
        <div className={styles.error} role="status">
          <strong>This request was returned for correction.</strong>
          <p>
            {initialRecord.financeReturnRemarks ??
              initialRecord.directorReturnRemarks ??
              initialRecord.managerReturnRemarks ??
              "Update the request and resubmit it for approval."}
          </p>
        </div>
      )}
      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}
      <form
        className={styles.travelFormLayout}
        noValidate
        onSubmit={review}
        ref={formRef}
      >
        <ProjectBudgetWarning
          accountId={account?.id}
          allocations={lines.map((line) => ({
            projectReference: line.projectName,
            amount: travelLineTotal(line),
          }))}
        />
        <div className={styles.travelMainCard}>
          <section className={styles.section}>
            <div className={styles.sectionHeading}>
              <span className={styles.sectionNumber}>1</span>
              <div>
                <h2>Requester and approval</h2>
                <p>
                  {requestMode === "manager"
                    ? isDirector
                      ? "You are submitting this request as Director."
                      : "You are submitting this request on behalf of Staff."
                    : "Your profile is used as the requester."}
                </p>
              </div>
            </div>
            <div className={styles.fields}>
              <label>
                <span>
                  Request date <em>*</em>
                </span>
                <input
                  {...invalidFieldProps(
                    "travel-request-date-error",
                    fieldErrors.requestDate,
                  )}
                  type="date"
                  value={requestDate}
                  onChange={(event) => {
                    setRequestDate(event.target.value);
                    clearFieldError("requestDate");
                  }}
                />
                <FieldError id="travel-request-date-error">
                  {fieldErrors.requestDate}
                </FieldError>
              </label>
              <label>
                <span>
                  {requestMode === "manager"
                    ? isDirector
                      ? "Submitted by Director"
                      : "Submitted by Manager"
                    : "Staff name"}
                </span>
                <input disabled value={account?.name ?? "Loading…"} />
              </label>
              <label>
                <span>Position</span>
                <input disabled value={requesterPosition || "Loading…"} />
              </label>
              <label>
                <span>
                  Contact <em>*</em>
                </span>
                <input
                  {...invalidFieldProps(
                    "travel-contact-error",
                    fieldErrors.contact,
                  )}
                  placeholder="Phone number or extension"
                  value={contact}
                  onChange={(event) => {
                    setContact(event.target.value);
                    clearFieldError("contact");
                  }}
                />
                <FieldError id="travel-contact-error">
                  {fieldErrors.contact}
                </FieldError>
              </label>
              <label>
                <span>
                  Requesting Manager <em>*</em>
                </span>
                <input
                  {...invalidFieldProps(
                    "travel-manager-error",
                    fieldErrors.managerApproverId,
                  )}
                  readOnly
                  value={account?.name ?? ""}
                  placeholder="Signed-in requester"
                />
                <FieldError id="travel-manager-error">
                  {fieldErrors.managerApproverId}
                </FieldError>
              </label>
              <label>
                <span>Assigned Project Managers</span>
                <input
                  readOnly
                  value={managers.map((manager) => manager.name).join(", ")}
                  placeholder={lines.some((line) => line.projectName)
                    ? "No Project Manager assigned"
                    : "Select a project first"}
                />
              </label>
              <label>
                <span>
                  Project Director in charge <em>*</em>
                </span>
                <select
                  {...invalidFieldProps(
                    "travel-director-error",
                    fieldErrors.projectDirectorId,
                  )}
                  value={projectDirectorId}
                  onChange={(event) => {
                    setProjectDirectorId(event.target.value);
                    clearFieldError("projectDirectorId");
                  }}
                >
                  <option value="">Choose a Director</option>
                  {initialRecord?.projectDirectorId &&
                    !directors.some(
                      (director) =>
                        director.id === initialRecord.projectDirectorId,
                    ) && (
                      <option value={initialRecord.projectDirectorId}>
                        {initialRecord.projectDirectorId} (previously assigned)
                      </option>
                    )}
                  {directors.map((director) => (
                    <option key={director.id} value={director.id}>
                      {director.name} - {director.position}
                    </option>
                  ))}
                </select>
                <FieldError id="travel-director-error">
                  {fieldErrors.projectDirectorId || directorDirectoryError}
                </FieldError>
              </label>
            </div>
          </section>
          <section className={styles.entriesSection}>
            <div className={styles.entriesHeading}>
              <span className={styles.sectionNumber}>2</span>
              <div>
                <h2>Travel entries</h2>
                <p>
                  Select one or more employees per entry. Duplicates keep the
                  same project by default and start with a blank travel date;
                  change the employee, project or date when needed. Up to{" "}
                  {MAX_LINES} rows are supported.
                </p>
              </div>
              <button
                type="button"
                disabled={lines.length >= MAX_LINES}
                onClick={() => openEntry()}
              >
                + Add entry
              </button>
            </div>
            {!lines.length && (
              <div className={styles.entryEmpty}>
                <strong>No travel entry added yet</strong>
                <p>
                  Add the first travel date, who travelled and which meals to
                  claim.
                </p>
                <button type="button" onClick={() => openEntry()}>
                  + Add entry
                </button>
              </div>
            )}
            {lines.length > 0 && (
              <div className={styles.entryTableWrap}>
                <table className={styles.entryTable}>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Employees</th>
                      <th>Project · sub-project</th>
                      <th>Meals</th>
                      <th>Total</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines
                      .filter(
                        (line, index, current) =>
                          current.findIndex(
                            (item) =>
                              (item.groupId ?? item.id) ===
                              (line.groupId ?? line.id),
                          ) === index,
                      )
                      .map((line) => {
                        const groupId = line.groupId ?? line.id,
                          group = lines.filter(
                            (item) => (item.groupId ?? item.id) === groupId,
                          );
                        return (
                          <tr key={groupId}>
                            <td>{line.travelDate || "Date needed"}</td>
                            <td>
                              {group
                                .map((item) => item.employeeName)
                                .filter(Boolean)
                                .join(", ") || "Employee needed"}
                              <small>
                                {group.filter((item) => item.employeeId).length}{" "}
                                employee(s)
                              </small>
                            </td>
                            <td>
                              <strong>
                                {line.projectName || "Project needed"}
                              </strong>
                              <small>
                                {line.projectSubCode || "Sub-code needed"}
                              </small>
                              <small>{line.reason}</small>
                            </td>
                            <td>
                              {line.meals.map((meal) => (
                                <span className={styles.mealTag} key={meal}>
                                  {meal[0] + meal.slice(1).toLowerCase()}
                                </span>
                              ))}
                            </td>
                            <td>
                              <strong>
                                {money(
                                  group.reduce(
                                    (sum, item) => sum + travelLineTotal(item),
                                    0,
                                  ),
                                )}
                              </strong>
                              {line.specialAllowance > 0 && (
                                <small>Incl. special allowance</small>
                              )}
                            </td>
                            <td>
                              <div className={styles.tableActions}>
                                <button
                                  type="button"
                                  onClick={() => openEntry(groupId)}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    lines.length + group.length > MAX_LINES
                                  }
                                  onClick={() => {
                                    beforeEdit.current = lines;
                                    const nextId = uniqueId("group");
                                    setLines((current) => [
                                      ...current,
                                      ...group.map((item) => ({
                                        ...item,
                                        id: uniqueId(),
                                        groupId: nextId,
                                        travelDate: "",
                                      })),
                                    ]);
                                    setEditingGroup(nextId);
                                    setFieldErrors({});
                                  }}
                                >
                                  Duplicate
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setLines((current) =>
                                      current.filter(
                                        (item) =>
                                          (item.groupId ?? item.id) !== groupId,
                                      ),
                                    )
                                  }
                                >
                                  Remove
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            )}
            {fieldErrors.lines?.request?.employeeId && (
              <p role="alert">{fieldErrors.lines.request.employeeId}</p>
            )}
            {editingGroup && (
              <TravelEntryDialog
                onCancel={cancelEntry}
                onSave={saveEntry}
                canAddAnother={lines.length < MAX_LINES}
                title={
                  beforeEdit.current.some(
                    (line) => (line.groupId ?? line.id) === editingGroup,
                  )
                    ? "Edit travel entry"
                    : "Add travel entry"
                }
                total={money(
                  lines
                    .filter(
                      (line) => (line.groupId ?? line.id) === editingGroup,
                    )
                    .reduce((sum, line) => sum + travelLineTotal(line), 0),
                )}
              >
                <div className={styles.entryList}>
                  {lines
                    .filter(
                      (line) => (line.groupId ?? line.id) === editingGroup,
                    )
                    .filter(
                      (line, index, current) =>
                        current.findIndex(
                          (item) =>
                            (item.groupId ?? item.id) ===
                            (line.groupId ?? line.id),
                        ) === index,
                    )
                    .map((line, index) => {
                      const groupId = line.groupId ?? line.id;
                      const groupLines = lines.filter(
                        (item) => (item.groupId ?? item.id) === groupId,
                      );
                      const groupErrors = groupLines
                        .map((item) => fieldErrors.lines?.[item.id])
                        .find((item) => hasValidationErrors(item));
                      return (
                        <article className={styles.entryCard} key={line.id}>
                          <div className={styles.entryTop}>
                            <strong>Entry {index + 1}</strong>
                            <div className={styles.entryActions}>
                              <button
                                type="button"
                                disabled={lines.length >= MAX_LINES}
                                onClick={() => {
                                  const nextGroupId = uniqueId("group");
                                  setLines((current) => [
                                    ...current,
                                    ...groupLines.map((item) => ({
                                      ...item,
                                      id: uniqueId(),
                                      groupId: nextGroupId,
                                      travelDate: "",
                                    })),
                                  ]);
                                }}
                              >
                                Duplicate
                              </button>
                              <button
                                type="button"
                                disabled={lines.length === groupLines.length}
                                onClick={() =>
                                  setLines((current) =>
                                    current.filter(
                                      (item) =>
                                        (item.groupId ?? item.id) !== groupId,
                                    ),
                                  )
                                }
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                          <div className={styles.entryFields}>
                            {requestMode === "manager" ? (
                              <div
                                className={`${styles.full} ${styles.employeePicker}`}
                              >
                                <span>
                                  Employee name <em>*</em>
                                </span>
                                <details
                                  {...invalidFieldProps(
                                    `${line.id}-travel-employee-error`,
                                    groupErrors?.employeeId,
                                  )}
                                  tabIndex={
                                    groupErrors?.employeeId ? -1 : undefined
                                  }
                                >
                                  <summary>
                                    {groupLines.some((item) => item.employeeId)
                                      ? `${groupLines.filter((item) => item.employeeId).length} employee${groupLines.filter((item) => item.employeeId).length === 1 ? "" : "s"} selected`
                                      : "Choose one or more employees"}
                                  </summary>
                                  <div className={styles.employeeOptions}>
                                    {employees.map((employee) => (
                                      <label key={employee.id}>
                                        <input
                                          type="checkbox"
                                          checked={groupLines.some(
                                            (item) =>
                                              item.employeeId === employee.id,
                                          )}
                                          onChange={() =>
                                            toggleGroupEmployee(
                                              line,
                                              employee.id,
                                            )
                                          }
                                        />
                                        <span>
                                          <strong>{employee.name}</strong>
                                        </span>
                                      </label>
                                    ))}
                                  </div>
                                </details>
                                <FieldError
                                  id={`${line.id}-travel-employee-error`}
                                >
                                  {groupErrors?.employeeId}
                                </FieldError>
                                <div className={styles.employeeChips}>
                                  {groupLines
                                    .filter((item) => item.employeeId)
                                    .map((item) => (
                                      <button
                                        key={item.employeeId}
                                        type="button"
                                        onClick={() =>
                                          toggleGroupEmployee(
                                            line,
                                            item.employeeId,
                                          )
                                        }
                                      >
                                        {item.employeeName}{" "}
                                        <span aria-hidden="true">×</span>
                                      </button>
                                    ))}
                                </div>
                              </div>
                            ) : (
                              <label className={styles.full}>
                                <span>
                                  Employee name <em>*</em>
                                </span>
                                <select
                                  {...invalidFieldProps(
                                    `${line.id}-travel-employee-error`,
                                    groupErrors?.employeeId,
                                  )}
                                  value={line.employeeId}
                                  onChange={(event) => {
                                    const employee = employees.find(
                                      (item) => item.id === event.target.value,
                                    );
                                    updateLine(line.id, {
                                      employeeId: employee?.id ?? "",
                                      employeeName: employee?.name ?? "",
                                    });
                                  }}
                                >
                                  <option value="">Choose an employee</option>
                                  {line.employeeId &&
                                    !employees.some(
                                      (employee) =>
                                        employee.id === line.employeeId,
                                    ) && (
                                      <option value={line.employeeId}>
                                        {line.employeeName || "Saved employee"}
                                      </option>
                                    )}
                                  {employees.map((employee) => (
                                    <option
                                      key={employee.id}
                                      value={employee.id}
                                    >
                                      {employee.name}
                                    </option>
                                  ))}
                                </select>
                                <FieldError
                                  id={`${line.id}-travel-employee-error`}
                                >
                                  {groupErrors?.employeeId}
                                </FieldError>
                              </label>
                            )}
                            <label>
                              <span>
                                Travel date <em>*</em>
                              </span>
                              <input
                                {...invalidFieldProps(
                                  `${line.id}-travel-date-error`,
                                  groupErrors?.travelDate,
                                )}
                                type="date"
                                value={line.travelDate}
                                onChange={(event) =>
                                  updateLine(line.id, {
                                    travelDate: event.target.value,
                                  })
                                }
                              />
                              <FieldError id={`${line.id}-travel-date-error`}>
                                {groupErrors?.travelDate}
                              </FieldError>
                            </label>
                            <label>
                              <span>
                                Project Name <em>*</em>
                              </span>
                              <select
                                {...invalidFieldProps(
                                  `${line.id}-travel-project-error`,
                                  groupErrors?.projectName,
                                )}
                                value={
                                  line.isOtherProject
                                    ? "OTHER"
                                    : line.projectName
                                }
                                onChange={(event) => {
                                  const value = event.target.value;
                                  updateLine(
                                    line.id,
                                    value === "OTHER"
                                      ? {
                                          isOtherProject: true,
                                          projectName: "",
                                        }
                                      : {
                                          isOtherProject: false,
                                          projectName: value,
                                        },
                                  );
                                }}
                              >
                                <option value="">Choose a project</option>
                                {availableProjects.map((project) => (
                                  <option key={project} value={project}>
                                    {project}
                                  </option>
                                ))}
                                {isDirector && (
                                  <option value="OTHER">Other</option>
                                )}
                              </select>
                              {line.isOtherProject && (
                                <input
                                  aria-label="Other Project Name"
                                  placeholder="Enter the Project Name"
                                  value={line.projectName}
                                  onChange={(event) =>
                                    updateLine(line.id, {
                                      isOtherProject: true,
                                      projectName: event.target.value,
                                    })
                                  }
                                />
                              )}
                              <FieldError
                                id={`${line.id}-travel-project-error`}
                              >
                                {groupErrors?.projectName}
                              </FieldError>
                            </label>
                            <label>
                              <span>
                                Sub-project code <em>*</em>
                              </span>
                              <select
                                aria-label="Sub-project code"
                                value={line.projectSubCode ?? ""}
                                disabled={
                                  !subprojects[
                                    line.projectName.trim().toUpperCase()
                                  ]?.data
                                }
                                {...invalidFieldProps(
                                  `${line.id}-travel-sub-code-error`,
                                  groupErrors?.projectSubCode,
                                )}
                                onChange={(event) =>
                                  updateLine(line.id, {
                                    projectSubCode: event.target.value,
                                  })
                                }
                              >
                                <option value="">
                                  {line.projectName.trim()
                                    ? "Select sub-project code"
                                    : "Select a project first"}
                                </option>
                                {(
                                  subprojects[
                                    line.projectName.trim().toUpperCase()
                                  ]?.data?.options ?? []
                                ).map((option) => (
                                  <option
                                    key={option.suffix}
                                    value={option.suffix}
                                  >
                                    {option.code} · {option.name}
                                  </option>
                                ))}
                              </select>
                              {line.projectName &&
                                !subprojects[
                                  line.projectName.trim().toUpperCase()
                                ]?.data && (
                                  <small
                                    role={
                                      subprojects[
                                        line.projectName.trim().toUpperCase()
                                      ]?.error
                                        ? "alert"
                                        : undefined
                                    }
                                  >
                                    {subprojects[
                                      line.projectName.trim().toUpperCase()
                                    ]?.error ||
                                      "Loading project sub-codes…"}{" "}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDirectoryVersion((v) => v + 1)
                                      }
                                    >
                                      Retry sub-codes
                                    </button>
                                  </small>
                                )}
                              {subprojects[
                                line.projectName.trim().toUpperCase()
                              ]?.data?.options.length === 0 && (
                                <small>
                                  No active sub-codes are available for this
                                  project. Ask an administrator to activate one.
                                </small>
                              )}
                              <FieldError
                                id={`${line.id}-travel-sub-code-error`}
                              >
                                {groupErrors?.projectSubCode}
                              </FieldError>
                            </label>
                            <label className={styles.reason}>
                              <span>
                                Reason for meal allowance <em>*</em>
                              </span>
                              <input
                                {...invalidFieldProps(
                                  `${line.id}-travel-reason-error`,
                                  groupErrors?.reason,
                                )}
                                placeholder="Example: Cohort workshop"
                                value={line.reason}
                                onChange={(event) =>
                                  updateLine(line.id, {
                                    reason: event.target.value,
                                  })
                                }
                              />
                              <FieldError id={`${line.id}-travel-reason-error`}>
                                {groupErrors?.reason}
                              </FieldError>
                            </label>
                          </div>
                          <fieldset
                            {...invalidFieldProps(
                              `${line.id}-travel-allowance-error`,
                              groupErrors?.allowance,
                            )}
                            className={styles.meals}
                            tabIndex={groupErrors?.allowance ? -1 : undefined}
                          >
                            <legend>Meal type - fixed rates</legend>
                            {meals.map((meal) => (
                              <label key={meal}>
                                <input
                                  type="checkbox"
                                  checked={line.meals.includes(meal)}
                                  onChange={() => toggleMeal(line, meal)}
                                />
                                <span>
                                  {meal[0] + meal.slice(1).toLowerCase()}{" "}
                                  <small>
                                    {money(TRAVEL_MEAL_RATES[meal])}
                                  </small>
                                </span>
                              </label>
                            ))}
                          </fieldset>
                          <FieldError id={`${line.id}-travel-allowance-error`}>
                            {groupErrors?.allowance}
                          </FieldError>
                          <div className={styles.specialRow}>
                            <label>
                              <span>Special allowance (RM)</span>
                              <DecimalInput
                                describedBy={`${line.id}-travel-special-amount-error`}
                                error={groupErrors?.specialAllowance}
                                value={line.specialAllowance}
                                onValueChange={(value) =>
                                  updateLine(line.id, {
                                    specialAllowance: value,
                                  })
                                }
                              />
                              <FieldError
                                id={`${line.id}-travel-special-amount-error`}
                              >
                                {groupErrors?.specialAllowance}
                              </FieldError>
                            </label>
                            <label>
                              <span>
                                Reason for special allowance
                                {line.specialAllowance > 0 && (
                                  <em className={styles.requiredMark}> *</em>
                                )}
                              </span>
                              <input
                                {...invalidFieldProps(
                                  `${line.id}-travel-special-reason-error`,
                                  groupErrors?.specialAllowanceReason,
                                )}
                                disabled={line.specialAllowance <= 0}
                                value={line.specialAllowanceReason ?? ""}
                                onChange={(event) =>
                                  updateLine(line.id, {
                                    specialAllowanceReason: event.target.value,
                                  })
                                }
                              />
                              <FieldError
                                id={`${line.id}-travel-special-reason-error`}
                              >
                                {groupErrors?.specialAllowanceReason}
                              </FieldError>
                            </label>
                            <div>
                              <span>Entry total</span>
                              <strong>{money(travelLineTotal(line))}</strong>
                              <small>
                                Meals {money(travelLineMealSubtotal(line))}
                              </small>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                </div>
              </TravelEntryDialog>
            )}
            <div className={styles.grandTotal}>
              <div className={styles.rateStrip}>
                <span>Meal rates</span>
                <small>
                  Breakfast RM10 · Lunch RM20 · Dinner RM20, per employee per
                  day.
                </small>
              </div>
              <span>Total requested</span>
              <strong>{money(total)}</strong>
            </div>
          </section>
          <section className={styles.section}>
            <div className={styles.sectionHeading}>
              <span className={styles.sectionNumber}>3</span>
              <div>
                <h2>Supporting information</h2>
                <p>
                  Estuary generates the official TA form from the information
                  entered here.
                </p>
              </div>
            </div>
            <div className={styles.upload}>
              <span>Optional supporting documents</span>
              <input
                accept=".pdf,.png,.jpg,.jpeg"
                id="travel-allowance-documents"
                multiple
                type="file"
                onChange={(event) => void selectDocuments(event)}
              />
              <label
                className={styles.uploadControl}
                htmlFor="travel-allowance-documents"
              >
                <strong>Choose files</strong>
                <span>
                  {documents.length
                    ? `${documents.length} file${documents.length === 1 ? "" : "s"} selected`
                    : "No file chosen"}
                  {" · "}PDF, PNG or JPG · max 5 files · 2.5 MB combined
                </span>
              </label>
            </div>
            {documents.map((document) => (
              <div className={styles.document} key={document.id}>
                <span>{document.fileName}</span>
                <button
                  type="button"
                  onClick={() =>
                    setDocuments((current) =>
                      current.filter((item) => item.id !== document.id),
                    )
                  }
                >
                  Remove
                </button>
              </div>
            ))}
            <label className={styles.remarks}>
              <span>Additional remarks</span>
              <textarea
                value={remarks}
                onChange={(event) => setRemarks(event.target.value)}
              />
            </label>
          </section>
        </div>

        <aside className={styles.travelSummaryCard}>
          <div className={styles.travelSummaryHeading}>
            <span>Total requested</span>
            <strong>{money(total)}</strong>
          </div>
          <dl className={styles.travelSummaryRows}>
            <div>
              <dt>Entries</dt>
              <dd>{lines.length}</dd>
            </div>
            <div>
              <dt>Meals</dt>
              <dd>
                {money(
                  lines.reduce(
                    (sum, line) => sum + travelLineMealSubtotal(line),
                    0,
                  ),
                )}
              </dd>
            </div>
            <div>
              <dt>Special allowance</dt>
              <dd>
                {money(
                  lines.reduce((sum, line) => sum + line.specialAllowance, 0),
                )}
              </dd>
            </div>
          </dl>

          <div className={styles.travelChecklist}>
            <h2>Checklist</h2>
            <TravelCheck
              complete={Boolean(contact.trim() && projectDirectorId)}
              label="Contact and Director"
            />
            <TravelCheck
              complete={lines.every(
                (line) =>
                  Boolean(line.employeeId) &&
                  Boolean(line.travelDate) &&
                  Boolean(line.projectName) &&
                  Boolean(line.projectSubCode),
              )}
              label="Employee, date and project"
            />
            <TravelCheck
              complete={lines.every(
                (line) => Boolean(line.reason.trim()) && line.meals.length > 0,
              )}
              label="Reason and a meal type"
            />
            <TravelCheck
              complete={documents.length > 0}
              label="Documents"
              optional
            />
          </div>

          <div className={styles.travelPolicyNote}>
            <strong>Paid before project travel</strong>
            <p>
              Approved allowances are scheduled one calendar day before the
              travel date.
            </p>
          </div>
          <div className={styles.travelMealNote}>
            <strong>Meal rates</strong>
            <p>Breakfast RM10 · Lunch RM20 · Dinner RM20</p>
          </div>

          <footer className={styles.actions}>
            <button type="submit">Continue to review →</button>
            <button
              className={styles.secondaryAction}
              disabled={draft.isSavingDraft}
              type="button"
              onClick={() =>
                draft
                  .saveDraft()
                  .then(() => setDraftSaved(true))
                  .catch((caught) =>
                    setError(
                      caught instanceof Error
                        ? caught.message
                        : "The draft could not be saved.",
                    ),
                  )
              }
            >
              {draft.isSavingDraft ? "Saving draft…" : "Save as draft"}
            </button>
            <ManualDraftStatus message={draft.draftMessage} />
          </footer>
        </aside>
      </form>
    </main>
  );
}

function TravelCheck({
  complete,
  label,
  optional = false,
}: {
  complete: boolean;
  label: string;
  optional?: boolean;
}) {
  return (
    <div className={complete ? styles.travelChecklistComplete : ""}>
      <i aria-hidden="true" />
      <span>{label}</span>
      <small>{optional ? "Optional" : complete ? "Added" : "Required"}</small>
    </div>
  );
}

function DecimalInput({
  describedBy,
  error,
  value,
  onValueChange,
}: {
  describedBy: string;
  error?: string;
  value: number;
  onValueChange: (value: number) => void;
}) {
  const [text, setText] = useState(value ? String(value) : "");

  return (
    <input
      {...invalidFieldProps(describedBy, error)}
      inputMode="decimal"
      placeholder="0.00"
      type="text"
      value={text}
      onBlur={() => {
        const numeric = Number(text.replace(",", "."));
        setText(Number.isFinite(numeric) && text ? String(numeric) : "");
      }}
      onChange={(event) => {
        const next = event.target.value;
        if (!/^\d*(?:[.,]\d{0,2})?$/.test(next)) return;
        setText(next);
        const numeric = Number(next.replace(",", "."));
        onValueChange(Number.isFinite(numeric) ? Math.max(0, numeric) : 0);
      }}
    />
  );
}

function TravelAllowanceReview({
  accountName,
  requesterPosition,
  contact,
  directorName,
  lines,
  remarks,
  requestDate,
  total,
  isSaving,
  onBack,
  onSubmit,
}: {
  accountName: string;
  requesterPosition: string;
  contact: string;
  directorName: string;
  lines: TravelAllowanceLine[];
  remarks: string;
  requestDate: string;
  total: number;
  isSaving: boolean;
  onBack: () => void;
  onSubmit: () => void;
}) {
  const dateTotals = lines.reduce<Array<{ date: string; total: number }>>(
    (current, line) => {
      const existing = current.find((item) => item.date === line.travelDate);
      if (existing) existing.total += travelLineTotal(line);
      else
        current.push({
          date: line.travelDate,
          total: travelLineTotal(line),
        });
      return current;
    },
    [],
  );
  return (
    <main className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <p>Payment Requests / Travel Allowance / Review</p>
          <h1>Review Travel Allowance</h1>
          <span>
            Confirm every travel entry before routing it to the next reviewer.
          </span>
        </div>
        <strong>Ready for review</strong>
      </header>
      <section className={`${styles.reviewCard} ${styles.compactReviewCard}`}>
        <div className={styles.reviewMainColumn}>
          <div className={styles.reviewTitle}>
            <span>
              <b>TA</b> Travel Allowance request
            </span>
            <h2>Review Travel Allowance</h2>
            <p>
              {lines.length} travel entries requested on{" "}
              {new Date(`${requestDate}T12:00:00`).toLocaleDateString("en-MY")}
            </p>
          </div>
          <section className={styles.reviewSection}>
            <h3>Request details</h3>
            <dl className={styles.compactReviewMeta}>
              <div>
                <dt>Submitted by</dt>
                <dd>{accountName}</dd>
              </div>
              <div>
                <dt>Position</dt>
                <dd>{requesterPosition}</dd>
              </div>
              <div>
                <dt>Contact</dt>
                <dd>{contact}</dd>
              </div>
              <div>
                <dt>Project Director</dt>
                <dd>{directorName}</dd>
              </div>
              <div>
                <dt>Currency</dt>
                <dd>MYR</dd>
              </div>
              <div>
                <dt>Remarks</dt>
                <dd>{remarks || "None"}</dd>
              </div>
            </dl>
          </section>
          <section className={styles.reviewSection}>
            <h3>
              Travel entries{" "}
              <small>
                {lines.length} entries · {dateTotals.length} travel dates
              </small>
            </h3>
            <TravelAllowanceGroupedTable lines={lines} />
          </section>
        </div>
        <aside className={styles.reviewSideColumn}>
          <span>Total requested</span>
          <strong>{money(total)}</strong>
          <small>
            {lines.length} entries · {dateTotals.length} travel dates
          </small>
          <div className={styles.dateTotals}>
            {dateTotals.map((item) => (
              <div key={item.date}>
                <span>
                  {new Date(`${item.date}T12:00:00`).toLocaleDateString(
                    "en-MY",
                  )}
                </span>
                <b>{money(item.total)}</b>
              </div>
            ))}
          </div>
          <h3>What happens next</h3>
          <p>
            After you submit, the request goes to Director approval and Finance
            processing.
          </p>
          <footer className={styles.reviewActions}>
            <button disabled={isSaving} type="button" onClick={onSubmit}>
              {isSaving ? "Submitting…" : "Submit Travel Allowance"}
            </button>
            <button className={styles.secondary} type="button" onClick={onBack}>
              Back to edit
            </button>
          </footer>
        </aside>
      </section>
    </main>
  );
}

export function TravelAllowanceForm(props: {
  mode?: "staff" | "manager";
  initialRecord?: TravelAllowanceRecord;
}) {
  const [account] = useState(() => readBetaSession());
  if (!account || !isProjectManagerAccount(account))
    return (
      <main>
        <h1>Manager access required</h1>
        <p>Only active project Managers can request Travel Allowance.</p>
      </main>
    );
  if (props.initialRecord)
    return (
      <main>
        <h1>Submitted request is closed to editing</h1>
        <p>
          Rejected requests cannot be corrected or resubmitted. Start a new
          Travel Allowance form.
        </p>
      </main>
    );
  return <ManagerTravelAllowanceForm mode="manager" />;
}
