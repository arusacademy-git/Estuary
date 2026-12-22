"use client";
import type { InvoiceSubprojectChoices } from "@/features/administration/subprojects";

import { type ChangeEvent, useEffect, useMemo, useRef, useState } from "react";

import { createInvoicePayment } from "@/data/payment-requests/invoice-payment/api";
import type {
  InvoicePaymentPortion,
  InvoicePaymentRequestRecord,
  InvoiceTransferType,
  PaymentRequestDocument,
} from "@/domain/payment-requests/invoice-payment/types";
import { INVOICE_PAYMENT_PROJECTS } from "@/domain/payment-requests/invoice-payment/types";
import {
  type InvoicePaymentValidationErrors,
  validateInvoicePayment,
} from "@/domain/payment-requests/invoice-payment/validation";
import { hasValidationErrors } from "@/domain/validation/common-validation";
import {
  FieldError,
  invalidFieldProps,
} from "@/features/validation/field-error";
import {
  availableBetaAccounts,
  readBetaSession,
} from "@/lib/auth/beta-accounts";
import { amountToMalayWords } from "@/lib/currency/amount-words";
import { notifyManagerInvoicePaymentSubmitted } from "@/features/payment-request/notifications/invoice-payment-notifications";
import { ManualDraftConfirmation } from "../../shared/manual-draft-confirmation";
import { ManualDraftStatus } from "../../shared/manual-draft-status";
import { ProjectBudgetWarning } from "../../shared/project-budget-warning";
import { useManualFormDraft } from "@/features/payment-request/components/shared/use-manual-form-draft";
import { useActiveDirectors } from "@/features/payment-request/components/shared/use-active-directors";
import {
  projectManagersFor,
  useProjectManagerDirectory,
} from "@/features/payment-request/components/shared/use-project-manager-directory";

import { InvoicePaymentReview } from "./invoice-payment-review";
import { InvoicePaymentConfirmation } from "./invoice-payment-confirmation";

import styles from "./invoice-payment-form.module.css";

const MAX_DOCUMENT_COUNT = 5;
const MAX_TOTAL_DOCUMENT_SIZE = 2.5 * 1024 * 1024;
const ACCEPTED_DOCUMENT_TYPES = ["application/pdf", "image/png", "image/jpeg"];

function localDate() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function fileKey(file: File) {
  return `${file.name}-${file.size}-${file.lastModified}`;
}

function formatFileSize(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function readFile(file: File): Promise<PaymentRequestDocument> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error(`${file.name} could not be read.`));
        return;
      }
      resolve({
        id: fileKey(file),
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
        size: file.size,
        dataUrl: reader.result,
      });
    };
    reader.onerror = () => reject(new Error(`${file.name} could not be read.`));
    reader.readAsDataURL(file);
  });
}

