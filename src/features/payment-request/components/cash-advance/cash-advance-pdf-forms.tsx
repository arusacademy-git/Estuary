"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { CashAdvanceRecord } from "@/domain/payment-requests/cash-advance/types";
import recordStyles from "@/features/payment-records/components/cash-advance/cash-advance-records.module.css";
import styles from "./cash-advance.module.css";
import downloadStyles from "@/features/payment-records/components/shared/payment-record-download-panel.module.css";

type FormRow = {
  key: "request" | "summary" | "participant";
  title: string;
  note: string;
};

function formHref(
  requestNumber: string,
  form: FormRow["key"],
  download = false,
) {
  return `/api/v1/payment-requests/cash-advance/${encodeURIComponent(requestNumber)}/forms?form=${form}${download ? "&download=1" : ""}`;
}

export function availableCashAdvanceForms(record: CashAdvanceRecord) {
  const rows: FormRow[] = [
    {
      key: "request",
      title: "Cash Advance Request Form",
      note: "Signed by Staff and Director; Manager acknowledgement optional",
    },
  ];
  if (record.reconciliation && !record.reconciliation.isDraft)
    rows.push({
      key: "summary",
      title: "Summary of Cash Advance Spent",
      note: "Generated from the submitted reconciliation",
    });
  if (
    record.reconciliation?.includesParticipantAllowance &&
    !record.reconciliation.isDraft &&
    record.reconciliation.participantProof
  )
    rows.push({
      key: "participant",
      title: "Participant Allowance",
      note: "Completed participant-signed form uploaded by Staff",
    });
  return rows;
}

