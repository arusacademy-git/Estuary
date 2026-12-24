"use client";

import Link from "next/link";
import {
  type ChangeEvent,
  type FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { createPettyCashRequest } from "@/data/payment-requests/petty-cash/api";
import {
  PETTY_CASH_REQUEST_LIMIT,
  pettyCashTotal,
} from "@/domain/payment-requests/petty-cash/policy";
import {
  type PettyCashValidationErrors,
  validatePettyCash,
} from "@/domain/payment-requests/petty-cash/validation";
import { hasValidationErrors } from "@/domain/validation/common-validation";
import {
  FieldError,
  invalidFieldProps,
} from "@/features/validation/field-error";
import {
  PETTY_CASH_ACCOUNT_TYPES,
  PETTY_CASH_LOCATIONS,
  PETTY_CASH_SUPPORTING_MAX_BYTES,
  PETTY_CASH_SUPPORTING_TYPES,
  type CreatePettyCashInput,
  type PettyCashAvailability,
  type PettyCashRecord,
  type PettyCashRequestLine,
  type PettyCashSupportingUpload,
} from "@/domain/payment-requests/petty-cash/types";
import {
  availableBetaAccounts,
  readBetaSession,
} from "@/lib/auth/beta-accounts";
import { useActiveDirectors } from "@/features/payment-request/components/shared/use-active-directors";
import {
  projectManagersFor,
  useProjectManagerDirectory,
} from "@/features/payment-request/components/shared/use-project-manager-directory";
import type { InvoiceSubprojectChoices } from "@/features/administration/subprojects";
import { notifyPettyCashSubmitted } from "@/features/payment-request/notifications/petty-cash-notifications";
import { ManualDraftConfirmation } from "../../shared/manual-draft-confirmation";
import { ManualDraftStatus } from "../../shared/manual-draft-status";
import { useManualFormDraft } from "@/features/payment-request/components/shared/use-manual-form-draft";
import { useRequesterContact } from "@/features/payment-request/components/shared/use-requester-contact";
import styles from "../petty-cash.module.css";
import { PettyCashConfirmation } from "./petty-cash-confirmation";

const today = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
const makeLine = (): PettyCashRequestLine => ({
  id: crypto.randomUUID(),
  expenseDate: today(),
  supplier: "",
  details: "",
  proofLink: "",
  accountType: "",
  division: "",
  projectSubCode: "",
  amount: 0,
});

function PettyCashFormContent({
  initialRecord,
}: {
  initialRecord?: PettyCashRecord;
} = {}) {
  const [account] = useState(() => readBetaSession());
  const [requestDate, setRequestDate] = useState(
    initialRecord?.requestDate ?? today(),
  );
  const [contact, setContact] = useRequesterContact(
    account?.id,
    initialRecord?.requesterContact,
  );
  const [location, setLocation] = useState<CreatePettyCashInput["location"]>(
    initialRecord?.location ?? "PENANG",
  );
  const [directorId, setDirectorId] = useState(
    initialRecord?.directorApproverId ?? "",
  );
  const [financeReviewerId, setFinanceReviewerId] = useState(
    initialRecord?.financeReviewerId ?? "",
  );
  const [financeReviewerRole, setFinanceReviewerRole] = useState<
    "manager" | "director" | "finance" | ""
  >(initialRecord?.financeReviewerRole ?? "");
  const [notes, setNotes] = useState(initialRecord?.notes ?? "");
  const [supportingDocument, setSupportingDocument] =
    useState<PettyCashSupportingUpload | null>();
  const [readingDocument, setReadingDocument] = useState(false);
  const [documentError, setDocumentError] = useState("");
  const supportingFileName =
    supportingDocument === undefined
      ? initialRecord?.supportingDocument?.fileName
      : supportingDocument?.fileName;
  const [lines, setLines] = useState<PettyCashRequestLine[]>(
    initialRecord?.lines ?? [makeLine()],
  );
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<PettyCashValidationErrors>({});
  const formRef = useRef<HTMLFormElement>(null);
  const [draftSaved, setDraftSaved] = useState(false);
  const [created, setCreated] = useState<PettyCashRecord | null>(null);
  const [stage, setStage] = useState<"FORM" | "REVIEW">("FORM");

  const projects = useProjectManagerDirectory();
  const managers = projectManagersFor(
    projects,
    lines.map((line) => line.division),
  );
  const [alternateManagerId, setAlternateManagerId] = useState("");
  const managerChoices = [
    ...new Map(
      projects
        .filter((p) => p.managerId && p.managerId !== account?.id)
        .map((p) => [
          p.managerId,
          { id: p.managerId!, name: p.managerName || "Assigned Manager" },
        ]),
    ).values(),
  ];
  const developerManager = account?.developer
    ? availableBetaAccounts(account).find(
        (a) => a.id === "estuary-developer-manager" && a.id !== account.id,
      )
    : undefined;
  if (
    developerManager &&
    !managerChoices.some((m) => m.id === developerManager.id)
  )
    managerChoices.push(developerManager);
  const needsAlternate = managers.some((m) => m.id === account?.id);
  const useDeveloper = Boolean(
    developerManager && alternateManagerId === developerManager.id,
  );
  const routedManagers = useDeveloper
    ? [developerManager!]
    : managers
        .map((m) =>
          m.id === account?.id
            ? managerChoices.find((c) => c.id === alternateManagerId)
            : m,
        )
        .filter((m): m is { id: string; name: string } => Boolean(m));
  const managerId =
    needsAlternate || useDeveloper
      ? alternateManagerId
      : (routedManagers[0]?.id ?? "");
  const managerName = routedManagers.map((m) => m.name).join(", ");
  const { directors: allDirectors, directorDirectoryError } =
    useActiveDirectors(account);
  const directors = allDirectors.filter((d) => d.id !== account?.id);
  const [subprojects, setSubprojects] = useState<
    Record<string, { data?: InvoiceSubprojectChoices; error?: string }>
  >({});
  const [directoryVersion, setDirectoryVersion] = useState(0);
  const projectKey = [
    ...new Set(
      lines.map((l) => l.division.trim().toUpperCase()).filter(Boolean),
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
    const timer = setTimeout(() => {
      setSubprojects({});
      for (const projectCode of projectKey.split("|").filter(Boolean)) {
        void fetch(
          `/api/v1/administration/subprojects?routing=1&projectCode=${encodeURIComponent(projectCode)}`,
          { cache: "no-store", signal: controller.signal },
        )
          .then(async (response) => {
            const body = await response.json();
            if (!response.ok)
              throw Error(
                body.message || body.error || "Unable to load sub-codes.",
              );
            return body.data as InvoiceSubprojectChoices;
          })
          .then((data) => {
            if (!controller.signal.aborted)
              setSubprojects((v) => ({ ...v, [projectCode]: { data } }));
          })
          .catch((error) => {
            if (!controller.signal.aborted)
              setSubprojects((v) => ({
                ...v,
                [projectCode]: {
                  error:
                    error instanceof Error
                      ? error.message
                      : "Unable to load sub-codes.",
                },
              }));
          });
      }
    }, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [projectKey, directoryVersion]);
  const total = useMemo(() => pettyCashTotal(lines), [lines]);
  const [officeFunds, setOfficeFunds] = useState<
    Partial<Record<CreatePettyCashInput["location"], PettyCashAvailability>>
  >({});
  const [officeError, setOfficeError] = useState("");
  const [fundVersion, setFundVersion] = useState(0);
  const availableFund = officeFunds[location] ?? null;
  useEffect(() => {
    const refresh = () => setFundVersion((v) => v + 1);
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(refresh, 30000);
    return () => {
      window.removeEventListener("focus", refresh);
      window.clearInterval(timer);
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setOfficeError("");
      void fetch(
        `/api/v1/payment-requests/petty-cash/ledger?view=availability&location=${location}`,
        { cache: "no-store", signal: controller.signal },
      )
        .then(async (response) => {
          const body = await response.json();
          if (!response.ok)
            throw Error(
              body.message || "The office balance could not be loaded.",
            );
          const data = body.data as PettyCashAvailability;
          if (
            data?.location !== location ||
            !Number.isFinite(data.balance) ||
            data.balance < 0 ||
            !Number.isFinite(data.allocation) ||
            data.allocation <= 0
          )
            throw Error("The office balance could not be loaded.");
          return data;
        })
        .then((data) => {
          if (!controller.signal.aborted)
            setOfficeFunds((current) => ({ ...current, [location]: data }));
        })
        .catch((e) => {
          if (!controller.signal.aborted)
            setOfficeError(
              e instanceof Error
                ? e.message
                : "The office balance could not be loaded.",
            );
        });
    }, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [location, fundVersion]);
  const fundExceeded = Boolean(
    availableFund &&
    Math.round(total * 100) > Math.round(availableFund.balance * 100),
  );
  const draft = useManualFormDraft({
    paymentType: "PETTY_CASH",
    requesterId: account?.id,
    disabled: Boolean(initialRecord),
    getSnapshot: () => ({
      requestDate,
      contact,
      location,
      directorId,
      alternateManagerId,
      financeReviewerId,
      financeReviewerRole,
      notes,
      lines,
      supportingDocument,
    }),
    restoreSnapshot: (value: {
      requestDate?: string;
      contact?: string;
      location?: CreatePettyCashInput["location"];
      directorId?: string;
      alternateManagerId?: string;
      financeReviewerId?: string;
      financeReviewerRole?: "manager" | "director" | "finance" | "";
      notes?: string;
      lines?: PettyCashRequestLine[];
      supportingDocument?: PettyCashSupportingUpload | null;
    }) => {
      if (value.requestDate) setRequestDate(value.requestDate);
      setContact(value.contact?.trim() ? value.contact : undefined);
      setLocation(value.location ?? "PENANG");
      setDirectorId(value.directorId ?? "");
      setAlternateManagerId(value.alternateManagerId ?? "");
      setFinanceReviewerId(value.financeReviewerId ?? "");
      setFinanceReviewerRole(value.financeReviewerRole ?? "");
      setNotes(value.notes ?? "");
      setLines(value.lines?.length ? value.lines : [makeLine()]);
      setSupportingDocument(value.supportingDocument);
    },
  });

  async function selectSupportingDocument(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setDocumentError("");
    const mimeType = PETTY_CASH_SUPPORTING_TYPES.find(
      (type) => type === file.type,
    );
    if (
      !mimeType ||
      !file.size ||
      file.size > PETTY_CASH_SUPPORTING_MAX_BYTES ||
      file.name.length > 255
    ) {
      setDocumentError("Choose a PDF, JPG or PNG file no larger than 2.5 MB.");
      return;
    }

    setReadingDocument(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      setSupportingDocument({ fileName: file.name, mimeType, dataUrl });
    } catch {
      setDocumentError(
        "The supporting document could not be read. Try selecting it again.",
      );
    } finally {
      setReadingDocument(false);
    }
  }

  function updateLine(id: string, patch: Partial<PettyCashRequestLine>) {
    if ("division" in patch) patch = { ...patch, projectSubCode: "" };
    setLines((current) =>
      current.map((line) => (line.id === id ? { ...line, ...patch } : line)),
    );
    const fields = Object.keys(patch) as Array<keyof PettyCashRequestLine>;
    setFieldErrors((current) => {
      const currentLine = current.lines?.[id];
      if (!currentLine) {
        return fields.includes("amount")
          ? { ...current, total: undefined }
          : current;
      }
      const nextLine = { ...currentLine };
      if (fields.includes("details")) nextLine.details = undefined;
      if (fields.includes("accountType")) nextLine.accountType = undefined;
      if (fields.includes("division")) nextLine.division = undefined;
      if (fields.includes("projectSubCode"))
        nextLine.projectSubCode = undefined;
      if (fields.includes("amount")) nextLine.amount = undefined;
      return {
        ...current,
        total: fields.includes("amount") ? undefined : current.total,
        lines: { ...current.lines, [id]: nextLine },
      };
    });
  }

  function clearFieldError(field: keyof PettyCashValidationErrors) {
    if (!fieldErrors[field]) return;
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  }

  function validate() {
    if (!account) return {};
    const errors = validatePettyCash({
      requesterRole: account.role,
      requestDate,
      contact,
      managerId,
      directorId,
      financeReviewerId,
      lines: lines.map((line) => ({
        ...line,
        projectSubCode: line.projectSubCode ?? "",
      })),
      confirmed,
      projectSubCodeOptions: Object.fromEntries(
        Object.entries(subprojects).map(([code, value]) => [
          code,
          value.data?.options.map((o) => o.suffix) ?? [],
        ]),
      ),
    });
    if (
      !initialRecord &&
      directorId &&
      !directors.some((director) => director.id === directorId)
    ) {
      errors.directorId = "Choose an active Director from Administration.";
    }
    if (!availableFund)
      errors.total =
        officeError ||
        "Wait for the selected office balance to load before continuing.";
    else if (fundExceeded)
      errors.total = `Only RM${availableFund.balance.toFixed(2)} remains in this office fund. Reduce the request or ask Finance to top up.`;
    return errors;
  }

  function buildInput(
    currentAccount: NonNullable<typeof account>,
  ): CreatePettyCashInput {
    return {
      organizationId: "beta-arus-org",
      requesterId: currentAccount.id,
      requesterRole: currentAccount.role,
      requesterName: currentAccount.name,
      requesterPosition: currentAccount.position,
      requesterContact: contact.trim(),
      requestDate,
      location,
      managerApproverId: managerId,
      managerApproverIds: [...new Set(routedManagers.map((m) => m.id))],
      directorApproverId: directorId,
      lines,
      notes: notes.trim() || undefined,
      supportingDocument,
    };
  }

  function review(event: FormEvent) {
    event.preventDefault();
    if (readingDocument) return;
    if (!account) {
      return setError("Sign in before submitting a Petty Cash request.");
    }
    setError("");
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
    setFieldErrors({});
    setStage("REVIEW");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit() {
    if (!account)
      return setError("Sign in before submitting a Petty Cash request.");
    const nextFieldErrors = validate();
    if (hasValidationErrors(nextFieldErrors)) {
      setFieldErrors(nextFieldErrors);
      setStage("FORM");
      return;
    }
    if (initialRecord)
      return setError(
        "Rejected requests cannot be edited. Start a new request.",
      );
    const input = buildInput(account);
    setSaving(true);
    setError("");
    try {
      const record = await createPettyCashRequest(input);
      notifyPettyCashSubmitted(record, account);
      await draft.clearDraft();
      setCreated(record);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The Petty Cash request could not be submitted.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (draftSaved)
    return (
      <ManualDraftConfirmation
        createHref="/beta/payment-requests/petty-cash/new"
        paymentType="PETTY_CASH"
        recordsHref="/beta/payment-records/petty-cash?scope=mine"
      />
    );

  if (created)
    return (
      <PettyCashConfirmation
        request={created}
        onCreateAnother={() => {
          if (initialRecord) {
            window.location.assign("/beta/payment-requests/petty-cash/new");
            return;
          }
          setCreated(null);
          setStage("FORM");
          setRequestDate(today());
          setError("");
          setFieldErrors({});
          setLines([makeLine()]);
          setNotes("");
          setConfirmed(false);
        }}
      />
    );

  if (stage === "REVIEW")
    return (
      <main className={styles.compactReviewPage}>
        <header className={styles.compactPageEyebrow}>
          Payment Requests / Petty Cash <strong>Review</strong>
        </header>
        {error && (
          <div className={styles.error} role="alert">
            {error}
          </div>
        )}
        <article className={styles.compactReviewCard}>
          <div className={styles.compactReviewMain}>
            <header className={styles.compactReviewHeader}>
              <span className={styles.compactTypeBadge}>PC</span>
              <span>Petty Cash request</span>
              <h1>Review Petty Cash Request</h1>
              <p>
                Check the request before submitting it into the approval
                workflow.
              </p>
            </header>
            <section className={styles.compactReviewSection}>
              <h2>Request summary</h2>
              <dl className={styles.compactSummaryGrid}>
                <div>
                  <dt>Requester</dt>
                  <dd>{account?.name}</dd>
                </div>
                <div>
                  <dt>Request date</dt>
                  <dd>{requestDate}</dd>
                </div>
                <div>
                  <dt>Location</dt>
                  <dd>{location.replace("_", " ")}</dd>
                </div>
                <div>
                  <dt>Entries</dt>
                  <dd>{lines.length}</dd>
                </div>
                <div>
                  <dt>Notes</dt>
                  <dd>{notes || "—"}</dd>
                </div>
              </dl>
            </section>
            <section className={styles.compactReviewSection}>
              <h2>
                Petty Cash entries{" "}
                <small>
                  {lines.length} {lines.length === 1 ? "entry" : "entries"}
                </small>
              </h2>
              <div className={styles.compactTableWrap}>
                <table className={styles.compactReviewTable}>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Description</th>
                      <th>Purpose / account</th>
                      <th>Project Name</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((line, index) => (
                      <tr key={line.id}>
                        <td>{index + 1}</td>
                        <td>{line.details}</td>
                        <td>{line.accountType}</td>
                        <td>
                          {line.division}
                          <small>
                            Sub-project: {line.projectSubCode || "—"}
                          </small>
                        </td>
                        <td>
                          <strong>RM {Number(line.amount).toFixed(2)}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={4}>Total requested</td>
                      <td>RM {total.toFixed(2)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          </div>
          <aside className={styles.compactReviewAside}>
            {supportingFileName && (
              <div className={styles.compactNextStep}>
                <span>Supporting document</span>
                <p>{supportingFileName}</p>
              </div>
            )}
            <span>Total requested</span>
            <strong>RM {total.toFixed(2)}</strong>
            <small>
              {lines.length} {lines.length === 1 ? "entry" : "entries"} · Petty
              Cash
            </small>
            <div className={styles.compactNextStep}>
              <span>What happens next</span>
              <p>
                For staff requests, the Manager is notified and the Director
                approves before Finance processing. Receipts and any unused
                balance are recorded during reconciliation.
              </p>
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
                    ? "Resubmit request"
                    : "Submit request"}
              </button>
              <button
                className={styles.secondaryButton}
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
    <main className={`${styles.requestPage} ${styles.pettyPrototype}`}>
      {initialRecord && (
        <div className={styles.formBackRow}>
          <Link
            href={`/beta/payment-records/petty-cash/${encodeURIComponent(initialRecord.requestNumber)}`}
          >
            ← Back to Petty Cash request
          </Link>
        </div>
      )}
      <header className={styles.requestHeader}>
        <div>
          <p className={styles.pettyCashEyebrow}>
            <b>PC</b> Petty Cash
          </p>
          <h1>
            {initialRecord
              ? `Edit ${initialRecord.requestNumber}`
              : "New Petty Cash request"}
          </h1>
          <span>
            Request funds for planned work expenses below RM300. Receipts and
            any unused balance are recorded during reconciliation, after Finance
            releases the money.
          </span>
        </div>
        <strong>{initialRecord ? "Correction" : "Draft"}</strong>
      </header>
      <form
        className={styles.pettyForm}
        noValidate
        onSubmit={review}
        ref={formRef}
      >
        {error && (
          <div className={styles.error} role="alert">
            {error}
          </div>
        )}
        <div className={styles.pettyFormLayout}>
          <article className={styles.pettyMainCard}>
            <section className={styles.pettySection}>
              <div className={styles.sectionHeading}>
                <div>
                  <span>1</span>
                  <div>
                    <h2>Request &amp; reviewers</h2>
                    <p>When, where and who approves it</p>
                  </div>
                </div>
              </div>
              <div className={styles.fieldGrid}>
                <label>
                  <span>
                    Request date <em className={styles.requiredMark}>*</em>
                  </span>
                  <input
                    {...invalidFieldProps(
                      "petty-request-date-error",
                      fieldErrors.requestDate,
                    )}
                    type="date"
                    value={requestDate}
                    onChange={(event) => {
                      setRequestDate(event.target.value);
                      clearFieldError("requestDate");
                    }}
                  />
                  <FieldError id="petty-request-date-error">
                    {fieldErrors.requestDate}
                  </FieldError>
                </label>
                <label>
                  <span>
                    Contact <em className={styles.requiredMark}>*</em>
                  </span>
                  <input
                    {...invalidFieldProps(
                      "petty-contact-error",
                      fieldErrors.contact,
                    )}
                    value={contact}
                    onChange={(event) => {
                      setContact(event.target.value);
                      clearFieldError("contact");
                    }}
                    placeholder="Phone or email"
                  />
                  <FieldError id="petty-contact-error">
                    {fieldErrors.contact}
                  </FieldError>
                </label>
                <label>
                  <span>
                    Location <em className={styles.requiredMark}>*</em>
                  </span>
                  <select
                    value={location}
                    onChange={(event) =>
                      setLocation(
                        event.target.value as CreatePettyCashInput["location"],
                      )
                    }
                  >
                    {PETTY_CASH_LOCATIONS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>
                {
                  <label
                    className={`${styles.reviewerField} ${
                      account?.role === "manager"
                        ? styles.reviewerFieldFull
                        : ""
                    }`}
                  >
                    <span>
                      Director approver{" "}
                      <em className={styles.requiredMark}>*</em>
                    </span>
                    <select
                      {...invalidFieldProps(
                        "petty-director-error",
                        fieldErrors.directorId,
                      )}
                      value={directorId}
                      onChange={(event) => {
                        setDirectorId(event.target.value);
                        clearFieldError("directorId");
                      }}
                    >
                      <option value="">Choose Director</option>
                      {initialRecord?.directorApproverId &&
                        !directors.some(
                          (item) =>
                            item.id === initialRecord.directorApproverId,
                        ) && (
                          <option value={initialRecord.directorApproverId}>
                            {initialRecord.directorApproverId} (previously
                            assigned)
                          </option>
                        )}
                      {directors.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                    <FieldError id="petty-director-error">
                      {fieldErrors.directorId}
                    </FieldError>
                    {directorDirectoryError && (
                      <small role="alert">{directorDirectoryError}</small>
                    )}
                  </label>
                }
                {
                  <label className={styles.reviewerField}>
                    <span>
                      Assigned project Managers{" "}
                      <em className={styles.requiredMark}>*</em>
                    </span>
                    <input
                      {...invalidFieldProps(
                        "petty-manager-error",
                        fieldErrors.managerId,
                      )}
                      readOnly
                      value={managerName}
                      placeholder="Assigned in Administration by project"
                    />
                    <FieldError id="petty-manager-error">
                      {fieldErrors.managerId}
                    </FieldError>
                  </label>
                }
                {(needsAlternate || developerManager) && (
                  <label className={`${styles.reviewerField} ${styles.reviewerFieldFull}`}>
                    <span>
                      {needsAlternate
                        ? "Choose another active Manager"
                        : "Developer Manager testing (optional)"}
                    </span>
                    <select
                      value={alternateManagerId}
                      onChange={(e) => setAlternateManagerId(e.target.value)}
                    >
                      <option value="">Use assigned project Managers</option>
                      {managerChoices.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <p className={styles.workflowHelp}>
                  The Admin setting at submission determines whether every
                  assigned Manager must approve before Director review. Finance
                  processing is handled by another Finance user when you are the
                  requester.
                </p>
              </div>
            </section>
            <section className={styles.pettySection}>
              <div className={styles.sectionHeading}>
                <div>
                  <span>2</span>
                  <div>
                    <h2>Planned expenses</h2>
                    <p>Estimate how the Petty Cash will be used.</p>
                  </div>
                </div>
                <button
                  className={styles.secondaryButton}
                  type="button"
                  onClick={() =>
                    setLines((current) => [...current, makeLine()])
                  }
                >
                  + Add expense
                </button>
              </div>
              <div className={styles.plannedExpenseList}>
                {lines.map((line, index) => (
                  <article className={styles.plannedExpenseCard} key={line.id}>
                    <header>
                      <strong>Expense {index + 1}</strong>
                      <button
                        aria-label={`Remove expense ${index + 1}`}
                        disabled={lines.length === 1}
                        onClick={() =>
                          setLines((current) =>
                            current.filter((item) => item.id !== line.id),
                          )
                        }
                        type="button"
                      >
                        ×
                      </button>
                    </header>
                    <label className={styles.expensePurposeField}>
                      <span>
                        Details / purpose{" "}
                        <em className={styles.requiredMark}>*</em>
                      </span>
                      <input
                        {...invalidFieldProps(
                          `${line.id}-petty-details-error`,
                          fieldErrors.lines?.[line.id]?.details,
                        )}
                        value={line.details}
                        onChange={(event) =>
                          updateLine(line.id, { details: event.target.value })
                        }
                        placeholder="What is this expense for?"
                      />
                      <FieldError id={`${line.id}-petty-details-error`}>
                        {fieldErrors.lines?.[line.id]?.details}
                      </FieldError>
                    </label>
                    <div className={styles.expenseFieldGrid}>
                      <label>
                        <span>
                          Type of account{" "}
                          <em className={styles.requiredMark}>*</em>
                        </span>
                        <select
                          {...invalidFieldProps(
                            `${line.id}-petty-account-error`,
                            fieldErrors.lines?.[line.id]?.accountType,
                          )}
                          value={line.accountType}
                          onChange={(event) =>
                            updateLine(line.id, {
                              accountType: event.target.value,
                            })
                          }
                        >
                          <option value="">Choose account</option>
                          {line.accountType &&
                            !PETTY_CASH_ACCOUNT_TYPES.includes(
                              line.accountType as (typeof PETTY_CASH_ACCOUNT_TYPES)[number],
                            ) && (
                              <option value={line.accountType}>
                                {line.accountType} (saved value)
                              </option>
                            )}
                          {PETTY_CASH_ACCOUNT_TYPES.map((item) => (
                            <option key={item}>{item}</option>
                          ))}
                        </select>
                        <FieldError id={`${line.id}-petty-account-error`}>
                          {fieldErrors.lines?.[line.id]?.accountType}
                        </FieldError>
                      </label>
                      <label>
                        <span>
                          Project Name{" "}
                          <em className={styles.requiredMark}>*</em>
                        </span>
                        <select
                          {...invalidFieldProps(
                            `${line.id}-petty-division-error`,
                            fieldErrors.lines?.[line.id]?.division,
                          )}
                          value={line.division}
                          onChange={(event) =>
                            updateLine(line.id, {
                              division: event.target.value,
                            })
                          }
                        >
                          <option value="">Choose project</option>
                          {line.division &&
                            !projects.some(
                              (project) => project.code === line.division,
                            ) && (
                              <option value={line.division}>
                                {line.division} (saved value)
                              </option>
                            )}
                          {projects.map(({ code: item }) => (
                            <option key={item} value={item}>
                              {item}
                            </option>
                          ))}
                        </select>
                        <FieldError id={`${line.id}-petty-division-error`}>
                          {fieldErrors.lines?.[line.id]?.division}
                        </FieldError>
                      </label>
                      <label>
                        <span>
                          Sub-project code{" "}
                          <em className={styles.requiredMark}>*</em>
                        </span>
                        <select
                          aria-label={`Expense ${index + 1} sub-project code`}
                          value={line.projectSubCode ?? ""}
                          disabled={
                            !subprojects[line.division.trim().toUpperCase()]
                              ?.data
                          }
                          {...invalidFieldProps(
                            `${line.id}-petty-sub-code-error`,
                            fieldErrors.lines?.[line.id]?.projectSubCode,
                          )}
                          onChange={(event) =>
                            updateLine(line.id, {
                              projectSubCode: event.target.value,
                            })
                          }
                        >
                          <option value="">
                            {line.division
                              ? "Select sub-project code"
                              : "Select a project first"}
                          </option>
                          {(
                            subprojects[line.division.trim().toUpperCase()]
                              ?.data?.options ?? []
                          ).map((option) => (
                            <option key={option.suffix} value={option.suffix}>
                              {option.code} · {option.name}
                            </option>
                          ))}
                        </select>
                        {line.division &&
                          !subprojects[line.division.trim().toUpperCase()]
                            ?.data && (
                            <small>
                              {subprojects[line.division.trim().toUpperCase()]
                                ?.error || "Loading project sub-codes…"}{" "}
                              <button
                                type="button"
                                onClick={() =>
                                  setDirectoryVersion((v) => v + 1)
                                }
                              >
                                Retry
                              </button>
                            </small>
                          )}
                        <FieldError id={`${line.id}-petty-sub-code-error`}>
                          {fieldErrors.lines?.[line.id]?.projectSubCode}
                        </FieldError>
                      </label>
                      <label>
                        <span>
                          Est. amount (RM){" "}
                          <em className={styles.requiredMark}>*</em>
                        </span>
                        <DecimalInput
                          describedBy={`${line.id}-petty-amount-error`}
                          error={fieldErrors.lines?.[line.id]?.amount}
                          value={line.amount}
                          onValueChange={(amount) =>
                            updateLine(line.id, { amount })
                          }
                        />
                        <FieldError id={`${line.id}-petty-amount-error`}>
                          {fieldErrors.lines?.[line.id]?.amount}
                        </FieldError>
                      </label>
                    </div>
                  </article>
                ))}
              </div>
              <p className={styles.receiptNote}>
                Upload purchase receipts during reconciliation.
              </p>
            </section>
            <section className={styles.pettySection}>
              <div className={styles.sectionHeading}>
                <div>
                  <span>3</span>
                  <div>
                    <h2>Documents and remarks</h2>
                    <p>Add any supporting information available now.</p>
                  </div>
                </div>
              </div>
              <div className={styles.documentsGrid}>
                <div>
                  <label className={styles.notesField}>
                    <span>Supporting document (optional)</span>
                    <span className={styles.supportingUpload}>
                      <strong>Choose file</strong>
                      <small>PDF, JPG or PNG · maximum 2.5 MB</small>
                      <input
                        type="file"
                        accept={PETTY_CASH_SUPPORTING_TYPES.join(",")}
                        disabled={
                          readingDocument || saving || draft.isSavingDraft
                        }
                        onChange={selectSupportingDocument}
                      />
                    </span>
                  </label>
                  {documentError && <p role="alert">{documentError}</p>}
                  {supportingFileName && (
                    <div className={styles.reconciliationUpload}>
                      <span>{supportingFileName}</span>
                      <button
                        className={styles.secondaryButton}
                        disabled={
                          readingDocument || saving || draft.isSavingDraft
                        }
                        type="button"
                        onClick={() => {
                          setSupportingDocument(null);
                          setDocumentError("");
                        }}
                      >
                        Remove supporting document
                      </button>
                    </div>
                  )}
                </div>
                <label className={styles.notesField}>
                  <span>Additional remarks</span>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Add project context or an explanation for these expenses"
                  />
                </label>
              </div>
            </section>
          </article>
          <aside className={styles.pettySummaryCard}>
            <span>Request total</span>
            <strong
              className={
                total >= PETTY_CASH_REQUEST_LIMIT
                  ? styles.pettyTotalOverLimit
                  : ""
              }
            >
              RM {total.toFixed(2)}
            </strong>
            <dl>
              <div>
                <dt>Request type</dt>
                <dd>Petty Cash</dd>
              </div>
              <div>
                <dt>Items</dt>
                <dd>{lines.length}</dd>
              </div>
              <div>
                <dt>Limit</dt>
                <dd>Below RM{PETTY_CASH_REQUEST_LIMIT.toFixed(2)}</dd>
              </div>
              <div>
                <dt>
                  {location === "PENANG" ? "Penang" : "KL"} balance / allocation
                </dt>
                <dd>
                  {availableFund
                    ? `RM${availableFund.balance.toFixed(2)} / RM${availableFund.allocation.toFixed(2)}`
                    : officeError
                      ? "Unavailable"
                      : "Loading…"}
                </dd>
              </div>
              <div>
                <dt>After this request</dt>
                <dd>
                  {availableFund
                    ? `RM${Math.max(0, availableFund.balance - total).toFixed(2)}`
                    : "—"}
                </dd>
              </div>
            </dl>
            {officeError && (
              <p role="alert">
                {officeError}{" "}
                <button
                  type="button"
                  onClick={() => setFundVersion((v) => v + 1)}
                >
                  Retry office balance
                </button>
              </p>
            )}
            <small className={styles.balanceHelp}>
              Available cash updates after Finance records top-ups, cash release
              and returned balances. Pending requests do not reserve cash;
              Finance checks the balance again at release.
            </small>
            <div
              {...invalidFieldProps("petty-total-error", fieldErrors.total)}
              className={`${styles.pettyPolicyBox} ${total >= PETTY_CASH_REQUEST_LIMIT || fundExceeded || fieldErrors.total ? styles.pettyPolicyError : ""}`}
              tabIndex={fieldErrors.total ? -1 : undefined}
            >
              <b>Policy check</b>
              <p>
                {!availableFund
                  ? officeError || "Checking the selected office fund…"
                  : fundExceeded
                    ? `Insufficient office balance. Available RM${availableFund.balance.toFixed(2)}.`
                    : total < PETTY_CASH_REQUEST_LIMIT
                      ? `Compliant. The total must stay below RM${PETTY_CASH_REQUEST_LIMIT.toFixed(2)}.`
                      : `Limit exceeded. Reduce the total to below RM${PETTY_CASH_REQUEST_LIMIT.toFixed(2)}.`}
              </p>
            </div>
            <FieldError id="petty-total-error">{fieldErrors.total}</FieldError>
            <div className={styles.pettyNextBox}>
              <b>What happens next</b>
              <p>
                After approval, Finance releases the money. You then reconcile
                with receipts and return any unused balance.
              </p>
            </div>
            <label>
              <input
                {...invalidFieldProps(
                  "petty-confirmed-error",
                  fieldErrors.confirmed,
                )}
                checked={confirmed}
                onChange={(event) => {
                  setConfirmed(event.target.checked);
                  clearFieldError("confirmed");
                }}
                type="checkbox"
              />
              <span>
                I confirm that these planned expenses and estimated amounts are
                accurate.
              </span>
            </label>
            <FieldError id="petty-confirmed-error">
              {fieldErrors.confirmed}
            </FieldError>
            <div className={styles.draftActions}>
              <button
                className={styles.primaryButton}
                disabled={saving || readingDocument}
                type="submit"
              >
                Continue to review →
              </button>
              <button
                className={styles.secondaryButton}
                disabled={draft.isSavingDraft || saving || readingDocument}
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
            <ManualDraftStatus message={draft.draftMessage} />
          </aside>
        </div>
      </form>
    </main>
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
        onValueChange(Number.isFinite(numeric) ? numeric : 0);
      }}
    />
  );
}

export function PettyCashForm({
  initialRecord,
}: {
  initialRecord?: PettyCashRecord;
}) {
  if (initialRecord)
    return (
      <main className={styles.requestPage}>
        <h1>Submitted Petty Cash request</h1>
        <p>
          Submitted requests cannot be amended or resubmitted. If a request was
          rejected, start a new form for the audit record. Reconciliation
          corrections use the existing reconciliation page.
        </p>
        <Link href="/beta/payment-requests/petty-cash/new">
          Start a new request
        </Link>
      </main>
    );
  return <PettyCashFormContent />;
}
