"use client";

import {
  type ChangeEvent,
  type FormEvent,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  createCashAdvance,
  resubmitCashAdvance,
} from "@/data/payment-requests/cash-advance/cash-advance-api";
import { notifyCashAdvanceSubmitted } from "@/features/payment-request/notifications/cash-advance-notifications";
import { ManualDraftConfirmation } from "../../shared/manual-draft-confirmation";
import { useManualFormDraft } from "@/features/payment-request/components/shared/use-manual-form-draft";
import { useRequesterContact } from "@/features/payment-request/components/shared/use-requester-contact";
import { ManualDraftStatus } from "@/features/payment-request/components/shared/manual-draft-status";
import { ProjectBudgetWarning } from "@/features/payment-request/components/shared/project-budget-warning";
import { useActiveDirectors } from "@/features/payment-request/components/shared/use-active-directors";
import { cashAdvanceRequestedTotal } from "@/domain/payment-requests/cash-advance/policy";
import {
  type CashAdvanceValidationErrors,
  validateCashAdvance,
} from "@/domain/payment-requests/cash-advance/validation";
import { hasValidationErrors } from "@/domain/validation/common-validation";
import {
  FieldError,
  invalidFieldProps,
} from "@/features/validation/field-error";
import {
  CASH_ADVANCE_PROJECTS,
  type CashAdvanceDocument,
  type CashAdvanceRecord,
  type CashAdvanceRequestLine,
} from "@/domain/payment-requests/cash-advance/types";
import { availableBetaAccounts, readBetaSession } from "@/lib/auth/beta-accounts";
import { isProjectManagerAccount } from "@/features/administration/admin-settings";
import { useUserSignature } from "@/features/signatures/hooks/use-user-signature";
import { BANK_NAME_SELECT_OPTIONS, PROJECT_SUB_CODE_OPTIONS } from "@/shared/constants/payment-options";
import { CashAdvanceConfirmation } from "./cash-advance-confirmation";
import { CashAdvanceRequestLines } from "./cash-advance-request-lines";
import { CashAdvanceReview } from "./cash-advance-review";
import styles from "../cash-advance.module.css";

const today = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
const makeLine = (): CashAdvanceRequestLine => ({
  id: crypto.randomUUID(),
  description: "",
  purpose: "",
  amount: 0,
});

function normalizeBankName(value?: string | null) {
  const bankName = value?.trim() ?? "";
  return (
    BANK_NAME_SELECT_OPTIONS.find(
      (option) => option.value.toLowerCase() === bankName.toLowerCase(),
    )?.value ?? bankName
  );
}

