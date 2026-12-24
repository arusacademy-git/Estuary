"use client";

import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";

import {
  createClaimRequest,
  fetchClaimPolicyContext,
  saveClaimDraft,
  submitClaimDraft,
} from "@/data/payment-requests/claims/api";
import { notifyClaimSubmitted } from "@/features/payment-request/notifications/claim-notifications";
import { applyClaimAccountCode, CLAIM_INTERNET_COMMUTE_ACCOUNTS } from "@/domain/payment-requests/claims/account-codes";
import {
  claimLimit,
  claimLineAmount,
  claimTotal,
  claimUsesProject,
  ENTITLEMENT_CLAIM_DIRECTOR_EMAIL,
  normalizeClaimInput,
  MEDICAL_ANNUAL_LIMIT,
  mileageRate,
} from "@/domain/payment-requests/claims/policy";
import {
  type ClaimLineValidationErrors,
  type ClaimValidationErrors,
  hasValidationErrors,
  validateClaimLine,
  validateClaimRequest,
} from "@/domain/payment-requests/claims/validation";
import {
  FieldError,
  invalidFieldProps,
} from "@/features/validation/field-error";
import {
  CLAIM_ACCOUNT_TYPES,
  CLAIM_DIVISION_TYPES,
  CLAIM_TYPES,
  claimTypeDetails,
  type ClaimLine,
  type ClaimReceipt,
  type ClaimPolicyContext,
  type ClaimRecord,
  type ClaimType,
  type CreateClaimInput,
} from "@/domain/payment-requests/claims/types";
import {
  readBetaSession,
} from "@/lib/auth/beta-accounts";
import { CLAIM_RECEIPT_SLOTS, claimReceiptFileKey, claimReceipts, emptyClaimReceipt, type ClaimReceiptSlot } from "@/domain/payment-requests/claims/receipts";
import { useActiveDirectors } from "@/features/payment-request/components/shared/use-active-directors";
import { projectManagersFor, useProjectManagerDirectory } from "@/features/payment-request/components/shared/use-project-manager-directory";
import { PROJECT_SUB_CODE_OPTIONS } from "@/shared/constants/payment-options";

import { ClaimConfirmation } from "./claim-confirmation";
import { ClaimAccountPicker } from "./claim-account-picker";
import { ManualDraftConfirmation } from "../shared/manual-draft-confirmation";
import { ManualDraftStatus } from "../shared/manual-draft-status";
import { useManualFormDraft } from "../shared/use-manual-form-draft";
import { useRequesterContact } from "@/features/payment-request/components/shared/use-requester-contact";
import { ProjectBudgetWarning } from "../shared/project-budget-warning";
import styles from "./claims.module.css";

type ClaimDraftSnapshot = {
  claimType: ClaimType;
  claimDate: string;
  contact: string;
  directorId?: string;
  techExtended: boolean;
  lines: ClaimLine[];
  notes: string;
};