export function CashAdvancePdfForms({
  record,
  selector = false,
}: {
  record: CashAdvanceRecord;
  selector?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<FormRow["key"][]>(() =>
    availableCashAdvanceForms(record).map((row) => row.key),
  );
  const rows = availableCashAdvanceForms(record);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: Event) => {
      if (event.target instanceof Node && !root.current?.contains(event.target))
        setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [open]);
  if (selector)
    return (
      <div ref={root} className={recordStyles.formDownloadRoot}>
        <button
          className={recordStyles.formDownloadTrigger}
          type="button"
          aria-controls={`cash-advance-forms-${record.id}`}
          aria-expanded={open}
          onClick={() => {
            if (open) {
              setOpen(false);
              return;
            }
            setSelected(rows.map((row) => row.key));
            setOpen(true);
          }}
        >
          Download forms
        </button>
        {open && (
          <CashAdvanceFormSelector
            record={record}
            selected={selected}
            onSelect={setSelected}
            onClose={() => setOpen(false)}
          />
        )}
      </div>
    );
  const packHref = `/api/v1/payment-requests/cash-advance/${encodeURIComponent(record.requestNumber)}/forms?form=pack`;

  return (
    <section className={styles.receiptSection}>
      <div className={styles.pdfSectionHeading}>
        <div>
          <h2>Cash Advance forms</h2>
          <p>
            {rows.length} {rows.length === 1 ? "form" : "forms"} available for
            this record
          </p>
        </div>
        <div className={styles.pdfPackActions}>
          <a href={packHref} rel="noreferrer" target="_blank">
            Preview form pack
          </a>
          <a href={`${packHref}&download=1`}>Download form pack</a>
        </div>
      </div>
      <div className={styles.pdfFormList}>
        {rows.map((row) => (
          <div className={styles.pdfFormRow} key={row.key}>
            <span aria-hidden="true" className={styles.documentIcon}>
              <svg
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                viewBox="0 0 24 24"
              >
                <path d="M14 2.75H6.75A1.75 1.75 0 0 0 5 4.5v15A1.75 1.75 0 0 0 6.75 21h10.5A1.75 1.75 0 0 0 19 19.5V7.75L14 2.75Z" />
                <path d="M14 2.75v5h5M8.5 13h7M8.5 16.5h7" />
              </svg>
            </span>
            <div className={styles.documentCopy}>
              <strong>{row.title} (PDF)</strong>
              <small>{row.note}</small>
            </div>
            <div className={styles.documentActions}>
              <a
                href={formHref(record.requestNumber, row.key)}
                rel="noreferrer"
                target="_blank"
              >
                Preview
              </a>
              <a href={formHref(record.requestNumber, row.key, true)}>
                Download
              </a>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function CashAdvanceFormSelector({
  record,
  selected,
  onSelect,
  onClose,
}: {
  record: CashAdvanceRecord;
  selected: FormRow["key"][];
  onSelect: (value: FormRow["key"][]) => void;
  onClose: () => void;
}) {
  const panel = useRef<HTMLElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const rows = availableCashAdvanceForms(record);
  const all = rows.every((row) => selected.includes(row.key));
  useEffect(() => {
    const previous = document.activeElement;
    const element = panel.current;
    panel.current?.querySelector<HTMLButtonElement>("button")?.focus();
    return () => {
      if (
        previous instanceof HTMLElement &&
        (element?.contains(document.activeElement) ||
          document.activeElement === document.body)
      )
        previous.focus();
    };
  }, []);
  async function downloadSelected() {
    if (!selected.length) return;
    setBusy(true);
    setError("");
    try {
      const choice = selected.length === 1 ? selected[0] : "pack";
      const response = await fetch(
        `/api/v1/payment-requests/cash-advance/${encodeURIComponent(record.requestNumber)}/forms?form=${choice}&forms=${selected.join(",")}&download=1`,
        { cache: "no-store" },
      );
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.message ?? "Forms could not be downloaded.");
      }
      const blob = await response.blob(),
        url = URL.createObjectURL(blob),
        link = document.createElement("a");
      link.href = url;
      link.download = `${record.requestNumber}-${choice === "pack" ? "form-pack" : choice}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      onClose();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Forms could not be downloaded.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      ref={panel}
      className={`${downloadStyles.panel} ${recordStyles.formSelector}`}
      id={`cash-advance-forms-${record.id}`}
      role="group"
      aria-labelledby="cash-advance-form-title"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          if (!busy) onClose();
        }
      }}
    >
      <header>
        <h2 id="cash-advance-form-title">Download forms</h2>
        <button
          type="button"
          disabled={busy}
          aria-label="Close form selection"
          onClick={onClose}
        >
          ×
        </button>
      </header>
      <p>Choose one or more. Several forms download as one PDF pack.</p>
      <label className={recordStyles.selectAllForms}>
        <input
          type="checkbox"
          checked={all}
          disabled={busy}
          onChange={() => onSelect(all ? [] : rows.map((row) => row.key))}
        />
        Select all (form pack)
      </label>
      <div className={recordStyles.formChoices}>
        {rows.map((row) => (
          <label key={row.key}>
            <input
              type="checkbox"
              checked={selected.includes(row.key)}
              disabled={busy}
              onChange={() =>
                onSelect(
                  selected.includes(row.key)
                    ? selected.filter((key) => key !== row.key)
                    : [...selected, row.key],
                )
              }
            />
            <Image
              src="/assets/icons/document-tile.png"
              width={28}
              height={28}
              alt=""
            />
            <span>
              <strong>{row.title}.pdf</strong>
              <small>{row.note}</small>
            </span>
          </label>
        ))}
      </div>
      {record.reconciliation?.includesParticipantAllowance &&
        !record.reconciliation.participantProof && (
          <p>No participant-signed form is available for this record.</p>
        )}
      {error && <p role="alert">{error}</p>}
      <div className={recordStyles.formSelectionSummary}>
        {selected.length} {selected.length === 1 ? "form" : "forms"} selected ·{" "}
        {selected.length ? "1 PDF download" : "choose a form"}
      </div>
      <footer>
        <button
          type="button"
          disabled={busy || !selected.length}
          onClick={() => void downloadSelected()}
        >
          {busy
            ? "Preparing…"
            : selected.length > 1
              ? `Download form pack (${selected.length})`
              : "Download selected form"}
        </button>
        <button type="button" disabled={busy} onClick={onClose}>
          Cancel
        </button>
      </footer>
    </section>
  );
}
