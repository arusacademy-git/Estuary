"use client";

import { useEffect, useRef, useState } from "react";

import Link from "next/link";

import { useRouter } from "next/navigation";

import { readBetaSession } from "@/lib/auth/beta-accounts";
import { useActiveDirectors } from "@/features/payment-request/components/shared/use-active-directors";

import { createLocalNotification } from "@/data/notifications/local-notification-store";

import {
  submitDraftPaymentVoucher,
} from "@/data/payment-vouchers/payment-voucher-api";
import {
  fetchManualFormDraft,
  saveManualFormDraft,
} from "@/data/payment-requests/manual-drafts/api";

import {
  convertBulkRowToCreatePaymentVoucherInput,
  createEmptyBulkPaymentVoucherRow,
} from "@/domain/payment-vouchers/bulk-upload";

import type { BulkPaymentVoucherRow } from "@/domain/payment-vouchers/bulk-upload";
import { bulkVoucherLimit, type BulkVoucherResult } from "@/domain/payment-vouchers/bulk-voucher-job";

import type { PaymentVoucherRecord } from "@/domain/payment-vouchers/types";

import { BulkCsvUploadPanel } from "./bulk-csv-upload-panel";

import { BulkManualEntryPanel } from "./bulk-manual-entry-panel";

import { BulkPreviewPanel } from "./bulk-preview-panel";

import styles from "./bulk-payment-voucher.module.css";

type BulkEntryMode = "manual" | "spreadsheet";

type BulkStep = "entry" | "preview" | "success" | "batch";

type BulkPaymentVoucherDraftSnapshot = {
  creationMode: "multiple";
  entryMode: BulkEntryMode;
  manualRows?: BulkPaymentVoucherRow[];
  rows?: BulkPaymentVoucherRow[];
  sourceUrl?: string;
};

async function requestBulkJob(body?: object, id?: string): Promise<BulkVoucherResult | null> {
  const endpoint = "/api/v1/payment-vouchers/bulk/jobs";
  const response = await fetch(id ? `${endpoint}?id=${encodeURIComponent(id)}` : endpoint, body
    ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
    : { cache: "no-store" });
  const result = await response.json() as { data?: BulkVoucherResult | null; message?: string };
  if (!response.ok) throw new Error(result.message ?? "Could not load the voucher batch.");
  return result.data ?? null;
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(amount);
}