const today = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
const makeLine = (): ClaimLine => ({
  id:
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`,
  expenseDate: today(),
  supplier: "",
  details: "",
  receiptFileName: "",
  receiptMimeType: "",
  receiptFileSize: 0,
  accountType: "",
  division: "",
  projectSubCode: "",
  amount: 0,
  from: "",
  to: "",
  kilometers: 0,
});

const RECEIPT_TYPES = ["application/pdf", "image/png", "image/jpeg"];
const RECEIPT_MAX_SIZE = 10 * 1024 * 1024;

function claimEntryLabel(type: ClaimType) {
  if (type === "INTERNET_COMMUTE") return "internet / commute expense";
  if (type === "MEDICAL") return "medical expense";
  if (type === "MILEAGE") return "mileage trip";
  if (type === "PD") return "PD expense";
  if (type === "TECH") return "tech expense";
  return "expense";
}

export function ClaimForm({
  initialRecord,
  resumeDraft = false,
}: { initialRecord?: ClaimRecord; resumeDraft?: boolean } = {}) {
  const [account] = useState<ReturnType<typeof readBetaSession>>(() =>
    readBetaSession(),
  );
  const { directors, directorDirectoryError } = useActiveDirectors(account);
  const [context, setContext] = useState<ClaimPolicyContext>({
    medicalUsedThisYear: 0,
  });
  const [loadingPolicy, setLoadingPolicy] = useState(false);
  const [claimType, setClaimType] = useState<ClaimType>(
    initialRecord?.claimType ?? "EXPENSE",
  );
  const usesProject = claimUsesProject(claimType);
  const [claimDate, setClaimDate] = useState(
    initialRecord?.claimDate ?? today(),
  );
  const [contact, setContact] = useRequesterContact(account?.id, initialRecord?.requesterContact);
  const [techExtended, setTechExtended] = useState(
    initialRecord?.techExtended ?? false,
  );
  const [directorId, setDirectorId] = useState(
    initialRecord?.directorApproverId ?? "",
  );
  const [lines, setLines] = useState<ClaimLine[]>(() =>
    initialRecord?.lines.map((line) => applyClaimAccountCode(initialRecord.claimType, line)) ?? [],
  );
  const [receiptFiles, setReceiptFiles] = useState<Record<string, File>>({});
  const [entryModal, setEntryModal] = useState<{
    line: ClaimLine;
    mode: "ADD" | "EDIT";
  } | null>(null);
  const [entryFiles, setEntryFiles] = useState<Partial<Record<ClaimReceiptSlot, File>>>({});
  const [notes, setNotes] = useState(initialRecord?.notes ?? "");
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<ClaimValidationErrors>({});
  const [entryErrors, setEntryErrors] = useState<ClaimLineValidationErrors>({});
  const formRef = useRef<HTMLFormElement>(null);
  const [created, setCreated] = useState<ClaimRecord | null>(null);
  const [draftSaved, setDraftSaved] = useState(false);
  const [stage, setStage] = useState<"FORM" | "REVIEW">("FORM");

  const draft = useManualFormDraft<ClaimDraftSnapshot>({
    paymentType: "CLAIM",
    requesterId: account?.id,
    disabled: Boolean(initialRecord),
    restoreOnLoad: resumeDraft,
    getSnapshot: () => ({
      claimType,
      claimDate,
      contact,
      directorId,
      techExtended,
      lines: lines.map((line) => usesProject
        ? { ...line }
        : { ...line, division: "", projectSubCode: undefined }),
      notes,
    }),
    restoreSnapshot: (snapshot) => {
      setClaimType(snapshot.claimType ?? "EXPENSE");
      setClaimDate(snapshot.claimDate ?? today());
      setContact(snapshot.contact?.trim() ? snapshot.contact : undefined);
      setDirectorId(snapshot.directorId ?? "");
      setTechExtended(Boolean(snapshot.techExtended));
      setLines(
        snapshot.lines?.length
          ? snapshot.lines.map((line) => applyClaimAccountCode(snapshot.claimType ?? "EXPENSE", line))
          : [],
      );
      setNotes(snapshot.notes ?? "");
      setReceiptFiles({});
      setConfirmed(false);
    },
  });

  useEffect(() => {
    if (!account) return;
    let cancelled = false;
    setLoadingPolicy(true);
    fetchClaimPolicyContext({
      organizationId: "beta-arus-org",
      requesterId: account.id,
      claimDate,
    })
      .then((value) => {
        if (!cancelled) setContext(value);
      })
      .catch((caught) => {
        if (!cancelled)
          setError(
            caught instanceof Error
              ? caught.message
              : "Claim policy balances could not be loaded.",
          );
      })
      .finally(() => {
        if (!cancelled) setLoadingPolicy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [account, claimDate]);

  const projects = useProjectManagerDirectory();
  const managerNameFor = (projectCode: string, developerManagerId?: string) =>
    developerManagerId === "estuary-developer-manager" && account?.developer
      ? "Developer Test Manager"
      : projectManagersFor(projects, [projectCode])[0]?.name ?? "No Manager assigned";
  const fixedDirector = directors.find((director) => director.email.toLowerCase() === ENTITLEMENT_CLAIM_DIRECTOR_EMAIL);
  const developerDirectorTesting = Boolean(account?.developer);
  const selectedDirectorId = usesProject ? directorId
    : developerDirectorTesting && directorId === "estuary-developer-director"
      ? directorId : fixedDirector?.id ?? "";
  const total = useMemo(() => claimTotal(claimType, lines), [claimType, lines]);
  const limit = claimLimit({ claimType, techExtended }, context);
  const type = claimTypeDetails(claimType);
  const limitExceeded = limit !== null && total > limit;

  function buildInput(
    currentAccount: NonNullable<typeof account>,
  ): CreateClaimInput {
    return normalizeClaimInput({
      organizationId: "beta-arus-org",
      requesterId: currentAccount.id,
      requesterName: currentAccount.name,
      requesterPosition: currentAccount.position,
      requesterRole: currentAccount.role,
      requesterContact: contact.trim(),
      directorApproverId: selectedDirectorId,
      claimDate,
      claimType,
      techExtended: claimType === "TECH" && techExtended,
      lines,
      notes: notes.trim() || undefined,
    });
  }

  function chooseType(next: ClaimType) {
    if (next === claimType) return;
    setClaimType(next);
    setFieldErrors({});
    setTechExtended(false);
    setLines([]);
    setNotes("");
    setReceiptFiles({});
    setConfirmed(false);
    setError("");
  }

  function openNewEntry() {
    setEntryErrors({});
    setEntryFiles({});
    setEntryModal({ line: applyClaimAccountCode(claimType, makeLine()), mode: "ADD" });
  }

  function openEditEntry(line: ClaimLine) {
    setEntryErrors({});
    setEntryFiles({
      1: receiptFiles[claimReceiptFileKey(line.id, 1)],
      2: receiptFiles[claimReceiptFileKey(line.id, 2)],
    });
    setEntryModal({ line: { ...line }, mode: "EDIT" });
  }

  function closeEntryModal() {
    setEntryErrors({});
    setEntryModal(null);
    setEntryFiles({});
  }

  function saveEntry(addAnother = false) {
    if (!entryModal) return;
    const line = applyClaimAccountCode(claimType, {
      ...entryModal.line,
      division: usesProject ? entryModal.line.division : "",
      projectSubCode: usesProject ? entryModal.line.projectSubCode ?? "" : undefined,
    });
    const nextEntryErrors = validateClaimLine(
      claimType,
      line,
      Boolean(entryFiles[1] || entryFiles[2]),
    );
    if (hasValidationErrors(nextEntryErrors)) {
      setEntryErrors(nextEntryErrors);
      return;
    }
    setEntryErrors({});
    setError("");
    setLines((current) =>
      entryModal.mode === "EDIT"
        ? current.map((item) => (item.id === line.id ? line : item))
        : [...current, line],
    );
    setReceiptFiles((current) => {
      const next = { ...current };
      for (const slot of CLAIM_RECEIPT_SLOTS) {
        const key = claimReceiptFileKey(line.id, slot);
        const file = entryFiles[slot];
        if (file) next[key] = file;
        else delete next[key];
      }
      return next;
    });
    if (addAnother) {
      setEntryFiles({});
      setEntryModal({ line: applyClaimAccountCode(claimType, makeLine()), mode: "ADD" });
      return;
    }
    closeEntryModal();
  }

  function duplicateLine(line: ClaimLine) {
    const copy = { ...line, id: makeLine().id };
    setLines((current) => [...current, copy]);
    setReceiptFiles((current) => {
      const next = { ...current };
      for (const slot of CLAIM_RECEIPT_SLOTS) {
        const file = current[claimReceiptFileKey(line.id, slot)];
        if (file) next[claimReceiptFileKey(copy.id, slot)] = file;
      }
      return next;
    });
  }

  function removeLine(id: string) {
    setLines((current) => current.filter((line) => line.id !== id));
    setReceiptFiles((current) => {
      const next = { ...current };
      for (const slot of CLAIM_RECEIPT_SLOTS) delete next[claimReceiptFileKey(id, slot)];
      return next;
    });
  }

  function review(event: FormEvent) {
    event.preventDefault();
    if (!account) return setError("Sign in before creating a claim.");
    for (const line of lines) {
      const errors = validateClaimLine(
        claimType,
        { ...line, projectSubCode: usesProject ? line.projectSubCode ?? "" : undefined },
        CLAIM_RECEIPT_SLOTS.some((slot) => receiptFiles[claimReceiptFileKey(line.id, slot)]),
      );
      if (hasValidationErrors(errors)) {
        openEditEntry(line);
        setEntryErrors(errors);
        return;
      }
    }
    if (!usesProject && !selectedDirectorId)
      return setError(directorDirectoryError || "Felicia must have an active Director role in Administration.");
    if (usesProject && !initialRecord && !directors.length)
      return setError(
        directorDirectoryError ||
        "No active Director is assigned in Administration.",
      );
    setError("");
    const nextFieldErrors = validateClaimRequest({
      claimDate,
      contact,
      requesterId: account.id,
      directorId: selectedDirectorId,
      claimType,
      techExtended,
      lines,
      context,
      confirmed,
    });
    if (hasValidationErrors(nextFieldErrors)) {
      setFieldErrors(nextFieldErrors);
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
    if (!account) return setError("Sign in before creating a claim.");
    if (!usesProject && !selectedDirectorId)
      return setError(directorDirectoryError || "Felicia must have an active Director role in Administration.");
    if (usesProject && !initialRecord && !directors.length)
      return setError(
        directorDirectoryError ||
        "No active Director is assigned in Administration.",
      );
    const nextFieldErrors = validateClaimRequest({
      claimDate,
      contact,
      requesterId: account.id,
      directorId: selectedDirectorId,
      claimType,
      techExtended,
      lines,
      context,
      confirmed,
    });
    if (hasValidationErrors(nextFieldErrors)) {
      setFieldErrors(nextFieldErrors);
      setStage("FORM");
      return;
    }
    const input = buildInput(account);
    setSaving(true);
    setError("");
    try {
      const record = initialRecord
        ? await submitClaimDraft(initialRecord.id, input, receiptFiles)
        : await createClaimRequest(input, receiptFiles);
      notifyClaimSubmitted(record, account);
      if (!initialRecord) await draft.clearDraft();
      setCreated(record);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The claim could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function saveDraft() {
    if (!account) return setError("Sign in before saving a Claim draft.");
    setSaving(true);
    setError("");
    try {
      if (initialRecord || Object.keys(receiptFiles).length > 0) {
        const record = await saveClaimDraft(
          buildInput(account),
          receiptFiles,
          initialRecord?.id,
        );
        if (!initialRecord) await draft.clearDraft();
        setCreated(record);
      } else {
        await draft.saveDraft();
        setDraftSaved(true);
      }
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The Claim draft could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (draftSaved)
    return (
      <ManualDraftConfirmation
        createHref="/beta/payment-requests/claims/new"
        paymentType="CLAIM"
        recordsHref="/beta/payment-records/claims?scope=mine"
      />
    );

  if (created)
    return (
      <ClaimConfirmation
        record={created}
        onCreateAnother={() => {
          window.location.assign("/beta/payment-requests/claims/new");
        }}
      />
    );

  if (stage === "REVIEW")
    return (
      <main className={styles.compactReviewPage}>
        {error && (
          <div className={styles.error} role="alert">
            {error}
          </div>
        )}
        <article className={styles.compactReviewCard}>
          <div className={styles.compactReviewMain}>
            <header className={styles.compactReviewHeader}>
              <span className={styles.compactTypeBadge}>CL</span>
              <span>Claim request</span>
              <h1>Review Claim Request</h1>
              <p>
                Check the request before submitting it into the approval
                workflow.
              </p>
            </header>
            <section className={styles.compactReviewSection}>
              <h2>Request details</h2>
              <dl className={styles.compactSummaryGrid}>
                <div>
                  <dt>Requester</dt>
                  <dd>{account?.name}</dd>
                </div>
                <div>
                  <dt>Claim type</dt>
                  <dd>{type.label}</dd>
                </div>
                {usesProject && Array.from(
                  new Map(
                    lines.map((line) => [
                      JSON.stringify([
                        line.division,
                        line.projectSubCode ?? "",
                      ]),
                      line,
                    ]),
                  ).values(),
                ).map((line) => (
                  <div
                    key={JSON.stringify([
                      line.division,
                      line.projectSubCode ?? "",
                    ])}
                  >
                    <dt>Project / sub-project</dt>
                    <dd>
                      {line.division || "—"} · {line.projectSubCode || "—"}
                    </dd>
                  </div>
                ))}
                <div>
                  <dt>Claim date</dt>
                  <dd>{claimDate}</dd>
                </div>
                <div>
                  <dt>Entries</dt>
                  <dd>{lines.length}</dd>
                </div>
                {notes.trim() && (
                  <div>
                    <dt>Notes</dt>
                    <dd>{notes}</dd>
                  </div>
                )}
              </dl>
            </section>
            <section className={styles.compactReviewSection}>
              <h2>
                Claim entries{" "}
                <small>
                  {lines.length} {lines.length === 1 ? "entry" : "entries"}
                </small>
              </h2>
              <div className={styles.compactTableWrap}>
                <table className={styles.compactReviewTable}>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Date</th>
                      <th>Category</th>
                      <th>Description</th>
                      <th>Receipt</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((line, index) => (
                      <tr key={line.id}>
                        <td>{index + 1}</td>
                        <td>{line.expenseDate || "—"}</td>
                        <td>
                          {line.accountType || type.label}
                          <small style={{ display: "block" }}>
                            {claimType === "INTERNET_COMMUTE" && (
                              <span>
                                {line.internetCommuteKind === "COMMUTE"
                                  ? "Commute"
                                  : "Internet"}
                              </span>
                            )}
                          </small>
                        </td>
                        <td>{line.details || "—"}</td>
                        <td>
                          {claimReceipts(line).map((receipt) => receipt.receiptFileName || "Document link").join(", ") || "—"}
                        </td>
                        <td>
                          <strong>
                            RM {claimLineAmount(claimType, line).toFixed(2)}
                          </strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={5}>Total claimed</td>
                      <td>RM {total.toFixed(2)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          </div>
          <aside className={styles.compactReviewAside}>
            <span>Total claimed</span>
            <strong>RM {total.toFixed(2)}</strong>
            <small>
              {lines.length} {lines.length === 1 ? "entry" : "entries"} ·{" "}
              {type.label}
            </small>
            <div className={styles.compactNextStep}>
              <span>What happens next</span>
              <p>After you submit, the claim enters the approval workflow.</p>
            </div>
            <div className={styles.compactReviewActions}>
              <button
                className={styles.primaryButton}
                disabled={saving}
                type="button"
                onClick={submit}
              >
                {saving
                  ? "Submitting…"
                  : initialRecord
                    ? "Submit draft →"
                    : "Submit claim →"}
              </button>
              <button
                className={styles.draftButton}
                disabled={saving}
                type="button"
                onClick={() => setStage("FORM")}
              >
                Back to edit
              </button>
            </div>
          </aside>
        </article>
      </main>
    );

  return (
    <div className={`${styles.page} ${styles.claimsPrototype}`}>
      <header className={styles.hero}>
        <div>
          <span className={styles.claimEyebrow}>
            <b>CL</b> Claims
          </span>
          <h1>{resumeDraft ? "Continue Claim draft" : "New claim request"}</h1>
          <p>
            {resumeDraft
              ? "Review and complete your saved information before submitting it into the approval workflow."
              : "Submit claims and itemized expenses with automatic policy checks."}
          </p>
        </div>
      </header>
      <form
        className={styles.claimForm}
        noValidate
        onSubmit={review}
        ref={formRef}
      >
        {usesProject && <ProjectBudgetWarning
          accountId={account?.id}
          allocations={lines.map((line) => ({
            projectReference: line.division,
            amount: claimLineAmount(claimType, line),
          }))}
        />}
        {error && (
          <div className={styles.error} role="alert">
            {error}
          </div>
        )}

        <div className={styles.claimFormLayout}>
          <article className={styles.sheet}>
            <section className={styles.section}>
              <SectionHeading
                number="1"
                title="Claim type"
                copy="Choose what you are claiming. The entry form changes automatically."
              />
              <div
                className={styles.claimTypeTabs}
                role="group"
                aria-label="Claim type"
              >
                {CLAIM_TYPES.map((item) => (
                  <button
                    aria-pressed={claimType === item.value}
                    key={item.value}
                    onClick={() => chooseType(item.value)}
                    type="button"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className={styles.selectedPolicy}>
                <strong>{type.label}</strong>
                <span>{type.description}</span>
                <b>
                  {limit === null
                    ? "No monetary cap"
                    : `RM ${limit.toFixed(2)} limit`}
                </b>
              </div>
              <div
                className={`${styles.policyChoice} ${context.techExtendedLockedUntil && claimType === "TECH" ? styles.policyLocked : ""}`}
              >
                <div className={styles.policyDescription}>
                  <i aria-hidden="true" />
                  <p>
                    <strong>{type.label} policy:</strong> {type.description}
                  </p>
                </div>
                {claimType === "TECH" && (
                  <>
                    <label className={styles.extendedChoice}>
                      <input
                        checked={techExtended}
                        disabled={Boolean(context.techExtendedLockedUntil)}
                        onChange={(event) =>
                          setTechExtended(event.target.checked)
                        }
                        type="checkbox"
                      />
                      <span>
                        <strong>
                          Use the extended RM1,000.00 Tech allowance
                        </strong>
                        <small>
                          Prevents another Tech claim for three calendar years
                          after submission.
                        </small>
                      </span>
                    </label>
                    {context.techExtendedLockedUntil && (
                      <p className={styles.lockMessage}>
                        Tech claims are locked until{" "}
                        {displayDate(context.techExtendedLockedUntil)}.
                      </p>
                    )}
                  </>
                )}
              </div>
            </section>

            <section className={styles.section}>
              <div className={styles.headingRow}>
                <SectionHeading number="2" title="Claimant & approver" />
                <span>Signed-in profile verified</span>
              </div>
              <div className={styles.fieldGrid}>
                <label>
                  <span>Staff name</span>
                  <input disabled value={account?.name ?? ""} />
                </label>
                <label>
                  <span>Position & title</span>
                  <input disabled value={account?.position ?? ""} />
                </label>
                <label>
                  <span>Role</span>
                  <input
                    disabled
                    value={account ? roleLabel(account.role) : ""}
                  />
                </label>
                <label>
                  <span>Claim date</span>
                  <input
                    {...invalidFieldProps(
                      "claim-date-error",
                      fieldErrors.claimDate,
                    )}
                    type="date"
                    value={claimDate}
                    onChange={(event) => {
                      setClaimDate(event.target.value);
                      setFieldErrors((current) => ({
                        ...current,
                        claimDate: undefined,
                      }));
                    }}
                  />
                  <FieldError id="claim-date-error">
                    {fieldErrors.claimDate}
                  </FieldError>
                </label>
                <label className={styles.halfField}>
                  <span>
                    Contact details (notification & audit trail){" "}
                    <em className={styles.requiredMark}>*</em>
                  </span>
                  <input
                    {...invalidFieldProps(
                      "claim-contact-error",
                      fieldErrors.contact,
                    )}
                    value={contact}
                    onChange={(event) => {
                      setContact(event.target.value);
                      setFieldErrors((current) => ({
                        ...current,
                        contact: undefined,
                      }));
                    }}
                    placeholder="Phone number or email"
                  />
                  <FieldError id="claim-contact-error">
                    {fieldErrors.contact}
                  </FieldError>
                </label>
                <label className={styles.directorField}>
                  <span>
                    Director (bank payment approval) <em>*</em>
                  </span>
                  {!usesProject && !developerDirectorTesting ? (
                    <input readOnly value={fixedDirector?.name ?? "Felicia Yoon Pui Shi"} />
                  ) : (
                    <select
                      value={selectedDirectorId}
                      {...invalidFieldProps(
                        "claim-director-error",
                        fieldErrors.directorId,
                      )}
                      onChange={(event) => {
                        setDirectorId(event.target.value);
                        setFieldErrors((current) => ({
                          ...current,
                          directorId: undefined,
                        }));
                      }}
                    >
                      <option value="">Choose a Director</option>
                      {usesProject && initialRecord?.directorApproverId &&
                        !directors.some(
                          (item) => item.id === initialRecord.directorApproverId,
                        ) && (
                          <option value={initialRecord.directorApproverId}>
                            {initialRecord.directorApproverId} (previously
                            assigned)
                          </option>
                        )}
                      {directors
                        .filter((item) => item.id !== account?.id && (usesProject || item.email.toLowerCase() === ENTITLEMENT_CLAIM_DIRECTOR_EMAIL || (developerDirectorTesting && item.id === "estuary-developer-director")))
                        .map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name} — {item.position}
                          </option>
                        ))}
                    </select>
                  )}
                  <FieldError id="claim-director-error">
                    {fieldErrors.directorId || directorDirectoryError}
                  </FieldError>
                </label>
              </div>
            </section>

            <section className={styles.section}>
              <div className={styles.itemsHeading}>
                <SectionHeading
                  number="3"
                  title={
                    claimType === "MILEAGE"
                      ? "Itemized trips"
                      : "Itemized expenses"
                  }
                  copy={
                    claimType === "MILEAGE"
                      ? "Enter the route and distance for every trip."
                      : "Attach a merchant receipt and state the operational purpose for each line item."
                  }
                />
                <button
                  className={styles.secondaryButton}
                  onClick={openNewEntry}
                  type="button"
                >
                  + Add {claimEntryLabel(claimType)}
                </button>
              </div>
              {lines.length ? (
                <ClaimEntriesTable
                  claimType={claimType}
                  lines={lines}
                  managerNameFor={managerNameFor}
                  onDuplicate={duplicateLine}
                  onEdit={openEditEntry}
                  onRemove={removeLine}
                />
              ) : (
                <div
                  {...invalidFieldProps(
                    "claim-entries-error",
                    fieldErrors.entries,
                  )}
                  className={styles.emptyEntries}
                  tabIndex={fieldErrors.entries ? -1 : undefined}
                >
                  <strong>No {claimEntryLabel(claimType)} added yet</strong>
                  <span>
                    Add your first {claimEntryLabel(claimType)} and attach its
                    supporting information.
                  </span>
                  <button onClick={openNewEntry} type="button">
                    + Add {claimEntryLabel(claimType)}
                  </button>
                </div>
              )}
              <FieldError id="claim-entries-error">
                {fieldErrors.entries}
              </FieldError>
              <PolicyBar
                claimType={claimType}
                context={context}
                error={fieldErrors.total}
                limit={limit}
                limitExceeded={limitExceeded}
                loading={loadingPolicy}
                techExtended={techExtended}
                total={total}
              />
              <FieldError id="claim-total-error">
                {fieldErrors.total}
              </FieldError>
            </section>
          </article>
          <aside className={styles.claimSummaryCard}>
            <span>Claim total</span>
            <strong>RM {total.toFixed(2)}</strong>
            <dl>
              <div>
                <dt>Claim type</dt>
                <dd>{type.label}</dd>
              </div>
              <div>
                <dt>Items</dt>
                <dd>{lines.length}</dd>
              </div>
              <div>
                <dt>Missing receipts</dt>
                <dd>
                  {lines.filter(
                    (line) =>
                      !claimReceipts(line).length,
                  ).length}
                </dd>
              </div>
              <div>
                <dt>Limit</dt>
                <dd>{limit === null ? "No cap" : `RM ${limit.toFixed(2)}`}</dd>
              </div>
            </dl>
            <div className={styles.summaryPolicy}>
              <b>Policy check</b>
              <p>
                {limitExceeded
                  ? "The current total is above the available policy limit."
                  : type.description}
              </p>
            </div>
            <footer className={styles.submitSection}>
              {!initialRecord && (
                <ManualDraftStatus message={draft.draftMessage} />
              )}
              <label className={styles.declaration}>
                <input
                  {...invalidFieldProps(
                    "claim-confirmed-error",
                    fieldErrors.confirmed,
                  )}
                  checked={confirmed}
                  onChange={(event) => {
                    setConfirmed(event.target.checked);
                    setFieldErrors((current) => ({
                      ...current,
                      confirmed: undefined,
                    }));
                  }}
                  type="checkbox"
                />
                <span>
                  I confirm that this claim is accurate, complies with Estuary
                  policies, and all uploaded documents relate directly to the
                  expenses listed.
                </span>
              </label>
              <FieldError id="claim-confirmed-error">
                {fieldErrors.confirmed}
              </FieldError>
              <div className={styles.actions}>
                <button
                  className={styles.draftButton}
                  disabled={saving || draft.isSavingDraft}
                  onClick={saveDraft}
                  type="button"
                >
                  {saving || draft.isSavingDraft
                    ? "Saving…"
                    : initialRecord
                      ? "Save draft changes"
                      : "Save as draft"}
                </button>
                <button
                  className={styles.primaryButton}
                  disabled={
                    saving ||
                    loadingPolicy ||
                    Boolean(
                      context.techExtendedLockedUntil && claimType === "TECH",
                    )
                  }
                  type="submit"
                >
                  {saving
                    ? "Submitting…"
                    : loadingPolicy
                      ? "Checking policy…"
                      : "Continue to review →"}
                </button>
              </div>
            </footer>
          </aside>
        </div>
      </form>
      {entryModal && (
        <ClaimEntryModal
          developerTesting={Boolean(account?.developer && account.id !== "estuary-developer-manager")}
          claimType={claimType}
          projectCodes={projects.map((project) => project.code)}
          managerNameFor={managerNameFor}
          errors={entryErrors}
          line={entryModal.line}
          mode={entryModal.mode}
          onCancel={closeEntryModal}
          onChange={(patch) => {
            if ("division" in patch) patch = { ...patch, projectSubCode: "" };
            setEntryErrors((current) => {
              const next = { ...current };
              (Object.keys(patch) as Array<keyof ClaimLine>).forEach(
                (field) => {
                  if (field === "expenseDate") next.expenseDate = undefined;
                  if (field === "supplier") next.supplier = undefined;
                  if (field === "details") next.details = undefined;
                  if (field === "accountType") next.accountType = undefined;
                  if (field === "division") next.division = undefined;
                  if (field === "projectSubCode")
                    next.projectSubCode = undefined;
                  if (field === "internetCommuteKind")
                    next.internetCommuteKind = undefined;
                  if (field === "amount") next.amount = undefined;
                  if (field === "from") next.from = undefined;
                  if (field === "to") next.to = undefined;
                  if (field === "kilometers") next.kilometers = undefined;
                  if (
                    field === "receiptLink" ||
                    field === "receiptDocumentId" ||
                    field === "receiptFileName"
                  ) {
                    next.receipt = undefined;
                  }
                },
              );
              return next;
            });
            setEntryModal((current) =>
              current
                ? { ...current, line: { ...current.line, ...patch } }
                : current,
            );
          }}
          onReceipt={(slot, receipt, file) => {
            if (file && (!RECEIPT_TYPES.includes(file.type) || !file.size || file.size > RECEIPT_MAX_SIZE)) {
              setEntryErrors((current) => ({ ...current, receipt: "Each file must be a PDF, JPG or PNG up to 10 MB." }));
              return;
            }
            const proof = file ? {
              receiptFileName: file.name,
              receiptMimeType: file.type,
              receiptFileSize: file.size,
            } : receipt;
            setEntryErrors((current) => ({ ...current, receipt: undefined }));
            setEntryFiles((current) => ({ ...current, [slot]: file }));
            setEntryModal((current) => current ? {
              ...current,
              line: slot === 1
                ? { ...current.line, receiptDocumentId: undefined, receiptLink: undefined, ...proof }
                : { ...current.line, additionalReceipt: proof },
            } : current);
          }}
          onSave={saveEntry}
        />
      )}
    </div>
  );
}

function ClaimEntriesTable({
  claimType,
  lines,
  managerNameFor,
  onDuplicate,
  onEdit,
  onRemove,
}: {
  claimType: ClaimType;
  lines: ClaimLine[];
  managerNameFor: (projectCode: string, developerManagerId?: string) => string;
  onDuplicate: (line: ClaimLine) => void;
  onEdit: (line: ClaimLine) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div className={styles.entriesTableWrap}>
      <table className={styles.entriesTable}>
        <thead>
          <tr>
            <th>Date</th>
            <th>{claimType === "MILEAGE" ? "Trip" : "Expense"}</th>
            {claimUsesProject(claimType) && <th>Project · sub-project</th>}
            <th>{claimType === "MILEAGE" ? "Distance" : "Receipt"}</th>
            <th>Amount</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={line.id}>
              <td>{displayDate(line.expenseDate)}</td>
              <td>
                <strong>{line.details}</strong>
                <span>
                  {claimType === "MILEAGE"
                    ? `${line.from} → ${line.to}`
                    : line.supplier}
                </span>
                {claimType === "INTERNET_COMMUTE" && (
                  <span>{line.internetCommuteKind === "COMMUTE" ? "Commute" : "Internet"}</span>
                )}
              </td>
              {claimUsesProject(claimType) && (
                <td>
                  <strong>{line.division || "—"}</strong>
                  <span>{line.projectSubCode || "—"}</span>
                  <span>Manager to notify: {managerNameFor(line.division, line.developerManagerId)}</span>
                </td>
              )}
              <td>
                {claimType === "MILEAGE" ? (
                  `${line.kilometers} km`
                ) : (
                  <span className={styles.uploadedBadge}>{claimReceipts(line).length} attached</span>
                )}
              </td>
              <td>
                <strong>
                  RM {claimLineAmount(claimType, line).toFixed(2)}
                </strong>
              </td>
              <td>
                <div className={styles.entryActions}>
                  <button onClick={() => onEdit(line)} type="button">
                    Edit
                  </button>
                  <button onClick={() => onDuplicate(line)} type="button">
                    Duplicate
                  </button>
                  <button
                    aria-label={`Remove ${line.details}`}
                    className={styles.entryRemove}
                    onClick={() => onRemove(line.id)}
                    type="button"
                  >
                    ×
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ClaimEntryModal({
  developerTesting,
  claimType,
  projectCodes,
  managerNameFor,
  errors,
  line,
  mode,
  onCancel,
  onChange,
  onReceipt,
  onSave,
}: {
  developerTesting: boolean;
  claimType: ClaimType;
  projectCodes: string[];
  managerNameFor: (projectCode: string, developerManagerId?: string) => string;
  errors: ClaimLineValidationErrors;
  line: ClaimLine;
  mode: "ADD" | "EDIT";
  onCancel: () => void;
  onChange: (patch: Partial<ClaimLine>) => void;
  onReceipt: (slot: ClaimReceiptSlot, receipt: ClaimReceipt, file?: File) => void;
  onSave: (addAnother?: boolean) => void;
}) {
  const mileage = claimType === "MILEAGE";
  const generalExpense = claimType === "EXPENSE";
  const entryLabel = claimEntryLabel(claimType);
  const modalRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!hasValidationErrors(errors)) return;
    modalRef.current
      ?.querySelector<HTMLElement>('[aria-invalid="true"]')
      ?.focus();
  }, [errors]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onCancel();
    }
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onCancel]);

  return (
    <div
      aria-labelledby="claim-entry-title"
      aria-modal="true"
      className={styles.entryModalBackdrop}
      role="dialog"
      onMouseDown={(event) => {
        if (event.currentTarget === event.target) onCancel();
      }}
    >
      <section
        className={styles.entryModal}
        ref={modalRef}
        data-claim-type={claimType}
      >
        <header>
          <div>
            <span>{mode === "EDIT" ? "Edit entry" : "New entry"}</span>
            <h2 id="claim-entry-title">
              {mode === "EDIT" ? `Edit ${entryLabel}` : `Add ${entryLabel}`}
            </h2>
            <p>
              {mileage
                ? "Add one journey and its distance."
                : `Add one ${entryLabel} and attach its proof.`}
            </p>
          </div>
          <button
            aria-label="Close entry form"
            onClick={onCancel}
            type="button"
          >
            ×
          </button>
        </header>

        <div className={styles.entryModalFields}>
          {claimUsesProject(claimType) && (
            <>
              <label className={styles.modalProjectField}>
                <span>
                  Project name <em>*</em>
                </span>
                <select
                  aria-label="Project name"
                  value={line.division}
                  {...invalidFieldProps(
                    "claim-entry-project-error",
                    errors.division,
                  )}
                  onChange={(event) => onChange({ division: event.target.value })}
                >
                  <option value="">Choose project</option>
                  {line.division &&
                    !projectCodes.includes(line.division) && (
                      <option value={line.division}>
                        {line.division} (saved value)
                      </option>
                    )}
                  {projectCodes.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
                <FieldError id="claim-entry-project-error">
                  {errors.division}
                </FieldError>
              </label>
              <label className={styles.modalSubCodeField}>
                <span>
                  Sub-project code <em>*</em>
                </span>
                <select
                  aria-label="Sub-project code"
                  value={line.projectSubCode ?? ""}
                  disabled={!line.division}
                  {...invalidFieldProps(
                    "claim-entry-sub-code-error",
                    errors.projectSubCode,
                  )}
                  onChange={(event) =>
                    onChange({ projectSubCode: event.target.value })
                  }
                >
                  <option value="">
                    {line.division
                      ? "Select sub-project code"
                      : "Select a project first"}
                  </option>
                  {PROJECT_SUB_CODE_OPTIONS.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
                <FieldError id="claim-entry-sub-code-error">
                  {errors.projectSubCode}
                </FieldError>
              </label>
              <label className={styles.modalProjectManagerField}>
                <span>Project Manager (notified)</span>
                {developerTesting ? (
                  <select aria-label="Project Manager (notified)" disabled={!line.division}
                    value={line.developerManagerId ?? ""}
                    onChange={(event) => onChange({ developerManagerId: event.target.value === "estuary-developer-manager" ? "estuary-developer-manager" : undefined })}>
                    <option value="">{line.division ? managerNameFor(line.division) : "Choose a project first"} (assigned)</option>
                    <option value="estuary-developer-manager">Developer Test Manager</option>
                  </select>
                ) : <input readOnly value={line.division ? managerNameFor(line.division) : "Choose a project first"} />}
              </label>
            </>
          )}
          {claimType === "INTERNET_COMMUTE" && (
            <fieldset className={styles.claimForField}>
              <legend>
                Account code <em>*</em>
              </legend>
              {(["INTERNET", "COMMUTE"] as const).map((kind) => (
                <label key={kind}>
                  <input
                    type="radio"
                    name="internet-commute-kind"
                    {...invalidFieldProps("claim-entry-kind-error", errors.internetCommuteKind)}
                    checked={line.internetCommuteKind === kind}
                    onChange={() => onChange({
                      internetCommuteKind: kind,
                      accountType: CLAIM_INTERNET_COMMUTE_ACCOUNTS[kind],
                    })}
                  />
                  <span>{CLAIM_INTERNET_COMMUTE_ACCOUNTS[kind]}</span>
                </label>
              ))}
              <FieldError id="claim-entry-kind-error">{errors.internetCommuteKind}</FieldError>
            </fieldset>
          )}
          <label className={styles.modalDateField}>
            <span>
              Date <em>*</em>
            </span>
            <input
              {...invalidFieldProps(
                "claim-entry-date-error",
                errors.expenseDate,
              )}
              type="date"
              value={line.expenseDate}
              onChange={(event) =>
                onChange({ expenseDate: event.target.value })
              }
            />
            <FieldError id="claim-entry-date-error">
              {errors.expenseDate}
            </FieldError>
          </label>
          {mileage ? (
            <>
              <label className={styles.modalDistanceField}>
                <span>
                  Total distance (km) <em>*</em>
                </span>
                <DecimalInput
                  describedBy="claim-entry-kilometers-error"
                  error={errors.kilometers}
                  placeholder="0.0"
                  value={line.kilometers}
                  onValueChange={(kilometers) => onChange({ kilometers })}
                />
                <FieldError id="claim-entry-kilometers-error">
                  {errors.kilometers}
                </FieldError>
              </label>
              <label className={styles.modalFromField}>
                <span>
                  From <em>*</em>
                </span>
                <input
                  {...invalidFieldProps("claim-entry-from-error", errors.from)}
                  value={line.from}
                  onChange={(event) => onChange({ from: event.target.value })}
                  placeholder="Starting point"
                />
                <FieldError id="claim-entry-from-error">
                  {errors.from}
                </FieldError>
              </label>
              <label className={styles.modalToField}>
                <span>
                  To <em>*</em>
                </span>
                <input
                  {...invalidFieldProps("claim-entry-to-error", errors.to)}
                  value={line.to}
                  onChange={(event) => onChange({ to: event.target.value })}
                  placeholder="Destination"
                />
                <FieldError id="claim-entry-to-error">{errors.to}</FieldError>
              </label>
            </>
          ) : (
            <>
              <label className={styles.modalAmountField}>
                <span>
                  Amount (RM) <em>*</em>
                </span>
                <DecimalInput
                  describedBy="claim-entry-amount-error"
                  error={errors.amount}
                  placeholder="0.00"
                  value={line.amount}
                  onValueChange={(amount) => onChange({ amount })}
                />
                <FieldError id="claim-entry-amount-error">
                  {errors.amount}
                </FieldError>
              </label>
              <label
                className={
                  generalExpense || claimType === "INTERNET_COMMUTE"
                    ? styles.modalSupplierField
                    : styles.modalFullField
                }
              >
                <span>
                  Supplier / merchant <em>*</em>
                </span>
                <input
                  {...invalidFieldProps(
                    "claim-entry-supplier-error",
                    errors.supplier,
                  )}
                  value={line.supplier}
                  onChange={(event) =>
                    onChange({ supplier: event.target.value })
                  }
                  placeholder="Where was it bought?"
                />
                <FieldError id="claim-entry-supplier-error">
                  {errors.supplier}
                </FieldError>
              </label>
            </>
          )}
          {claimType !== "INTERNET_COMMUTE" && (
            <label className={styles.modalAccountField}>
              <span>{claimUsesProject(claimType) ? "Type of account" : "Account code"} <em>*</em></span>
              {claimUsesProject(claimType) ? (
                <ClaimAccountPicker
                  key={line.id}
                  value={line.accountType}
                  options={CLAIM_ACCOUNT_TYPES}
                  error={errors.accountType}
                  onChange={(accountType) => onChange({ accountType })}
                />
              ) : (
                <input value={line.accountType} readOnly />
              )}
              <FieldError id="claim-entry-account-error">{errors.accountType}</FieldError>
            </label>
          )}
          <label className={styles.modalFullField}>
            <span>
              Description & purpose <em>*</em>
            </span>
            <input
              {...invalidFieldProps(
                "claim-entry-details-error",
                errors.details,
              )}
              value={line.details}
              onChange={(event) => onChange({ details: event.target.value })}
              placeholder={
                mileage
                  ? "Why was this journey required?"
                  : "What was purchased and why?"
              }
            />
            <FieldError id="claim-entry-details-error">
              {errors.details}
            </FieldError>
          </label>
          <div
            {...invalidFieldProps(
              "claim-entry-receipt-error",
              errors.receipt,
            )}
            className={styles.modalFullField}
            tabIndex={errors.receipt ? -1 : undefined}
          >
            <span>Supporting documents <em>*</em></span>
            <small>{mileage ? "Attach a map or distance proof. Add up to two files or Google Drive links." : "Add up to two files or Google Drive links."}</small>
            <ClaimProofInput slot={1} receipt={line} onChange={onReceipt} />
            <details open={Boolean(line.additionalReceipt?.receiptLink || line.additionalReceipt?.receiptFileName) || undefined}>
              <summary>Second supporting document</summary>
              <ClaimProofInput slot={2} receipt={line.additionalReceipt} onChange={onReceipt} />
            </details>
            <FieldError id="claim-entry-receipt-error">
              {errors.receipt}
            </FieldError>
          </div>
        </div>

        <footer>
          <span>
            {mode === "EDIT"
              ? "Update this entry"
              : "Add this entry to the claim"}
          </span>
          <div>
            <button
              className={styles.modalCancel}
              onClick={onCancel}
              type="button"
            >
              Cancel
            </button>
            {mode === "ADD" && (
              <button
                className={styles.modalSecondary}
                onClick={() => onSave(true)}
                type="button"
              >
                Save & add another
              </button>
            )}
            <button
              className={styles.modalPrimary}
              onClick={() => onSave(false)}
              type="button"
            >
              Save {entryLabel}
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}

function ClaimProofInput({ slot, receipt, onChange }: {
  slot: ClaimReceiptSlot;
  receipt?: ClaimReceipt;
  onChange: (slot: ClaimReceiptSlot, receipt: ClaimReceipt, file?: File) => void;
}) {
  const [mode, setMode] = useState<"UPLOAD" | "DRIVE">(receipt?.receiptLink ? "DRIVE" : "UPLOAD");
  function changeMode(next: "UPLOAD" | "DRIVE") {
    if (mode === next) return;
    setMode(next);
    onChange(slot, emptyClaimReceipt());
  }

  return (
    <>
      <div aria-label={"Supporting document " + slot + " method"} className={styles.proofMethodTabs} role="group">
        <button type="button" aria-pressed={mode === "UPLOAD"} onClick={() => changeMode("UPLOAD")}>Upload file</button>
        <button type="button" aria-pressed={mode === "DRIVE"} onClick={() => changeMode("DRIVE")}>Google Drive link</button>
      </div>
      {mode === "UPLOAD" ? (
        <label className={styles.modalReceiptUpload}>
          <input
            aria-label={"Upload supporting document " + slot}
            accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onChange(slot, emptyClaimReceipt(), file);
              event.target.value = "";
            }}
            type="file"
          />
          <b>Choose file</b>
          <small>{receipt?.receiptFileName || "PDF, PNG or JPG up to 10 MB"}</small>
        </label>
      ) : (
        <div className={styles.driveProofField}>
          <input
            aria-label={"Google Drive link " + slot}
            placeholder="https://drive.google.com/file/d/.../view"
            type="url"
            value={receipt?.receiptLink ?? ""}
            onChange={(event) => onChange(slot, { ...emptyClaimReceipt(), receiptLink: event.target.value || undefined })}
          />
          <small>Share the document with Finance.</small>
        </div>
      )}
      {receipt?.receiptFileName && (
        <button type="button" onClick={() => onChange(slot, emptyClaimReceipt())}>Remove file</button>
      )}
    </>
  );
}

export function ExpenseTable({
  claimType,
  lines,
  receiptFiles,
  selectReceipt,
  updateLine,
  removeLine,
}: {
  claimType: ClaimType;
  lines: ClaimLine[];
  receiptFiles: Record<string, File>;
  selectReceipt: (lineId: string, file?: File) => void;
  updateLine: (id: string, patch: Partial<ClaimLine>) => void;
  removeLine: (id: string) => void;
}) {
  const expense = claimType === "EXPENSE";
  return (
    <table className={styles.claimTable}>
      <thead>
        <tr>
          <th>Date</th>
          <th>Supplier / merchant</th>
          <th>Description & purpose</th>
          {expense && (
            <>
              <th>Type of account</th>
              <th>Project Name</th>
            </>
          )}
          <th>Receipt / proof</th>
          <th>Amount (RM)</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {lines.map((line) => (
          <tr key={line.id}>
            <td>
              <input
                type="date"
                value={line.expenseDate}
                onChange={(event) =>
                  updateLine(line.id, { expenseDate: event.target.value })
                }
              />
            </td>
            <td>
              <input
                value={line.supplier}
                onChange={(event) =>
                  updateLine(line.id, { supplier: event.target.value })
                }
                placeholder="Supplier"
              />
            </td>
            <td>
              <input
                value={line.details}
                onChange={(event) =>
                  updateLine(line.id, { details: event.target.value })
                }
                placeholder="What is this expense for?"
              />
            </td>
            {expense && (
              <>
                <td>
                  <select
                    value={line.accountType}
                    onChange={(event) =>
                      updateLine(line.id, { accountType: event.target.value })
                    }
                  >
                    <option value="">Choose account</option>
                    {CLAIM_ACCOUNT_TYPES.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <select
                    value={line.division}
                    onChange={(event) =>
                      updateLine(line.id, { division: event.target.value })
                    }
                  >
                    <option value="">Choose project</option>
                    {CLAIM_DIVISION_TYPES.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </td>
              </>
            )}
            <td>
              {line.receiptLink && !receiptFiles[line.id] ? (
                <div className={styles.receiptLink}>
                  <a href={line.receiptLink} rel="noreferrer" target="_blank">
                    Open receipt ↗
                  </a>
                  <label>
                    <input
                      accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                      onChange={(event) =>
                        selectReceipt(line.id, event.target.files?.[0])
                      }
                      type="file"
                    />
                    Replace with upload
                  </label>
                </div>
              ) : (
                <label
                  className={`${styles.receiptUpload} ${receiptFiles[line.id] || line.receiptDocumentId ? styles.receiptAttached : ""}`}
                >
                  <input
                    accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                    onChange={(event) =>
                      selectReceipt(line.id, event.target.files?.[0])
                    }
                    type="file"
                  />
                  <span>
                    {receiptFiles[line.id] || line.receiptDocumentId
                      ? "✓"
                      : "↑"}
                  </span>
                  <strong>
                    {(receiptFiles[line.id]?.name ?? line.receiptFileName) ||
                      "Upload receipt"}
                  </strong>
                  <small>
                    {receiptFiles[line.id]
                      ? formatFileSize(receiptFiles[line.id].size)
                      : line.receiptDocumentId
                        ? "Saved receipt · replace"
                        : "PDF, JPG or PNG"}
                  </small>
                </label>
              )}
            </td>
            <td>
              <DecimalInput
                value={line.amount}
                placeholder="0.00"
                onValueChange={(amount) => updateLine(line.id, { amount })}
              />
            </td>
            <td>
              <RemoveButton
                disabled={lines.length === 1}
                onClick={() => removeLine(line.id)}
              />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function MileageTable({
  lines,
  updateLine,
  removeLine,
}: {
  lines: ClaimLine[];
  updateLine: (id: string, patch: Partial<ClaimLine>) => void;
  removeLine: (id: string) => void;
}) {
  return (
    <table className={`${styles.claimTable} ${styles.mileageTable}`}>
      <thead>
        <tr>
          <th>Date</th>
          <th>Details / purpose</th>
          <th>Project Name</th>
          <th>From</th>
          <th>To</th>
          <th>Total km</th>
          <th>Rate / km</th>
          <th>Total (RM)</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {lines.map((line) => (
          <tr key={line.id}>
            <td>
              <input
                type="date"
                value={line.expenseDate}
                onChange={(event) =>
                  updateLine(line.id, { expenseDate: event.target.value })
                }
              />
            </td>
            <td>
              <input
                value={line.details}
                onChange={(event) =>
                  updateLine(line.id, { details: event.target.value })
                }
                placeholder="Project or trip purpose"
              />
            </td>
            <td>
              <select
                value={line.division}
                onChange={(event) =>
                  updateLine(line.id, { division: event.target.value })
                }
              >
                <option value="">Choose project</option>
                {CLAIM_DIVISION_TYPES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </td>
            <td>
              <input
                value={line.from}
                onChange={(event) =>
                  updateLine(line.id, { from: event.target.value })
                }
                placeholder="Starting point"
              />
            </td>
            <td>
              <input
                value={line.to}
                onChange={(event) =>
                  updateLine(line.id, { to: event.target.value })
                }
                placeholder="Destination"
              />
            </td>
            <td>
              <DecimalInput
                value={line.kilometers}
                placeholder="0.1"
                onValueChange={(kilometers) =>
                  updateLine(line.id, { kilometers })
                }
              />
            </td>
            <td>
              <strong>RM {mileageRate(line.kilometers).toFixed(2)}</strong>
            </td>
            <td>
              <strong>RM {claimLineAmount("MILEAGE", line).toFixed(2)}</strong>
            </td>
            <td>
              <RemoveButton
                disabled={lines.length === 1}
                onClick={() => removeLine(line.id)}
              />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function DecimalInput({
  describedBy,
  error,
  value,
  placeholder,
  onValueChange,
}: {
  describedBy?: string;
  error?: string;
  value: number;
  placeholder: string;
  onValueChange: (value: number) => void;
}) {
  const [text, setText] = useState(value ? String(value) : "");
  return (
    <input
      {...(describedBy ? invalidFieldProps(describedBy, error) : {})}
      inputMode="decimal"
      placeholder={placeholder}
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
        onValueChange(Number.isFinite(numeric) ? numeric : 0);
      }}
    />
  );
}

function PolicyBar({
  claimType,
  context,
  error,
  limit,
  limitExceeded,
  loading,
  techExtended,
  total,
}: {
  claimType: ClaimType;
  context: ClaimPolicyContext;
  error?: string;
  limit: number | null;
  limitExceeded: boolean;
  loading: boolean;
  techExtended: boolean;
  total: number;
}) {
  let copy =
    "No monetary limit applies. Supporting documents are still required.";
  if (claimType === "INTERNET_COMMUTE")
    copy = "Maximum RM70.00 for this claim.";
  if (claimType === "MEDICAL")
    copy = `RM${context.medicalUsedThisYear.toFixed(2)} used of the RM${MEDICAL_ANNUAL_LIMIT.toFixed(2)} annual allowance. RM${(limit ?? 0).toFixed(2)} remains.`;
  if (claimType === "MILEAGE")
    copy =
      "RM0.50/km for a trip up to 500km; RM0.30/km when that trip exceeds 500km.";
  if (claimType === "PD") copy = "Maximum RM500.00 for this PD claim.";
  if (claimType === "TECH")
    copy = techExtended
      ? "Extended RM1,000.00 option selected. A three-year Tech claim lock starts after submission."
      : "Standard Tech claim limit: RM500.00.";
  return (
    <div
      {...invalidFieldProps("claim-total-error", error)}
      className={`${styles.policyBar} ${limitExceeded ? styles.policyError : ""}`}
      tabIndex={error ? -1 : undefined}
    >
      <div>
        <span>
          <strong>
            {limitExceeded
              ? "Policy limit exceeded"
              : loading
                ? "Checking policy"
                : "Policy check"}
          </strong>
          <small>
            {loading
              ? "Reading your current allowance usage from the database…"
              : copy}
          </small>
        </span>
      </div>
      <span>
        <small>Claim total</small>
        <strong>RM {total.toFixed(2)}</strong>
      </span>
    </div>
  );
}

function SectionHeading({
  number,
  title,
  copy,
}: {
  number: string;
  title: string;
  copy?: string;
}) {
  return (
    <div className={styles.sectionHeading}>
      <span aria-hidden="true">{number}</span>
      <div>
        <h2>{title}</h2>
        {copy && <p>{copy}</p>}
      </div>
    </div>
  );
}

function RemoveButton({
  disabled,
  onClick,
}: {
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      aria-label="Remove row"
      className={styles.removeButton}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      ×
    </button>
  );
}

function roleLabel(role: string) {
  return role === "manager"
    ? "Manager"
    : role === "director"
      ? "Director"
      : role === "finance"
        ? "Finance"
        : "Staff";
}
function displayDate(value: string) {
  return new Intl.DateTimeFormat("en-MY", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}
function formatFileSize(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