export function InvoicePaymentForm({
  initialRecord,
}: {
  initialRecord?: InvoicePaymentRequestRecord;
}) {
  const initialProjectIsListed = initialRecord
    ? (INVOICE_PAYMENT_PROJECTS as readonly string[]).includes(
        initialRecord.projectName,
      )
    : false;
  const [account, setAccount] =
    useState<ReturnType<typeof readBetaSession>>(null);
  const { directors: allDirectors, directorDirectoryError } =
    useActiveDirectors(account);
  const directors = allDirectors.filter(
    (director) => director.id !== account?.id,
  );
  const [alternateManagerId, setAlternateManagerId] = useState("");
  const [requestDate, setRequestDate] = useState(
    initialRecord?.requestDate ?? localDate(),
  );
  const [projectSelection, setProjectSelection] = useState(
    initialRecord
      ? initialProjectIsListed
        ? initialRecord.projectName
        : "OTHER"
      : "",
  );
  const [otherProjectName, setOtherProjectName] = useState(
    initialRecord && !initialProjectIsListed ? initialRecord.projectName : "",
  );
  const [projectSubCode, setProjectSubCode] = useState(
    initialRecord?.projectSubCode ?? "",
  );
  const [subprojectDirectory, setSubprojectDirectory] = useState<{
    projectCode: string;
    status: "loading" | "ready" | "error";
    data?: InvoiceSubprojectChoices;
    error?: string;
  }>({ projectCode: "", status: "loading" });
  const [subprojectRevision, setSubprojectRevision] = useState(0);
  const [purpose, setPurpose] = useState(initialRecord?.purpose ?? "");
  const [vendorName, setVendorName] = useState(initialRecord?.vendorName ?? "");
  const [eInvoiceLink, setEInvoiceLink] = useState(
    initialRecord?.eInvoiceLink ?? "",
  );
  const [transferType, setTransferType] = useState<InvoiceTransferType | "">(
    initialRecord?.transferType ?? "",
  );
  const [paymentPortion, setPaymentPortion] = useState<
    InvoicePaymentPortion | ""
  >(initialRecord?.paymentPortion ?? "");
  const [paymentPortionOther, setPaymentPortionOther] = useState(
    initialRecord?.paymentPortionOther ?? "",
  );
  const [directorApproverId, setDirectorApproverId] = useState(
    initialRecord?.directorApproverId ?? "",
  );
  const [remarks, setRemarks] = useState(initialRecord?.remarks ?? "");
  const [invoiceTotal, setInvoiceTotal] = useState(
    initialRecord ? String(initialRecord.invoiceTotal) : "",
  );
  const taxAmount = 0;
  const [otherRequestedAmount, setOtherRequestedAmount] = useState(
    initialRecord?.paymentPortion === "OTHER"
      ? String(initialRecord.requestedAmount)
      : "",
  );
  const [documents, setDocuments] = useState<PaymentRequestDocument[]>(
    initialRecord?.supportingDocuments ?? [],
  );
  const [isReadingFiles, setIsReadingFiles] = useState(false);
  const [isReviewing, setIsReviewing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] =
    useState<InvoicePaymentValidationErrors>({});
  const formRef = useRef<HTMLFormElement>(null);
  const [draftSaved, setDraftSaved] = useState(false);
  const [createdRequest, setCreatedRequest] =
    useState<InvoicePaymentRequestRecord | null>(null);

  useEffect(() => {
    setAccount(readBetaSession());
  }, []);

  const draft = useManualFormDraft({
    paymentType: "INVOICE_PAYMENT",
    requesterId: account?.id,
    disabled: Boolean(initialRecord),
    getSnapshot: () => ({
      requestDate,
      projectSelection,
      projectSubCode,
      otherProjectName,
      purpose,
      vendorName,
      eInvoiceLink,
      transferType,
      paymentPortion,
      paymentPortionOther,
      directorApproverId,
      alternateManagerId,
      remarks,
      invoiceTotal,
      otherRequestedAmount,
      documents,
    }),
    restoreSnapshot: (value: {
      requestDate?: string;
      projectSelection?: string;
      projectSubCode?: string;
      otherProjectName?: string;
      purpose?: string;
      vendorName?: string;
      eInvoiceLink?: string;
      transferType?: InvoiceTransferType | "";
      paymentPortion?: InvoicePaymentPortion | "";
      paymentPortionOther?: string;
      alternateManagerId?: string;
      directorApproverId?: string;
      remarks?: string;
      invoiceTotal?: string;
      otherRequestedAmount?: string;
      documents?: PaymentRequestDocument[];
    }) => {
      if (value.requestDate) setRequestDate(value.requestDate);
      setProjectSelection(value.projectSelection ?? "");
      setProjectSubCode(value.projectSubCode ?? "");
      setOtherProjectName(value.otherProjectName ?? "");
      setPurpose(value.purpose ?? "");
      setVendorName(value.vendorName ?? "");
      setEInvoiceLink(value.eInvoiceLink ?? "");
      setTransferType(value.transferType ?? "");
      setPaymentPortion(value.paymentPortion ?? "");
      setPaymentPortionOther(value.paymentPortionOther ?? "");
      setDirectorApproverId(value.directorApproverId ?? "");
      setAlternateManagerId(value.alternateManagerId ?? "");
      setRemarks(value.remarks ?? "");
      setInvoiceTotal(value.invoiceTotal ?? "");
      setOtherRequestedAmount(value.otherRequestedAmount ?? "");
      setDocuments(value.documents ?? []);
    },
  });

  const projectName =
    projectSelection === "OTHER" ? otherProjectName.trim() : projectSelection;
  const projects = useProjectManagerDirectory();
  const [manager] = projectManagersFor(projects, [projectName]);
  const alternateManagers = [
    ...new Map(
      projects
        .filter(
          (project) => project.managerId && project.managerId !== account?.id,
        )
        .map((project) => [
          project.managerId,
          {
            id: project.managerId!,
            name: project.managerName || "Project Manager",
          },
        ]),
    ).values(),
  ];
  const needsAlternateManager = Boolean(manager && manager.id === account?.id);
  const developerManager = account?.developer
    ? availableBetaAccounts(account).find(
        (item) =>
          item.id === "estuary-developer-manager" && item.id !== account.id,
      )
    : undefined;
  const developerManagerSelected = Boolean(
    developerManager && alternateManagerId === developerManager.id,
  );
  const managerApproverId = developerManagerSelected
    ? developerManager!.id
    : needsAlternateManager
      ? alternateManagerId
      : (manager?.id ?? "");
  const managerName = developerManagerSelected
    ? developerManager!.name
    : needsAlternateManager
      ? (alternateManagers.find((item) => item.id === alternateManagerId)
          ?.name ?? "")
      : (manager?.name ?? "");
  const managerChoices = needsAlternateManager
    ? alternateManagers
    : manager
      ? [manager]
      : [];
  const developerManagerExtra =
    developerManager &&
    !managerChoices.some((item) => item.id === developerManager.id)
      ? [developerManager]
      : [];

  const projectKey = projectName.trim().toUpperCase();
  const subprojectReady =
    subprojectDirectory.projectCode === projectKey &&
    subprojectDirectory.status === "ready";
  const subprojectOptions = subprojectReady
    ? (subprojectDirectory.data?.options ?? [])
    : [];
  const selectedSubproject = subprojectOptions.find(
    (option) => option.suffix === projectSubCode.trim().toUpperCase(),
  );
  const subprojectError =
    subprojectDirectory.projectCode === projectKey
      ? subprojectDirectory.error
      : undefined;
  useEffect(() => {
    if (!projectKey) return;
    let active = true,
      revision = 0;
    let controller: AbortController | undefined;
    function load() {
      const current = ++revision;
      controller?.abort();
      controller = new AbortController();
      const signal = controller.signal;
      setSubprojectDirectory({ projectCode: projectKey, status: "loading" });
      void fetch(
        `/api/v1/administration/subprojects?routing=1&projectCode=${encodeURIComponent(projectKey)}`,
        { cache: "no-store", signal },
      )
        .then(async (response) => {
          const body = (await response.json().catch(() => null)) as {
            data?: InvoiceSubprojectChoices;
            message?: string;
          } | null;
          if (!response.ok || !body?.data)
            throw new Error(
              body?.message ?? "Sub-projects could not be loaded.",
            );
          const data = body.data;
          if (
            typeof data.projectCode !== "string" ||
            data.projectCode.toUpperCase() !== projectKey ||
            !["ADMIN", "SHARED"].includes(data.source) ||
            !Array.isArray(data.options) ||
            data.options.some(
              (option) =>
                !option ||
                typeof option.suffix !== "string" ||
                typeof option.name !== "string" ||
                typeof option.code !== "string",
            )
          )
            throw new Error("The sub-project directory response is invalid.");
          if (active && current === revision)
            setSubprojectDirectory({
              projectCode: projectKey,
              status: "ready",
              data,
            });
        })
        .catch((error) => {
          if (active && !signal.aborted && current === revision)
            setSubprojectDirectory({
              projectCode: projectKey,
              status: "error",
              error:
                error instanceof Error
                  ? error.message
                  : "Sub-projects could not be loaded.",
            });
        });
    }
    const timer = window.setTimeout(load, 150);
    window.addEventListener("focus", load);
    return () => {
      active = false;
      controller?.abort();
      window.clearTimeout(timer);
      window.removeEventListener("focus", load);
    };
  }, [projectKey, subprojectRevision]);
  const requestedAmount = useMemo(() => {
    const total = Number(invoiceTotal) || 0;
    if (paymentPortion === "UPFRONT_50" || paymentPortion === "BALANCE_50") {
      return total * 0.5;
    }
    if (paymentPortion === "FULL") return total;
    if (paymentPortion === "OTHER") return Number(otherRequestedAmount) || 0;
    return 0;
  }, [invoiceTotal, otherRequestedAmount, paymentPortion]);

  const amountInWords = useMemo(
    () => amountToMalayWords(requestedAmount),
    [requestedAmount],
  );

  async function selectDocuments(event: ChangeEvent<HTMLInputElement>) {
    setError("");
    const selected = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!selected.length) return;

    const invalid = selected.find(
      (file) =>
        !ACCEPTED_DOCUMENT_TYPES.includes(file.type) &&
        !/\.(pdf|png|jpe?g)$/i.test(file.name),
    );
    if (invalid) {
      setError(`${invalid.name} is not supported. Use PDF, PNG or JPG.`);
      return;
    }

    const existingIds = new Set(documents.map((document) => document.id));
    const unique = selected.filter((file) => !existingIds.has(fileKey(file)));
    if (documents.length + unique.length > MAX_DOCUMENT_COUNT) {
      setError(`Attach no more than ${MAX_DOCUMENT_COUNT} documents.`);
      return;
    }

    const totalSize =
      documents.reduce((sum, document) => sum + document.size, 0) +
      unique.reduce((sum, file) => sum + file.size, 0);
    if (totalSize > MAX_TOTAL_DOCUMENT_SIZE) {
      setError(
        "The combined document size must be smaller than 2.5 MB for this local prototype.",
      );
      return;
    }

    setIsReadingFiles(true);
    try {
      const readDocuments = await Promise.all(unique.map(readFile));
      setDocuments((current) => [...current, ...readDocuments]);
    } catch (fileError) {
      setError(
        fileError instanceof Error
          ? fileError.message
          : "The documents could not be read.",
      );
    } finally {
      setIsReadingFiles(false);
    }
  }

  function clearFieldError(field: keyof InvoicePaymentValidationErrors) {
    if (!fieldErrors[field]) return;
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  }

  function validateForm() {
    const errors = validateInvoicePayment({
      requestDate,
      projectSelection,
      projectName,
      projectSubCode,
      projectSubCodeOptions: subprojectOptions.map((option) => option.suffix),
      otherProjectName,
      purpose,
      vendorName,
      eInvoiceLink,
      transferType,
      paymentPortion,
      paymentPortionOther,
      managerApproverId,
      directorApproverId,
      invoiceTotal: Number(invoiceTotal),
      requestedAmount,
    });
    if (
      directorApproverId &&
      !directors.some((director) => director.id === directorApproverId)
    ) {
      errors.directorApproverId =
        "Choose an active Director from Administration.";
    }
    if (
      needsAlternateManager &&
      !developerManagerSelected &&
      !alternateManagers.some((item) => item.id === alternateManagerId)
    )
      errors.managerApproverId =
        "Choose another active Manager to receive the notification.";
    if (projectKey && !subprojectReady)
      errors.projectSubCode =
        subprojectError ?? "Wait for the project sub-codes to load.";
    return errors;
  }

  function continueToReview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setFieldErrors({});
    if (!account) {
      setError("A signed-in requester account is required.");
      return;
    }
    const nextFieldErrors = validateForm();
    if (hasValidationErrors(nextFieldErrors)) {
      setFieldErrors(nextFieldErrors);
      requestAnimationFrame(() => {
        formRef.current
          ?.querySelector<HTMLElement>('[aria-invalid="true"]')
          ?.focus();
      });
      return;
    }
    setIsReviewing(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submitRequest() {
    const nextFieldErrors = validateForm();
    if (
      hasValidationErrors(nextFieldErrors) ||
      !account ||
      !transferType ||
      !paymentPortion
    ) {
      setFieldErrors(nextFieldErrors);
      setError(account ? "" : "A signed-in requester account is required.");
      setIsReviewing(false);
      return;
    }

    setIsSaving(true);
    setError("");
    try {
      const input = {
        organizationId: "beta-arus-org",
        requestDate,
        staffId: account.id,
        staffName: account.name,
        requesterRole: account.role,
        projectName: projectName.trim(),
        projectSubCode,
        title: purpose.trim(),
        purpose: purpose.trim(),
        vendorName: vendorName.trim(),
        eInvoiceLink: eInvoiceLink.trim(),
        transferType,
        paymentPortion,
        paymentPortionOther:
          paymentPortion === "OTHER" ? paymentPortionOther.trim() : undefined,
        managerApproverId,
        directorApproverId,
        currency: "MYR",
        invoiceTotal: Number(invoiceTotal),
        taxAmount: Number(taxAmount),
        requestedAmount,
        supportingDocuments: documents,
        remarks: remarks.trim() || undefined,
      } as const;
      const record = await createInvoicePayment(input);
      notifyManagerInvoicePaymentSubmitted(record, account);
      await draft.clearDraft();
      setCreatedRequest(record);
      setIsReviewing(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "The request could not be saved.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  if (draftSaved) {
    return (
      <ManualDraftConfirmation
        createHref="/beta/payment-requests/invoice-payment/new"
        paymentType="INVOICE_PAYMENT"
        recordsHref="/beta/payment-records/invoice-payments?scope=mine"
      />
    );
  }

  if (createdRequest) {
    return (
      <InvoicePaymentConfirmation
        request={createdRequest}
        onCreateAnother={() =>
          initialRecord
            ? window.location.assign("/beta/payment-records/invoice-payments")
            : window.location.assign(
                "/beta/payment-requests/invoice-payment/new",
              )
        }
      />
    );
  }

  if (isReviewing) {
    return (
      <InvoicePaymentReview
        documents={documents}
        eInvoiceLink={eInvoiceLink}
        error={error}
        invoiceTotal={Number(invoiceTotal)}
        isSaving={isSaving}
        paymentPortion={paymentPortion}
        paymentPortionOther={paymentPortionOther}
        projectName={projectName}
        projectSubCode={projectSubCode}
        purpose={purpose}
        requestDate={requestDate}
        requestedAmount={requestedAmount}
        staffName={account?.name ?? "Not available"}
        transferType={transferType}
        vendorName={vendorName}
        onBack={() => setIsReviewing(false)}
        onSubmit={submitRequest}
      />
    );
  }

  return (
    <main className={`${styles.page} ${styles.invoicePrototype}`}>
      <PageHeader />
      {error && (
        <div className={styles.errorNotice} role="alert">
          {error}
        </div>
      )}
      {subprojectError && (
        <div className={styles.errorNotice} role="alert">
          {subprojectError}{" "}
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => {
              setSubprojectDirectory({
                projectCode: projectKey,
                status: "loading",
              });
              setSubprojectRevision((value) => value + 1);
            }}
          >
            Reload sub-codes
          </button>
        </div>
      )}
      <form
        className={styles.formLayout}
        noValidate
        ref={formRef}
        onSubmit={continueToReview}
      >
        <ProjectBudgetWarning
          accountId={account?.id}
          allocations={[
            { projectReference: projectName, amount: requestedAmount },
          ]}
        />
        <div className={styles.formCard}>
          <FormSection
            index="1"
            title="Request Overview"
            copy="When the request is made and which project it is charged to"
          >
            <div className={`${styles.fieldGrid} ${styles.overviewGrid}`}>
              <Field
                error={fieldErrors.requestDate}
                errorId="invoice-request-date-error"
                label="Request date"
                required
              >
                <input
                  {...invalidFieldProps(
                    "invoice-request-date-error",
                    fieldErrors.requestDate,
                  )}
                  required
                  type="date"
                  value={requestDate}
                  onChange={(event) => {
                    setRequestDate(event.target.value);
                    clearFieldError("requestDate");
                  }}
                />
              </Field>
              <Field
                error={fieldErrors.projectName}
                errorId="invoice-project-error"
                label="Project name"
                required
                help="If your project is not listed, select Other and enter it below."
              >
                <select
                  {...invalidFieldProps(
                    "invoice-project-error",
                    fieldErrors.projectName,
                  )}
                  required
                  value={projectSelection}
                  onChange={(event) => {
                    setProjectSelection(event.target.value);
                    setAlternateManagerId("");
                    setProjectSubCode("");
                    clearFieldError("projectSubCode");
                    clearFieldError("projectName");
                    clearFieldError("otherProjectName");
                    clearFieldError("managerApproverId");
                    if (event.target.value !== "OTHER") {
                      setOtherProjectName("");
                    }
                  }}
                >
                  <option value="">Select a project</option>
                  {projects.map(({ code: project }) => (
                    <option key={project} value={project}>
                      {project}
                    </option>
                  ))}
                  <option value="OTHER">Other</option>
                </select>

                {projectSelection === "OTHER" && (
                  <input
                    {...invalidFieldProps(
                      "invoice-other-project-error",
                      fieldErrors.otherProjectName,
                    )}
                    required
                    placeholder="Enter the Project Name"
                    value={otherProjectName}
                    onChange={(event) => {
                      setOtherProjectName(event.target.value);
                      setAlternateManagerId("");
                      setProjectSubCode("");
                      clearFieldError("otherProjectName");
                      clearFieldError("managerApproverId");
                    }}
                  />
                )}
                <FieldError id="invoice-other-project-error">
                  {fieldErrors.otherProjectName}
                </FieldError>
              </Field>
              <Field
                label="Sub-project code"
                required
                error={fieldErrors.projectSubCode}
                errorId="invoice-project-sub-code-error"
                help={
                  !projectKey
                    ? "Pick a project to see its sub-projects"
                    : (subprojectError ??
                      (!subprojectReady
                        ? "Loading sub-projects…"
                        : !subprojectOptions.length
                          ? "No active sub-projects. Ask an administrator to activate one."
                          : projectSubCode && !selectedSubproject
                            ? "The saved sub-code is no longer available. Choose a current sub-project."
                            : subprojectDirectory.data?.source === "ADMIN"
                              ? `${subprojectOptions.length} active sub-projects from Administration`
                              : "Temporary shared codes — no Admin sub-projects have been added for this project yet."))
                }
              >
                <select
                  {...invalidFieldProps(
                    "invoice-project-sub-code-error",
                    fieldErrors.projectSubCode,
                  )}
                  required
                  disabled={
                    !projectKey || !subprojectReady || !subprojectOptions.length
                  }
                  value={selectedSubproject?.suffix ?? ""}
                  onChange={(event) => {
                    setProjectSubCode(event.target.value);
                    clearFieldError("projectSubCode");
                  }}
                >
                  <option value="">
                    {projectName.trim()
                      ? "Select sub-project code"
                      : "Select a project first"}
                  </option>
                  {subprojectOptions.map((option) => (
                    <option
                      key={option.id ?? option.code}
                      value={option.suffix}
                    >
                      {option.name
                        ? `${option.suffix} — ${option.name}`
                        : option.suffix}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </FormSection>

          <FormSection
            index="2"
            title="Invoice Details"
            copy="Information required to verify and process the e-invoice"
          >
            <div className={styles.fieldGrid}>
              <Field
                error={fieldErrors.vendorName}
                errorId="invoice-vendor-error"
                label="Contractor / Vendor name"
                required
              >
                <input
                  {...invalidFieldProps(
                    "invoice-vendor-error",
                    fieldErrors.vendorName,
                  )}
                  required
                  placeholder="Enter the vendor name shown on the invoice"
                  value={vendorName}
                  onChange={(event) => {
                    setVendorName(event.target.value);
                    clearFieldError("vendorName");
                  }}
                />
              </Field>
              <Field
                error={fieldErrors.eInvoiceLink}
                errorId="invoice-link-error"
                label="E-invoice link"
                required
                help="Use the complete URL beginning with https://"
              >
                <input
                  {...invalidFieldProps(
                    "invoice-link-error",
                    fieldErrors.eInvoiceLink,
                  )}
                  required
                  type="url"
                  placeholder="https://..."
                  value={eInvoiceLink}
                  onChange={(event) => {
                    setEInvoiceLink(event.target.value);
                    clearFieldError("eInvoiceLink");
                  }}
                />
              </Field>
            </div>
            <div className={styles.choiceStack}>
              <ChoiceGroup
                error={fieldErrors.transferType}
                errorId="invoice-transfer-type-error"
                legend="Transfer type"
                required
              >
                <Choice
                  checked={transferType === "GIRO"}
                  label="GIRO transfer"
                  description="Processed on the next working day"
                  onChange={() => {
                    setTransferType("GIRO");
                    clearFieldError("transferType");
                  }}
                />
                <Choice
                  checked={transferType === "INSTANT"}
                  label="Instant transfer"
                  description="Process the payment immediately"
                  onChange={() => {
                    setTransferType("INSTANT");
                    clearFieldError("transferType");
                  }}
                />
              </ChoiceGroup>
              <ChoiceGroup
                error={fieldErrors.paymentPortion}
                errorId="invoice-payment-portion-error"
                legend="Payment portion"
                required
              >
                <Choice
                  checked={paymentPortion === "UPFRONT_50"}
                  label="50% upfront payment"
                  onChange={() => {
                    setPaymentPortion("UPFRONT_50");
                    clearFieldError("paymentPortion");
                    clearFieldError("paymentPortionOther");
                    clearFieldError("requestedAmount");
                  }}
                />
                <Choice
                  checked={paymentPortion === "BALANCE_50"}
                  label="50% balance payment"
                  onChange={() => {
                    setPaymentPortion("BALANCE_50");
                    clearFieldError("paymentPortion");
                    clearFieldError("paymentPortionOther");
                    clearFieldError("requestedAmount");
                  }}
                />
                <Choice
                  checked={paymentPortion === "FULL"}
                  label="Full payment"
                  onChange={() => {
                    setPaymentPortion("FULL");
                    clearFieldError("paymentPortion");
                    clearFieldError("paymentPortionOther");
                    clearFieldError("requestedAmount");
                  }}
                />
                <Choice
                  checked={paymentPortion === "OTHER"}
                  label="Other"
                  onChange={() => {
                    setPaymentPortion("OTHER");
                    clearFieldError("paymentPortion");
                  }}
                />
                {paymentPortion === "OTHER" && (
                  <input
                    {...invalidFieldProps(
                      "invoice-payment-portion-other-error",
                      fieldErrors.paymentPortionOther,
                    )}
                    className={styles.otherInput}
                    required
                    placeholder="Describe the payment portion"
                    value={paymentPortionOther}
                    onChange={(event) => {
                      setPaymentPortionOther(event.target.value);
                      clearFieldError("paymentPortionOther");
                    }}
                  />
                )}
                <FieldError id="invoice-payment-portion-other-error">
                  {fieldErrors.paymentPortionOther}
                </FieldError>
              </ChoiceGroup>
            </div>
            <div className={`${styles.fieldGrid} ${styles.purposeFieldGrid}`}>
              <Field
                className={styles.fullWidth}
                error={fieldErrors.purpose}
                errorId="invoice-purpose-error"
                label="Purpose of payment"
                required
              >
                <textarea
                  {...invalidFieldProps(
                    "invoice-purpose-error",
                    fieldErrors.purpose,
                  )}
                  required
                  rows={3}
                  placeholder="Describe the services, billing period and reason for payment"
                  value={purpose}
                  onChange={(event) => {
                    setPurpose(event.target.value);
                    clearFieldError("purpose");
                  }}
                />
              </Field>
            </div>
          </FormSection>

          <FormSection
            index="3"
            title="Payment Amount"
            copy="Enter the invoice total; Estuary calculates the requested amount from the selected payment portion"
          >
            <div className={styles.fieldGrid}>
              <Field
                label="Invoice total"
                required
                error={fieldErrors.invoiceTotal}
                errorId="invoice-total-error"
                help="Total shown on the invoice (MYR)"
              >
                <input
                  aria-label="Invoice total"
                  {...invalidFieldProps(
                    "invoice-total-error",
                    fieldErrors.invoiceTotal,
                  )}
                  required
                  inputMode="decimal"
                  type="text"
                  placeholder="0.00"
                  value={invoiceTotal}
                  onChange={(event) => {
                    setInvoiceTotal(event.target.value);
                    clearFieldError("invoiceTotal");
                    clearFieldError("requestedAmount");
                  }}
                />
              </Field>
              <Field
                label="Amount requested"
                required
                error={fieldErrors.requestedAmount}
                errorId="invoice-requested-amount-error"
                help={
                  paymentPortion === "OTHER"
                    ? "Custom payment portion (MYR)"
                    : "Calculated automatically"
                }
              >
                {paymentPortion === "OTHER" ? (
                  <input
                    aria-label="Amount requested"
                    {...invalidFieldProps(
                      "invoice-requested-amount-error",
                      fieldErrors.requestedAmount,
                    )}
                    required
                    inputMode="decimal"
                    type="text"
                    placeholder="0.00"
                    value={otherRequestedAmount}
                    onChange={(event) => {
                      setOtherRequestedAmount(event.target.value);
                      clearFieldError("requestedAmount");
                    }}
                  />
                ) : (
                  <input
                    aria-label="Amount requested"
                    disabled
                    value={
                      paymentPortion ? `RM ${requestedAmount.toFixed(2)}` : ""
                    }
                    placeholder="Select payment portion"
                  />
                )}
              </Field>
            </div>
            <div className={styles.amountWordsBox}>
              <span>Amount requested in words</span>
              <output>{amountInWords}</output>
            </div>
          </FormSection>

          <FormSection
            index="4"
            title="Supporting Documents"
            copy="Attach the e-invoice or supporting proof if available"
            optional
          >
            <div className={styles.uploadField}>
              <input
                accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                id="invoice-documents"
                multiple
                type="file"
                onChange={selectDocuments}
              />
              <label className={styles.uploadArea} htmlFor="invoice-documents">
                <strong>
                  {isReadingFiles ? "Reading files…" : "Choose files"}
                </strong>
                <span>
                  {documents.length
                    ? `${documents.length} file${documents.length === 1 ? "" : "s"} selected`
                    : "No file chosen"}
                  {" · "}PDF, PNG or JPG · max 5 files · 2.5 MB combined
                </span>
              </label>
              {documents.length > 0 && (
                <ul className={styles.documentList}>
                  {documents.map((document) => (
                    <li key={document.id}>
                      <div>
                        <strong>{document.fileName}</strong>
                        <span>{formatFileSize(document.size)}</span>
                      </div>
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
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </FormSection>

          <FormSection
            index="5"
            title="Review Workflow"
            copy="The Admin setting at submission determines whether Manager approval is required before Director review"
          >
            <div className={styles.fieldGrid}>
              <Field
                error={fieldErrors.managerApproverId}
                errorId="invoice-manager-error"
                label="Project manager"
                required
              >
                {needsAlternateManager || developerManager ? (
                  <select
                    value={managerApproverId}
                    disabled={!manager}
                    {...invalidFieldProps(
                      "invoice-manager-error",
                      fieldErrors.managerApproverId,
                    )}
                    onChange={(event) => {
                      setAlternateManagerId(event.target.value);
                      clearFieldError("managerApproverId");
                    }}
                  >
                    {!manager ? (
                      <option value="">Select a project first</option>
                    ) : needsAlternateManager ? (
                      <option value="">Choose another active Manager</option>
                    ) : null}
                    {[...managerChoices, ...developerManagerExtra].map(
                      (item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ),
                    )}
                  </select>
                ) : (
                  <input
                    readOnly
                    value={managerName}
                    placeholder="Assigned in Administration by project"
                  />
                )}
                {developerManager && (
                  <small>
                    Developer testing: you can select Developer Test Manager for
                    this request only.
                  </small>
                )}
                {needsAlternateManager && (
                  <small>
                    Choose another Manager for approval or
                    notification.
                  </small>
                )}
              </Field>
              <Field
                error={fieldErrors.directorApproverId}
                errorId="invoice-director-error"
                label="Director reviewer"
                required
              >
                <select
                  {...invalidFieldProps(
                    "invoice-director-error",
                    fieldErrors.directorApproverId,
                  )}
                  required
                  value={directorApproverId}
                  onChange={(event) => {
                    setDirectorApproverId(event.target.value);
                    clearFieldError("directorApproverId");
                  }}
                >
                  <option value="">Choose Director</option>
                  {directors.map((director) => (
                    <option key={director.id} value={director.id}>
                      {director.name}
                    </option>
                  ))}
                </select>
                {directorDirectoryError && (
                  <small role="alert">{directorDirectoryError}</small>
                )}
              </Field>
              <Field className={styles.fullWidth} label="Additional remarks">
                <textarea
                  rows={3}
                  placeholder="Optional notes for Manager, Director or Finance"
                  value={remarks}
                  onChange={(event) => setRemarks(event.target.value)}
                />
              </Field>
            </div>
          </FormSection>
        </div>

        <aside className={styles.summaryCard}>
          <div className={styles.summaryHeading}>
            <span>Amount requested</span>
            <strong>RM {requestedAmount.toFixed(2)}</strong>
          </div>
          <dl className={styles.summaryRows}>
            <SummaryRow label="Request type" value="Invoice Payment" />
            <SummaryRow
              label="Invoice total"
              value={`RM ${(Number(invoiceTotal) || 0).toFixed(2)}`}
            />
            <SummaryRow
              label="Payment portion"
              value={paymentPortionLabel(paymentPortion, paymentPortionOther)}
            />
            <SummaryRow
              label="Transfer type"
              value={transferTypeLabel(transferType)}
            />
          </dl>

          <div className={styles.checklist}>
            <h2>Checklist</h2>
            <ChecklistRow
              complete={Boolean(vendorName.trim())}
              label="Vendor name"
            />
            <ChecklistRow
              complete={Boolean(eInvoiceLink.trim())}
              label="E-invoice link"
            />
            <ChecklistRow
              complete={Boolean(transferType)}
              label="Transfer type"
            />
            <ChecklistRow
              complete={Boolean(paymentPortion)}
              label="Payment portion"
            />
            <ChecklistRow
              complete={Number(invoiceTotal) > 0}
              label="Invoice total"
            />
            <ChecklistRow
              complete={Boolean(directorApproverId)}
              label="Director reviewer"
            />
            <ChecklistRow
              complete={documents.length > 0}
              label="Supporting documents"
              optional
            />
          </div>

          <div className={styles.requirementNote}>
            <strong>Invoice requirement</strong>
            <p>
              The e-invoice must be billed to Arus Education Sdn. Bhd., include
              the company address and the contractor’s bank details.
            </p>
          </div>

          <footer className={styles.formActions}>
            <button
              className={styles.primaryButton}
              disabled={isReadingFiles}
              type="submit"
            >
              Continue to review <span aria-hidden="true">→</span>
            </button>
            <button
              className={styles.secondaryButton}
              disabled={draft.isSavingDraft || isReadingFiles}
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

function paymentPortionLabel(
  portion: InvoicePaymentPortion | "",
  other: string,
) {
  if (portion === "UPFRONT_50") return "50% upfront";
  if (portion === "BALANCE_50") return "50% balance";
  if (portion === "FULL") return "Full payment";
  if (portion === "OTHER") return other.trim() || "Other";
  return "Not selected";
}

function transferTypeLabel(type: InvoiceTransferType | "") {
  if (type === "GIRO") return "GIRO transfer";
  if (type === "INSTANT") return "Instant transfer";
  return "Not selected";
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function ChecklistRow({
  complete,
  label,
  optional = false,
}: {
  complete: boolean;
  label: string;
  optional?: boolean;
}) {
  return (
    <div className={complete ? styles.checklistComplete : ""}>
      <i aria-hidden="true" />
      <span>{label}</span>
      <small>{optional ? "Optional" : complete ? "Added" : "Required"}</small>
    </div>
  );
}

function PageHeader({ review = false }: { review?: boolean }) {
  return (
    <header className={styles.pageHeader}>
      <div>
        <p>
          <strong>INV</strong> Invoice Payment · E-Invoice / Monthly
        </p>
        <h1>
          {review ? "Review Invoice Payment" : "New Invoice Payment request"}
        </h1>
        {!review && (
          <small>
            Pay a contractor or vendor from an e-invoice. It goes to the
            assigned Director for review, then to Finance for payment. The
            Manager is notified.
          </small>
        )}
      </div>
      <span>{review ? "Review" : "Draft"}</span>
    </header>
  );
}

function FormSection({
  index,
  title,
  copy,
  required = false,
  optional = false,
  children,
}: {
  index?: string;
  title: string;
  copy: string;
  required?: boolean;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className={styles.formSection}>
      <div className={styles.sectionHeading}>
        {index && <span className={styles.sectionNumber}>{index}</span>}
        <div>
          <h2>{title}</h2>
          {required && <span data-kind="required">Required</span>}
          {optional && <span data-kind="optional">Optional</span>}
        </div>
        <p>{copy}</p>
      </div>
      {children}
    </section>
  );
}

function Field({
  label,
  required = false,
  help,
  className,
  error,
  errorId,
  children,
}: {
  label: string;
  required?: boolean;
  help?: string;
  className?: string;
  error?: string;
  errorId?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`${styles.field} ${className ?? ""}`}>
      <span>
        {label}
        {required && <em> *</em>}
      </span>
      {children}
      {errorId && <FieldError id={errorId}>{error}</FieldError>}
      {help && <small>{help}</small>}
    </label>
  );
}

function ChoiceGroup({
  legend,
  required = false,
  error,
  errorId,
  children,
}: {
  legend: string;
  required?: boolean;
  error?: string;
  errorId?: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset
      className={styles.choiceGroup}
      tabIndex={error ? -1 : undefined}
      {...(errorId ? invalidFieldProps(errorId, error) : {})}
    >
      <legend>
        {legend}
        {required && <em> *</em>}
      </legend>
      {children}
      {errorId && <FieldError id={errorId}>{error}</FieldError>}
    </fieldset>
  );
}

function Choice({
  checked,
  label,
  description,
  onChange,
}: {
  checked: boolean;
  label: string;
  description?: string;
  onChange: () => void;
}) {
  return (
    <label
      className={`${styles.choice} ${checked ? styles.choiceSelected : ""}`}
    >
      <input
        checked={checked}
        name={label.includes("transfer") ? "transfer" : "portion"}
        type="radio"
        onChange={onChange}
      />
      <span>
        <strong>{label}</strong>
        {description && <small>{description}</small>}
      </span>
    </label>
  );
}