function readFile(file: File): Promise<CashAdvanceDocument> {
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

export function CashAdvanceForm({
  initialRecord,
}: {
  initialRecord?: CashAdvanceRecord;
}) {
  const [account] = useState<ReturnType<typeof readBetaSession>>(() =>
    readBetaSession(),
  );
  const [requestDate, setRequestDate] = useState(
    initialRecord?.requestDate ?? today(),
  );
  const [contact, setContact] = useRequesterContact(account?.id, initialRecord?.requesterContact);
  const [accountHolderName, setAccountHolderName] = useState(
    initialRecord?.accountHolderName ?? account?.name ?? "",
  );
  const [bankName, setBankName] = useState(
    normalizeBankName(initialRecord?.bankName),
  );
  const [bankAccountNumber, setBankAccountNumber] = useState(
    initialRecord?.bankAccountNumber ?? "",
  );
  const [projectName, setProjectName] = useState(
    initialRecord?.projectName ?? "",
  );
  const [otherProject, setOtherProject] = useState(
    initialRecord?.isOtherProject ? initialRecord.projectName : "",
  );
  const [projectSubCode, setProjectSubCode] = useState(initialRecord?.projectSubCode ?? "");
  const [isOtherProject, setIsOtherProject] = useState(
    initialRecord?.isOtherProject ?? false,
  );
  const [managerId, setManagerId] = useState(
    initialRecord?.managerApproverId ?? "",
  );
  const [directorId, setDirectorId] = useState(
    initialRecord?.directorApproverId ?? "",
  );
  const [purpose, setPurpose] = useState(initialRecord?.purpose ?? "");
  const [remarks, setRemarks] = useState(initialRecord?.remarks ?? "");
  const [lines, setLines] = useState<CashAdvanceRequestLine[]>(
    initialRecord?.lines ?? [makeLine()],
  );
  const [documents, setDocuments] = useState<CashAdvanceDocument[]>(
    initialRecord?.supportingDocuments ?? [],
  );
  const [confirmed, setConfirmed] = useState(false);
  const [stage, setStage] = useState<"FORM" | "REVIEW" | "CONFIRMATION">(
    "FORM",
  );
  const [submittedRecord, setSubmittedRecord] =
    useState<CashAdvanceRecord | null>(null);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<CashAdvanceValidationErrors>(
    {},
  );
  const formRef = useRef<HTMLFormElement>(null);
  const [saving, setSaving] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);

  const draft = useManualFormDraft({
    paymentType: "CASH_ADVANCE",
    requesterId: account?.id,
    disabled: Boolean(initialRecord),
    getSnapshot: () => ({
      requestDate,
      contact,
      accountHolderName,
      bankName,
      bankAccountNumber,
      projectName,
      projectSubCode,
      otherProject,
      isOtherProject,
      managerId,
      directorId,
      purpose,
      remarks,
      lines,
      documents,
    }),
    restoreSnapshot: (value: {
      requestDate?: string;
      contact?: string;
      accountHolderName?: string;
      bankName?: string;
      bankAccountNumber?: string;
      projectName?: string;
      projectSubCode?: string;
      otherProject?: string;
      isOtherProject?: boolean;
      managerId?: string;
      directorId?: string;
      purpose?: string;
      remarks?: string;
      lines?: CashAdvanceRequestLine[];
      documents?: CashAdvanceDocument[];
    }) => {
      if (value.requestDate) setRequestDate(value.requestDate);
      setContact(value.contact?.trim() ? value.contact : undefined);
      setAccountHolderName(value.accountHolderName ?? "");
      setBankName(normalizeBankName(value.bankName));
      setBankAccountNumber(value.bankAccountNumber ?? "");
      setProjectName(value.projectName ?? "");
      setProjectSubCode(value.projectSubCode ?? "");
      setOtherProject(value.otherProject ?? "");
      setIsOtherProject(value.isOtherProject ?? false);
      setManagerId(value.managerId ?? "");
      setDirectorId(value.directorId ?? "");
      setPurpose(value.purpose ?? "");
      setRemarks(value.remarks ?? "");
      setLines(value.lines?.length ? value.lines : [makeLine()]);
      setDocuments(value.documents ?? []);
    },
  });

  const { signature: activeSignature } = useUserSignature(account?.id);
  const managers = availableBetaAccounts(account).filter(
    (item) =>
      item.role !== "director" &&
      (item.role === "manager" || isProjectManagerAccount(item)),
  );
  const { directors, directorDirectoryError } = useActiveDirectors(account);
  const total = useMemo(() => cashAdvanceRequestedTotal(lines), [lines]);

  function updateLine(id: string, patch: Partial<CashAdvanceRequestLine>) {
    setLines((current) =>
      current.map((line) => (line.id === id ? { ...line, ...patch } : line)),
    );
    const fields = Object.keys(patch) as Array<keyof CashAdvanceRequestLine>;
    setFieldErrors((current) => {
      const currentLine = current.lines?.[id];
      if (!currentLine) {
        return fields.includes("amount")
          ? { ...current, total: undefined }
          : current;
      }
      const nextLine = { ...currentLine };
      if (fields.includes("description")) nextLine.description = undefined;
      if (fields.includes("purpose")) nextLine.purpose = undefined;
      if (fields.includes("amount")) nextLine.amount = undefined;
      return {
        ...current,
        total: fields.includes("amount") ? undefined : current.total,
        lines: { ...current.lines, [id]: nextLine },
      };
    });
  }

  function clearFieldError(field: keyof CashAdvanceValidationErrors) {
    if (!fieldErrors[field]) return;
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function selectFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (
      [...documents, ...files].reduce((sum, item) => sum + item.size, 0) >
      3 * 1024 * 1024
    ) {
      setError(
        "Supporting documents must be smaller than 3 MB combined for beta testing.",
      );
      return;
    }
    try {
      const nextDocuments = await Promise.all(files.map(readFile));
      setDocuments((current) => [...current, ...nextDocuments]);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Documents could not be read.",
      );
    }
  }

  function validate() {
    const errors = validateCashAdvance({
      projectSubCode,
      requestDate,
      contact,
      projectName,
      otherProject,
      isOtherProject,
      managerId,
      directorId,
      purpose,
      accountHolderName,
      bankName,
      bankAccountNumber,
      lines,
    });
    // Revalidate restored drafts too: a former Manager may now be a Director.
    if (managerId && !managers.some((item) => item.id === managerId)) {
      errors.managerId =
        "Choose a notified Manager. Directors cannot be selected here.";
    }
    return errors;
  }

  function review(event: FormEvent) {
    event.preventDefault();
    setError("");
    setFieldErrors({});
    if (!account) {
      setError("Sign in before creating a Cash Advance request.");
      return;
    }
    const nextFieldErrors = validate();
    if (hasValidationErrors(nextFieldErrors)) {
      setFieldErrors(nextFieldErrors);
      requestAnimationFrame(() => {
        formRef.current
          ?.querySelector<HTMLElement>('[aria-invalid="true"]')
          ?.focus();
      });
      return;
    }
    setStage("REVIEW");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit() {
    const nextFieldErrors = validate();
    if (hasValidationErrors(nextFieldErrors) || !account) {
      setFieldErrors(nextFieldErrors);
      setError(
        account ? "" : "Sign in before creating a Cash Advance request.",
      );
      setStage("FORM");
      return;
    }
    if (!activeSignature || !confirmed)
      return setError(
        "Save your digital signature in Settings and confirm the Staff declaration before submitting.",
      );
    setSaving(true);
    setError("");
    const input = {
      organizationId: "beta-arus-org",
      requestDate,
      requesterId: account.id,
      requesterName: account.name,
      requesterPosition: account.position?.trim() || account.role,
      requesterDepartment:
        account.department?.trim() || account.position?.trim() || account.role,
      requesterRole: account.role,
      requesterContact: contact.trim(),
      accountHolderName: accountHolderName.trim(),
      bankName: bankName.trim(),
      bankAccountNumber: bankAccountNumber.trim(),
      projectName: isOtherProject ? otherProject.trim() : projectName,
      projectSubCode,
      isOtherProject,
      managerApproverId: managerId,
      directorApproverId: directorId,
      purpose: purpose.trim(),
      currency: "MYR" as const,
      lines,
      supportingDocuments: documents,
      remarks: remarks.trim() || undefined,
      staffSignatureKey: activeSignature.id,
    };
    try {
      const record = initialRecord
        ? await resubmitCashAdvance(initialRecord.id, input)
        : await createCashAdvance(input);
      notifyCashAdvanceSubmitted(record, account);
      await draft.clearDraft();
      setSubmittedRecord(record);
      setStage("CONFIRMATION");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The Cash Advance could not be submitted.",
      );
      setSaving(false);
    }
  }

  if (draftSaved)
    return (
      <ManualDraftConfirmation
        createHref="/beta/payment-requests/cash-advance/new"
        paymentType="CASH_ADVANCE"
        recordsHref="/beta/payment-records/cash-advances?scope=mine"
      />
    );

  if (stage === "CONFIRMATION" && submittedRecord)
    return <CashAdvanceConfirmation record={submittedRecord} />;

  if (stage === "REVIEW")
    return (
      <CashAdvanceReview
        amendment={Boolean(initialRecord)}
        accountHolderName={accountHolderName}
        bankAccountNumber={bankAccountNumber}
        bankName={bankName}
        confirmed={confirmed}
        directorName={
          directors.find((item) => item.id === directorId)?.name ?? directorId
        }
        error={error}
        lines={lines}
        managerName={
          managers.find((item) => item.id === managerId)?.name ?? managerId
        }
        onBack={() => setStage("FORM")}
        onConfirmedChange={setConfirmed}
        onSubmit={submit}
        projectName={isOtherProject ? otherProject : projectName}
        projectSubCode={projectSubCode}
        purpose={purpose}
        requestDate={requestDate}
        saving={saving}
        signature={activeSignature}
        requesterName={account?.name ?? ""}
        total={total}
      />
    );

  return (
    <div className={`${styles.page} ${styles.cashAdvancePrototype}`}>
      <header className={styles.formHero}>
        <div className={styles.formHeroTop}>
          <div>
            <span className={styles.eyebrow}>
              <b>CA</b> Cash Advance
            </span>
            <h1>
              {initialRecord
                ? `Amend ${initialRecord.requestNumber}`
                : "New Cash Advance request"}
            </h1>
            <p>
              Request funds for approved work-related expenses of RM300 and
              above.
            </p>
          </div>
          <span className={styles.draftPill}>
            {initialRecord ? "Correction" : "Draft"}
          </span>
        </div>
      </header>
      <form
        className={styles.cashAdvanceForm}
        noValidate
        ref={formRef}
        onSubmit={review}
      >
        <ProjectBudgetWarning
          accountId={account?.id}
          allocations={[
            {
              projectReference: isOtherProject ? otherProject : projectName,
              amount: total,
            },
          ]}
        />
        {initialRecord?.returnRemarks && (
          <div className={styles.returnNotice}>
            <strong>Changes requested</strong>
            <p>{initialRecord.returnRemarks}</p>
          </div>
        )}
        {error && <div className={styles.error}>{error}</div>}
        <div className={styles.cashAdvanceLayout}>
          <div className={styles.formReceipt}>
            <section className={styles.receiptSection}>
              <div className={styles.sectionHeading}>
                <span className={styles.sectionNumber}>1</span>
                <div>
                  <div>
                    <h2>Request information</h2>
                    <p>Project and approval assignment</p>
                  </div>
                </div>
              </div>
              <div className={styles.grid}>
                <div className={styles.field}>
                  <label>
                    Request date <em className={styles.requiredMark}>*</em>
                  </label>
                  <input
                    {...invalidFieldProps(
                      "cash-request-date-error",
                      fieldErrors.requestDate,
                    )}
                    type="date"
                    value={requestDate}
                    onChange={(e) => {
                      setRequestDate(e.target.value);
                      clearFieldError("requestDate");
                    }}
                  />
                  <FieldError id="cash-request-date-error">
                    {fieldErrors.requestDate}
                  </FieldError>
                </div>
                <div className={styles.field}>
                  <label>
                    Contact <em className={styles.requiredMark}>*</em>
                  </label>
                  <input
                    {...invalidFieldProps(
                      "cash-contact-error",
                      fieldErrors.contact,
                    )}
                    placeholder="e.g. +60 12-345 6789"
                    value={contact}
                    onChange={(e) => {
                      setContact(e.target.value);
                      clearFieldError("contact");
                    }}
                  />
                  <FieldError id="cash-contact-error">
                    {fieldErrors.contact}
                  </FieldError>
                </div>
                <div className={styles.field}>
                  <label>
                    Project Name <em className={styles.requiredMark}>*</em>
                  </label>
                  <select
                    {...invalidFieldProps(
                      "cash-project-error",
                      fieldErrors.projectName,
                    )}
                    value={isOtherProject ? "__OTHER__" : projectName}
                    onChange={(e) => {
                      setProjectSubCode("");
                      clearFieldError("projectSubCode");
                      setIsOtherProject(e.target.value === "__OTHER__");
                      clearFieldError("projectName");
                      clearFieldError("otherProject");
                      setProjectName(
                        e.target.value === "__OTHER__" ? "" : e.target.value,
                      );
                    }}
                  >
                    <option value="">Choose project</option>
                    {CASH_ADVANCE_PROJECTS.map((project) => (
                      <option key={project}>{project}</option>
                    ))}
                    <option value="__OTHER__">Other</option>
                  </select>
                  <FieldError id="cash-project-error">
                    {fieldErrors.projectName}
                  </FieldError>
                </div>
                {isOtherProject && (
                  <div className={styles.field}>
                    <label>
                      Other Project Name{" "}
                      <em className={styles.requiredMark}>*</em>
                    </label>
                    <input
                      {...invalidFieldProps(
                        "cash-other-project-error",
                        fieldErrors.otherProject,
                      )}
                      value={otherProject}
                      onChange={(e) => {
                        setProjectSubCode("");
                        setOtherProject(e.target.value);
                        clearFieldError("otherProject");
                      }}
                    />
                    <FieldError id="cash-other-project-error">
                      {fieldErrors.otherProject}
                    </FieldError>
                  </div>
                )}
                <div className={`${styles.field} ${styles.subCodeField}`}>
                  <label>Sub-project code <em className={styles.requiredMark}>*</em></label>
                  <select name="projectSubCode" value={projectSubCode}
                    disabled={!(isOtherProject ? otherProject.trim() : projectName)}
                    {...invalidFieldProps("cash-sub-code-error", fieldErrors.projectSubCode)}
                    onChange={(event) => { setProjectSubCode(event.target.value); clearFieldError("projectSubCode"); }}>
                    <option value="">{(isOtherProject ? otherProject.trim() : projectName) ? "Select sub-project code" : "Select a project first"}</option>
                    {PROJECT_SUB_CODE_OPTIONS.map((code) => <option key={code} value={code}>{code}</option>)}
                  </select>
                  <small>{(isOtherProject ? otherProject.trim() : projectName) ? "6 temporary sub-project codes available" : "Pick a project to see its sub-projects"}</small>
                  <FieldError id="cash-sub-code-error">{fieldErrors.projectSubCode}</FieldError>
                </div>
                <div className={styles.field}>
                  <label>
                    Manager (notified){" "}
                    <em className={styles.requiredMark}>*</em>
                  </label>
                  <select
                    {...invalidFieldProps(
                      "cash-manager-error",
                      fieldErrors.managerId,
                    )}
                    value={managerId}
                    onChange={(e) => {
                      setManagerId(e.target.value);
                      clearFieldError("managerId");
                    }}
                  >
                    <option value="">Choose Manager</option>
                    {managers.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                  <FieldError id="cash-manager-error">
                    {fieldErrors.managerId}
                  </FieldError>
                </div>
                <div className={`${styles.field} ${styles.directorField}`}>
                  <label>
                    Director approver <em className={styles.requiredMark}>*</em>
                  </label>
                  <select
                    {...invalidFieldProps(
                      "cash-director-error",
                      fieldErrors.directorId,
                    )}
                    value={directorId}
                    onChange={(e) => {
                      setDirectorId(e.target.value);
                      clearFieldError("directorId");
                    }}
                  >
                    <option value="">Choose Director</option>
                    {directors.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                  <FieldError id="cash-director-error">
                    {fieldErrors.directorId}
                  </FieldError>
                  {directorDirectoryError && <small role="alert">{directorDirectoryError}</small>}
                </div>
                <div className={`${styles.field} ${styles.full}`}>
                  <label>
                    Purpose of Cash Advance{" "}
                    <em className={styles.requiredMark}>*</em>
                  </label>
                  <textarea
                    {...invalidFieldProps(
                      "cash-purpose-error",
                      fieldErrors.purpose,
                    )}
                    placeholder="Explain the main project requirement or context necessitating this Cash Advance…"
                    value={purpose}
                    onChange={(e) => {
                      setPurpose(e.target.value);
                      clearFieldError("purpose");
                    }}
                  />
                  <FieldError id="cash-purpose-error">
                    {fieldErrors.purpose}
                  </FieldError>
                </div>
              </div>
            </section>
            <section className={styles.receiptSection}>
              <div className={styles.sectionHeading}>
                <span className={styles.sectionNumber}>2</span>
                <div>
                  <div>
                    <h2>Payment account</h2>
                    <p>
                      Use the Staff requester’s bank account that will receive
                      this Cash Advance.
                    </p>
                  </div>
                </div>
              </div>
              <div className={styles.grid3}>
                <div className={styles.field}>
                  <label>
                    Account holder name{" "}
                    <em className={styles.requiredMark}>*</em>
                  </label>
                  <input
                    placeholder="Name as registered with the bank"
                    {...invalidFieldProps("cash-account-holder-error", fieldErrors.accountHolderName)}
                    value={accountHolderName}
                    onChange={(e) => {
                      setAccountHolderName(e.target.value);
                      clearFieldError("accountHolderName");
                    }}
                  />
                  <FieldError id="cash-account-holder-error">
                    {fieldErrors.accountHolderName}
                  </FieldError>
                </div>
                <div className={styles.field}>
                  <label>
                    Bank name <em className={styles.requiredMark}>*</em>
                  </label>
                  <select
                    {...invalidFieldProps(
                      "cash-bank-name-error",
                      fieldErrors.bankName,
                    )}
                    value={bankName}
                    onChange={(e) => {
                      setBankName(e.target.value);
                      clearFieldError("bankName");
                      clearFieldError("bankAccountNumber");
                    }}
                  >
                    <option value="">Choose a bank</option>
                    {BANK_NAME_SELECT_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <FieldError id="cash-bank-name-error">
                    {fieldErrors.bankName}
                  </FieldError>
                </div>
                <div className={styles.field}>
                  <label>
                    Account number <em className={styles.requiredMark}>*</em>
                  </label>
                  <input
                    {...invalidFieldProps(
                      "cash-bank-account-error",
                      fieldErrors.bankAccountNumber,
                    )}
                    inputMode="numeric"
                    placeholder="Bank account number"
                    value={bankAccountNumber}
                    onChange={(e) => {
                      setBankAccountNumber(e.target.value);
                      clearFieldError("bankAccountNumber");
                    }}
                  />
                  <FieldError id="cash-bank-account-error">
                    {fieldErrors.bankAccountNumber}
                  </FieldError>
                </div>
              </div>
            </section>
            <CashAdvanceRequestLines
              fieldErrors={fieldErrors.lines}
              lines={lines}
              onAdd={() => {
                setLines((current) => [...current, makeLine()]);
                clearFieldError("total");
              }}
              onChange={updateLine}
              onRemove={(id) => {
                setLines((current) => current.filter((item) => item.id !== id));
                setFieldErrors((current) => {
                  const nextLines = { ...current.lines };
                  delete nextLines[id];
                  return { ...current, lines: nextLines, total: undefined };
                });
              }}
              total={total}
              totalError={fieldErrors.total}
            />
            <section className={styles.receiptSection}>
              <div className={styles.sectionHeading}>
                <span className={styles.sectionNumber}>4</span>
                <div>
                  <div>
                    <h2>Documents and remarks</h2>
                    <p>Add any supporting information available now.</p>
                  </div>
                </div>
              </div>
              <div className={styles.grid}>
                <div className={styles.field}>
                  <label>Supporting documents</label>
                  <label className={styles.uploadWell}>
                    <strong>Choose files</strong>
                    <span>or drag and drop</span>
                    <small>PDF, PNG or JPG up to 3 MB combined</small>
                    <input
                      accept="application/pdf,image/png,image/jpeg"
                      multiple
                      onChange={selectFiles}
                      type="file"
                    />
                  </label>
                  {documents.map((document) => (
                    <small key={document.id}>{document.fileName}</small>
                  ))}
                </div>
                <div className={styles.field}>
                  <label>Additional remarks</label>
                  <textarea
                    placeholder="Include any timeline urgency, supplier requirements, or relevant notes…"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                  />
                </div>
              </div>
            </section>
          </div>

          <aside className={styles.cashAdvanceSummary}>
            <div className={styles.cashSummaryHeading}>
              <span>Total requested</span>
              <strong className={total < 300 ? styles.cashTotalLow : styles.cashTotalReady}>RM {total.toFixed(2)}</strong>
            </div>
            <dl className={styles.cashSummaryRows}>
              <div>
                <dt>Request type</dt>
                <dd>Cash Advance</dd>
              </div>
              <div>
                <dt>Items</dt>
                <dd>{lines.length}</dd>
              </div>
              <div>
                <dt>Minimum request</dt>
                <dd>RM 300.00</dd>
              </div>
              <div>
                <dt>Still needed</dt>
                <dd className={total < 300 ? styles.cashSummaryWarning : ""}>
                  RM {Math.max(0, 300 - total).toFixed(2)}
                </dd>
              </div>
            </dl>

            <div className={styles.cashChecklist}>
              <h2>Checklist</h2>
              <SummaryCheck
                complete={Boolean(
                  (isOtherProject ? otherProject : projectName) &&
                  projectSubCode &&
                  managerId &&
                  directorId,
                )}
                label="Project and approvers"
              />
              <SummaryCheck
                complete={Boolean(purpose.trim())}
                label="Purpose"
              />
              <SummaryCheck
                complete={Boolean(
                  accountHolderName.trim() &&
                  bankName.trim() &&
                  bankAccountNumber.trim(),
                )}
                label="Bank details"
              />
              <SummaryCheck
                complete={
                  total >= 300 &&
                  lines.every(
                    (line) =>
                      line.description.trim() &&
                      line.purpose.trim() &&
                      line.amount > 0,
                  )
                }
                label="Breakdown of RM 300 or more"
              />
              <SummaryCheck
                complete={documents.length > 0}
                label="Documents"
                optional
              />
            </div>

            <div className={styles.minimumPolicy}>
              <strong>Minimum RM 300</strong>
              <p>For anything below RM 300, request Petty Cash instead.</p>
            </div>
            <div className={styles.nextStepNote}>
              <strong>What happens next</strong>
              <p>
                You review and sign on the next step. After approval, Finance
                releases the advance and you reconcile with receipts.
              </p>
            </div>

            <div className={styles.summaryActions}>
              {draft.draftMessage ? (
                <ManualDraftStatus message={draft.draftMessage} />
              ) : (
                <span className={styles.srOnly}>
                  You will review and sign on the next step.
                </span>
              )}
              <div className={styles.draftActions}>
                <button className={styles.primary} type="submit">
                  Continue to review →
                </button>
                <button
                  className={styles.secondary}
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
              </div>
            </div>
          </aside>
        </div>
      </form>
    </div>
  );
}

function SummaryCheck({
  complete,
  label,
  optional = false,
}: {
  complete: boolean;
  label: string;
  optional?: boolean;
}) {
  return (
    <div className={complete ? styles.cashChecklistComplete : ""}>
      <i aria-hidden="true" />
      <span>{label}</span>
      <small>{optional ? "Optional" : complete ? "Added" : "Required"}</small>
    </div>
  );
}