export function BulkPaymentVoucherCreateFlow({
  onChangeCreationMethod,
}: { onChangeCreationMethod?: () => void } = {}) {
  const router = useRouter();
  const [account] = useState(() => readBetaSession());
  const { directors } = useActiveDirectors(account);
  const [activeManualDraftId, setActiveManualDraftId] = useState<string>();
  const requestId = useRef<string | undefined>(undefined);
  const [batch, setBatch] = useState<BulkVoucherResult | null>(null);
  const [batchError, setBatchError] = useState("");
  const [batchAction, setBatchAction] = useState(false);

  useEffect(() => {
    if (!account) return;
    const parameters = new URLSearchParams(window.location.search);
    if (parameters.get("draft") !== "1") return;
    const requestedDraftId = parameters.get("draftId") ?? undefined;
    let cancelled = false;
    fetchManualFormDraft<BulkPaymentVoucherDraftSnapshot>(
      "PAYMENT_VOUCHER",
      "beta-arus-org",
      account.id,
      requestedDraftId,
    )
      .then((savedDraft) => {
        if (cancelled || !savedDraft) return;
        setActiveManualDraftId(savedDraft.id);
        const savedRows =
          savedDraft.snapshot.manualRows ?? savedDraft.snapshot.rows;
        if (savedRows?.length) {
          const restoredRows = savedRows.map((row) => ({ ...row }));
          setManualRows(restoredRows);
          setSpreadsheetRows(restoredRows);
        }
        setSpreadsheetSourceUrl(savedDraft.snapshot.sourceUrl ?? "");
        setEntryMode(savedDraft.snapshot.entryMode === "spreadsheet" ? "spreadsheet" : "manual");
        setCurrentStep("entry");
      })
      .catch(() => {
        // The entry form remains available when a saved draft cannot be restored.
      });
    return () => {
      cancelled = true;
    };
  }, [account]);

  const [entryMode, setEntryMode] = useState<BulkEntryMode>("manual");

  const [currentStep, setCurrentStep] = useState<BulkStep>("entry");

  const [manualRows, setManualRows] = useState<BulkPaymentVoucherRow[]>([
    createEmptyBulkPaymentVoucherRow(),
  ]);

  const [previewRows, setPreviewRows] = useState<BulkPaymentVoucherRow[]>([]);

  const [previewSource, setPreviewSource] = useState<"spreadsheet" | "manual">(
    "manual",
  );

  const [spreadsheetRows, setSpreadsheetRows] = useState<
    BulkPaymentVoucherRow[]
  >([]);
  const [spreadsheetSourceUrl, setSpreadsheetSourceUrl] = useState("");

  const [createdVouchers, setCreatedVouchers] = useState<
    PaymentVoucherRecord[]
  >([]);

  const [selectedDraftIds, setSelectedDraftIds] = useState<string[]>([]);

  const [isSubmittingDrafts, setIsSubmittingDrafts] = useState(false);

  const [submissionMessage, setSubmissionMessage] = useState("");

  const [submissionError, setSubmissionError] = useState("");

  useEffect(() => {
    if (!account) return;
    let active = true;
    void requestBulkJob().then((last) => {
      if (active && last) setBatch((current) => current ?? last);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [account]);

  const batchId = batch?.id;
  const batchStatus = batch?.status;
  useEffect(() => {
    if (currentStep !== "batch" || !batchId || !["PENDING", "RUNNING"].includes(batchStatus ?? "")) return;
    let active = true;
    let checking = false;
    const timer = window.setInterval(async () => {
      if (checking) return;
      checking = true;
      try {
        const latest = await requestBulkJob(undefined, batchId);
        if (!active || !latest) return;
        setBatch(latest);
        setBatchError("");
        if (latest.status === "PENDING") await requestBulkJob({ action: "resume", id: batchId });
        if (latest.status === "COMPLETE") setActiveManualDraftId(undefined);
      } catch (error) {
        if (active) setBatchError(error instanceof Error ? error.message : "Could not refresh the batch.");
      } finally {
        checking = false;
      }
    }, 2500);
    return () => { active = false; window.clearInterval(timer); };
  }, [batchId, batchStatus, currentStep]);

  async function resumeBatch() {
    if (!batch) return;
    setBatchAction(true);
    setBatchError("");
    try {
      const latest = await requestBulkJob({ action: batch.status === "FAILED" ? "retry" : "resume", id: batch.id });
      if (latest) setBatch({ ...latest, status: latest.status === "FAILED" ? "PENDING" : latest.status });
    } catch (error) {
      setBatchError(error instanceof Error ? error.message : "Could not resume the batch.");
    } finally {
      setBatchAction(false);
    }
  }

  function openPreview(
    rows: BulkPaymentVoucherRow[],
    source: "spreadsheet" | "manual",
    sourceUrl = "",
  ) {
    setPreviewRows(rows);
    setPreviewSource(source);
    if (source === "spreadsheet") {
      setSpreadsheetRows(rows.map((row) => ({ ...row })));
      setSpreadsheetSourceUrl(sourceUrl);
    }
    setCurrentStep("preview");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  function handleBackFromPreview() {
    setCurrentStep("entry");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  async function handleCreateDrafts(selectedRows: BulkPaymentVoucherRow[]) {
    if (!account) throw new Error("Sign in to submit a voucher batch.");
    if (!selectedRows.length || selectedRows.length > bulkVoucherLimit)
      throw new Error(`Select between 1 and ${bulkVoucherLimit} vouchers.`);
    const fromGoogleSheet = previewSource === "spreadsheet";
    requestId.current ??= crypto.randomUUID();
    const job = await requestBulkJob({
      action: "start", requestId: requestId.current,
      sourceUrl: fromGoogleSheet ? spreadsheetSourceUrl : undefined,
      draftId: activeManualDraftId,
      rows: selectedRows.map((row) => ({
        sourceRowKey: row.sourceRowKey,
        voucher: { ...convertBulkRowToCreatePaymentVoucherInput(row, account.id, directors), fromGoogleSheet },
      })),
    });
    if (!job) throw new Error("Estuary did not return a voucher batch.");
    setBatch(job);
    setCurrentStep("batch");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSaveBatchDraft(selectedRows: BulkPaymentVoucherRow[]) {
    if (!account || !["staff", "manager", "finance"].includes(account.role)) {
      throw new Error(
        "Only Staff, Manager and Finance accounts can save Payment Voucher drafts.",
      );
    }
    await saveManualFormDraft({
      id: activeManualDraftId,
      organizationId: "beta-arus-org",
      requesterId: account.id,
      paymentType: "PAYMENT_VOUCHER",
      snapshot: {
        creationMode: "multiple",
        entryMode: previewSource,
        manualRows: selectedRows.map((row) => ({ ...row })),
        rows: selectedRows.map((row) => ({ ...row })),
        sourceUrl:
          previewSource === "spreadsheet" ? spreadsheetSourceUrl : undefined,
      },
    });
    window.dispatchEvent(new Event("estuary:action-counts-changed"));
    router.push("/beta/payment-vouchers?scope=mine");
  }

  function toggleDraftSelection(voucherId: string) {
    setSelectedDraftIds((currentIds) => {
      if (currentIds.includes(voucherId)) {
        return currentIds.filter((id) => id !== voucherId);
      }

      return [...currentIds, voucherId];
    });
  }

  function selectAllDrafts() {
    const draftIds = createdVouchers
      .filter((voucher) => voucher.status === "DRAFT")
      .map((voucher) => voucher.id);

    const allDraftsSelected =
      draftIds.length > 0 &&
      draftIds.every((id) => selectedDraftIds.includes(id));

    setSelectedDraftIds(allDraftsSelected ? [] : draftIds);
  }

  async function handleSubmitSelectedDrafts() {
    const account = readBetaSession();

    if (!account || !["staff", "manager", "finance"].includes(account.role)) {
      setSubmissionError(
        "Only Staff, Manager and Finance accounts can submit Payment Vouchers.",
      );

      return;
    }

    const selectedVouchers = createdVouchers.filter(
      (voucher) =>
        voucher.status === "DRAFT" && selectedDraftIds.includes(voucher.id),
    );

    if (selectedVouchers.length === 0) {
      setSubmissionError("Select at least one draft before submitting.");

      return;
    }

    const confirmed = window.confirm(
      `Submit ${selectedVouchers.length} ${
        selectedVouchers.length === 1 ? "Payment Voucher" : "Payment Vouchers"
      } to the assigned ${
        selectedVouchers.length === 1 ? "Director" : "Directors"
      }?`,
    );

    if (!confirmed) {
      return;
    }

    setIsSubmittingDrafts(true);
    setSubmissionMessage("");
    setSubmissionError("");

    try {
      const submittedById = new Map<string, PaymentVoucherRecord>();

      for (const voucher of selectedVouchers) {
        const submittedVoucher = await submitDraftPaymentVoucher(
          voucher.id,
          account.id,
        );

        submittedById.set(submittedVoucher.id, submittedVoucher);

        /*
         * Notify each assigned Director.
         * Notification failure does not undo
         * a successful voucher submission.
         */
        try {
          createLocalNotification({
            recipientId: submittedVoucher.directorId,

            actorId: account.id,

            type: "PAYMENT_VOUCHER_SUBMITTED",

            entityType: "PAYMENT_VOUCHER",

            entityId: submittedVoucher.id,

            referenceNumber: submittedVoucher.voucherNumber,

            title: "Payment Voucher requires approval",

            message: `${submittedVoucher.voucherNumber} was submitted by ${account.name} and requires your approval.`,

            href: `/beta/payment-vouchers/${submittedVoucher.id}`,
          });
        } catch (notificationError) {
          console.error(
            "The Payment Voucher was submitted, but the Director notification could not be created.",
            notificationError,
          );
        }
      }

      setCreatedVouchers((currentVouchers) =>
        currentVouchers.map(
          (voucher) => submittedById.get(voucher.id) ?? voucher,
        ),
      );

      setSelectedDraftIds([]);

      setSubmissionMessage(
        `${selectedVouchers.length} ${
          selectedVouchers.length === 1
            ? "Payment Voucher was"
            : "Payment Vouchers were"
        } submitted to the assigned ${
          selectedVouchers.length === 1 ? "Director" : "Directors"
        }.`,
      );
    } catch (error) {
      setSubmissionError(
        error instanceof Error
          ? error.message
          : "Unable to submit the selected Payment Vouchers.",
      );
    } finally {
      setIsSubmittingDrafts(false);
    }
  }

  function resetBulkFlow() {
    setEntryMode("manual");
    setCurrentStep("entry");

    setPreviewRows([]);
    setPreviewSource("manual");

    setCreatedVouchers([]);
    setSelectedDraftIds([]);

    setSubmissionMessage("");
    setSubmissionError("");

    setManualRows([createEmptyBulkPaymentVoucherRow()]);
    setSpreadsheetRows([]);
    setSpreadsheetSourceUrl("");
    setActiveManualDraftId(undefined);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  if (currentStep === "batch" && batch) {
    const saved = batch.items.filter((item) => item.voucherNumber).length;
    const failed = batch.items.filter((item) => item.error).length;
    return (
      <section className={styles.panel}>
        <div className={styles.pageHeading}>
          <h1>Bulk submission</h1>
          <p role="status">{saved} of {batch.items.length} vouchers submitted{failed ? ` · ${failed} need attention` : ""}.</p>
          {batchError && <p role="alert" className={styles.notice}>{batchError}</p>}
        </div>
        <div className={styles.sheetPreviewWrapper}>
          <table className={styles.sheetPreviewTable}>
            <thead><tr><th>Voucher</th><th>Recipient</th><th>Result</th></tr></thead>
            <tbody>{batch.items.map((item) => (
              <tr key={item.number}>
                <td>{item.number}</td><td>{item.recipientName}</td>
                <td>{item.voucherId && item.voucherNumber
                  ? <Link href={`/beta/payment-vouchers/${encodeURIComponent(item.voucherId)}`}>{item.voucherNumber}</Link>
                  : item.error ?? "Waiting"}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <div className={styles.formActions}>
          {batch.canResume && (
            <button className={styles.primary} type="button" onClick={resumeBatch} disabled={batchAction}>
              {batch.status === "FAILED" ? "Retry unfinished vouchers" : "Resume submission"}
            </button>
          )}
          <button className={styles.secondaryButton} type="button" onClick={() => {
            requestId.current = undefined;
            setCurrentStep("entry");
          }}>Back to Bulk PV</button>
        </div>
      </section>
    );
  }

  if (currentStep === "preview") {
    return (
      <div className={styles.bulkFlow}>
        <BulkPreviewPanel
          rows={previewRows}
          directors={directors}
          source={previewSource}
          onBack={handleBackFromPreview}
          onConfirm={handleCreateDrafts}
          onSaveDraft={handleSaveBatchDraft}
        />
      </div>
    );
  }

  if (currentStep === "success") {
    const remainingDrafts = createdVouchers.filter(
      (voucher) => voucher.status === "DRAFT",
    );

    const allDraftsSelected =
      remainingDrafts.length > 0 &&
      remainingDrafts.every((voucher) => selectedDraftIds.includes(voucher.id));

    const submittedVouchers = createdVouchers.filter(
      (voucher) => voucher.status !== "DRAFT",
    );

    const workflowStages = [
      {
        title: "Director approves and signs",
        copy: "The assigned Director reviews each voucher. The Manager is informed.",
        state: "active",
      },
      {
        title: "Finance processes payment",
        copy: "Finance processes payment, the Director confirms it in bank, then Finance generates the PV.",
        state: "pending",
      },
      {
        title: "Recipient signs the PV",
        copy: "The requester sends the generated Payment Voucher to the external recipient.",
        state: "pending",
      },
      {
        title: "Return signed PV",
        copy: "The requester returns the signed PV; Finance verifies and archives it.",
        state: "pending",
      },
    ] as const;

    return (
      <div className={styles.bulkFlow}>
        <header className={styles.bulkSuccessHeading}>
          <p className={styles.bulkBreadcrumb}>
            Payment Request › Payment Voucher › Multiple vouchers
          </p>
          <h1>Payment Vouchers</h1>
        </header>

        {submissionMessage && (
          <div className={styles.successNotice} role="status">
            {submissionMessage}
          </div>
        )}

        {submissionError && (
          <div className={styles.validationNotice} role="alert">
            {submissionError}
          </div>
        )}

        <section className={styles.summaryCard}>
          <div className={styles.summaryHeader}>
            <div className={styles.summaryHeaderText}>
              <p className={styles.summaryLabel}>
                {remainingDrafts.length === 0
                  ? "Created vouchers"
                  : "Batch vouchers"}
              </p>

              <h2>
                {remainingDrafts.length === 0
                  ? "Submitted vouchers"
                  : "Review and submit"}
              </h2>

              <span className={styles.summaryDescription}>
                {remainingDrafts.length === 0
                  ? "Open a voucher to check its details or progress."
                  : "Open an individual draft if it needs checking or editing."}
              </span>
            </div>

            {remainingDrafts.length > 0 && (
              <span className={styles.summaryBadge}>
                {remainingDrafts.length}{" "}
                {remainingDrafts.length === 1
                  ? "draft remaining"
                  : "drafts remaining"}
              </span>
            )}
          </div>

          {remainingDrafts.length > 0 && (
            <div className={styles.draftSelectionBar}>
              <label className={styles.selectAllControl}>
                <input
                  checked={allDraftsSelected}
                  disabled={remainingDrafts.length === 0}
                  onChange={selectAllDrafts}
                  type="checkbox"
                />

                <span>Select all drafts</span>
              </label>

              <span>{selectedDraftIds.length} selected</span>
            </div>
          )}

          <div
            className={`${styles.previewTableWrapper} ${
              remainingDrafts.length === 0
                ? styles.submittedVoucherTableWrapper
                : ""
            }`}
          >
            <table
              className={`${styles.previewTable} ${
                remainingDrafts.length === 0 ? styles.submittedVoucherTable : ""
              }`}
            >
              <thead>
                <tr>
                  {remainingDrafts.length > 0 && <th aria-label="Select" />}

                  <th>PV number</th>
                  <th>Recipient</th>
                  <th>Division</th>
                  <th>Director</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {createdVouchers.map((voucher) => {
                  const isDraft = voucher.status === "DRAFT";

                  const director = directors.find(
                    (account) => account.id === voucher.directorId,
                  );

                  return (
                    <tr key={voucher.id}>
                      {remainingDrafts.length > 0 && (
                        <td>
                          <input
                            aria-label={`Select ${voucher.voucherNumber}`}
                            checked={
                              isDraft && selectedDraftIds.includes(voucher.id)
                            }
                            disabled={!isDraft || isSubmittingDrafts}
                            onChange={() => toggleDraftSelection(voucher.id)}
                            type="checkbox"
                          />
                        </td>
                      )}

                      <td>
                        <strong>{voucher.voucherNumber}</strong>
                      </td>

                      <td>{voucher.recipientName}</td>

                      <td>
                        {voucher.division}
                        <small>
                          Sub-code: {voucher.projectSubCode || "Not provided"}
                        </small>
                      </td>

                      <td>{director?.name ?? "Assigned Director"}</td>

                      <td>{formatCurrency(voucher.amount)}</td>

                      <td>
                        <span
                          className={
                            isDraft ? styles.draftBadge : styles.submittedBadge
                          }
                        >
                          {isDraft ? "Draft" : "Pending Director Approval"}
                        </span>
                      </td>

                      <td>
                        <Link
                          className={styles.tableActionLink}
                          href={`/beta/payment-vouchers/${voucher.id}`}
                        >
                          {isDraft ? "View draft" : "View request"}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {remainingDrafts.length === 0 && (
            <div className={styles.submittedCardActions}>
              <button
                className={styles.secondaryButton}
                onClick={resetBulkFlow}
                type="button"
              >
                Create more vouchers
              </button>
              <button
                className={styles.primaryButton}
                onClick={() => router.push("/beta/payment-vouchers")}
                type="button"
              >
                View in My Requests
              </button>
            </div>
          )}
        </section>

        {submittedVouchers.length > 0 && (
          <section className={styles.submissionWorkflowCard}>
            <header className={styles.submissionWorkflowHeader}>
              <div>
                <h2>What happens next</h2>
                <p>This applies to every submitted voucher in this batch.</p>
              </div>
            </header>

            <ol className={styles.submissionWorkflowList}>
              {workflowStages.map((stage, index) => (
                <li data-state={stage.state} key={stage.title}>
                  <span className={styles.workflowMarker}>{index + 1}</span>
                  <div>
                    <strong>{stage.title}</strong>
                    <p>{stage.copy}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        {remainingDrafts.length > 0 && (
          <footer className={styles.pageActions}>
            <button
              className={styles.secondaryButton}
              onClick={resetBulkFlow}
              type="button"
            >
              Create more vouchers
            </button>

            <div className={styles.pageActionGroup}>
              <button
                className={
                  remainingDrafts.length === 0
                    ? styles.primaryButton
                    : styles.secondaryButton
                }
                onClick={() => router.push("/beta/payment-vouchers")}
                type="button"
              >
                View in My Requests
              </button>

              <button
                className={styles.primaryButton}
                disabled={selectedDraftIds.length === 0 || isSubmittingDrafts}
                onClick={handleSubmitSelectedDrafts}
                type="button"
              >
                {isSubmittingDrafts
                  ? "Submitting…"
                  : remainingDrafts.length === 0
                    ? "All vouchers submitted"
                    : `Submit selected (${selectedDraftIds.length})`}
              </button>
            </div>
          </footer>
        )}
      </div>
    );
  }

  return (
    <div className={`${styles.bulkFlow} ${styles.multiplePvPage}`}>
      <section className={styles.bulkHeader}>
        <div className={styles.multipleHeaderRow}>
          <div>
            <p className={styles.eyebrow}>
              <b>PV</b> Payment Voucher · Multiple
            </p>
            <h1>Create multiple Payment Vouchers</h1>
            <p className={styles.multipleHeaderCopy}>
              Add each voucher below. Review the valid entries together before
              submitting them to their assigned Directors.
            </p>
          </div>
          <div className={styles.multipleHeaderActions}>
            <span className={styles.multipleDraftBadge}>Draft</span>
            {batch && (
              <button className={styles.changeMethodButton} type="button" onClick={() => setCurrentStep("batch")}>
                View last submission
              </button>
            )}
            {onChangeCreationMethod && (
              <button
                className={styles.changeMethodButton}
                type="button"
                onClick={onChangeCreationMethod}
              >
                Change method
              </button>
            )}
          </div>
        </div>
        <div
          aria-label="Bulk entry method"
          className={styles.methodTabs}
          role="tablist"
        >
          <button
            aria-controls="manual-entry-panel"
            aria-selected={entryMode === "manual"}
            className={styles.methodTab}
            data-active={entryMode === "manual"}
            id="manual-entry-tab"
            onClick={() => setEntryMode("manual")}
            role="tab"
            type="button"
          >
            Manual Entry
          </button>

          <button
            aria-controls="spreadsheet-upload-panel"
            aria-selected={entryMode === "spreadsheet"}
            className={styles.methodTab}
            data-active={entryMode === "spreadsheet"}
            id="spreadsheet-upload-tab"
            onClick={() => setEntryMode("spreadsheet")}
            role="tab"
            type="button"
          >
            Google Sheet Link
          </button>
        </div>
      </section>

      <div
        aria-labelledby="manual-entry-tab"
        hidden={entryMode !== "manual"}
        id="manual-entry-panel"
        role="tabpanel"
      >
        <BulkManualEntryPanel
          rows={manualRows}
          onChange={setManualRows}
          onContinue={(rows) => openPreview(rows, "manual")}
        />
      </div>

      <div
        aria-labelledby="spreadsheet-upload-tab"
        hidden={entryMode !== "spreadsheet"}
        id="spreadsheet-upload-panel"
        role="tabpanel"
      >
        <BulkCsvUploadPanel
          initialRows={spreadsheetRows}
          initialSourceUrl={spreadsheetSourceUrl}
          onContinue={(rows, sourceUrl) =>
            openPreview(rows, "spreadsheet", sourceUrl)
          }
        />
      </div>
    </div>
  );
}
