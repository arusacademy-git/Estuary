"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { FinanceBankGroup } from "@/data/dashboard/finance-dashboard-api";
import type { FinancePaymentListItem } from "@/features/payment-request/finance-slack/finance-payment-list";
import styles from "./finance-pending-processing.module.css";

export type FinanceBankReviewItem = FinancePaymentListItem & {
  beneficiaryName?: string;
  bankName?: string;
  bankAccountNumber?: string;
  identificationNumber?: string;
};

// Patch cells in the supplied XLSX ZIP instead of rebuilding it: extended
// validations, hidden reference sheets, styles and drawings stay untouched.
export async function populateMaybankTemplate(
  template: ArrayBuffer,
  items: FinanceBankReviewItem[],
) {
  if (
    !items.length ||
    items.length > 100 ||
    items.some(
      (item) =>
        !Number.isFinite(item.amount) ||
        item.amount < 1 ||
        Math.abs(Math.round(item.amount * 100) - item.amount * 100) > 0.000001,
    ) ||
    items.reduce((sum, item) => sum + Math.round(item.amount * 100), 0) >
      25_000_000
  ) {
    throw new Error(
      "Choose 1–100 payments of at least RM1, with two decimal places and a total up to RM250,000.",
    );
  }
  const bytes = new Uint8Array(template),
    view = new DataView(template);
  let end = bytes.length - 22;
  while (
    end >= Math.max(0, bytes.length - 65557) &&
    view.getUint32(end, true) !== 0x06054b50
  )
    end--;
  if (end < Math.max(0, bytes.length - 65557))
    throw new Error("The Maybank template is not a supported XLSX file.");
  const count = view.getUint16(end + 10, true);
  let cursor = view.getUint32(end + 16, true);
  const entries: {
    name: string;
    central: Uint8Array;
    local: Uint8Array;
    payload: Uint8Array;
    method: number;
  }[] = [];
  const decoder = new TextDecoder(),
    encoder = new TextEncoder();
  for (let i = 0; i < count; i++) {
    if (view.getUint32(cursor, true) !== 0x02014b50)
      throw new Error("Invalid Maybank workbook directory.");
    const nameLength = view.getUint16(cursor + 28, true),
      extraLength = view.getUint16(cursor + 30, true),
      commentLength = view.getUint16(cursor + 32, true);
    const offset = view.getUint32(cursor + 42, true),
      size = view.getUint32(cursor + 20, true);
    const start =
      offset +
      30 +
      view.getUint16(offset + 26, true) +
      view.getUint16(offset + 28, true);
    entries.push({
      name: decoder.decode(bytes.slice(cursor + 46, cursor + 46 + nameLength)),
      central: bytes.slice(
        cursor,
        cursor + 46 + nameLength + extraLength + commentLength,
      ),
      local: bytes.slice(offset, start),
      payload: bytes.slice(start, start + size),
      method: view.getUint16(cursor + 10, true),
    });
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  async function xml(name: string) {
    const entry = entries.find((entry) => entry.name === name);
    if (!entry || ![0, 8].includes(entry.method))
      throw new Error("The Maybank workbook layout is unsupported.");
    return entry.method === 0
      ? decoder.decode(entry.payload)
      : await new Response(
          new Blob([new Uint8Array(entry.payload)])
            .stream()
            .pipeThrough(new DecompressionStream("deflate-raw")),
        ).text();
  }
  const sharedXml = await xml("xl/sharedStrings.xml");
  const shared = Array.from(
    new DOMParser()
      .parseFromString(sharedXml, "application/xml")
      .getElementsByTagName("si"),
    (node) => node.textContent || "",
  );
  const sheet = await xml("xl/worksheets/sheet1.xml");
  const bankSheet = new DOMParser().parseFromString(
    await xml("xl/worksheets/sheet2.xml"),
    "application/xml",
  );
  const banks = Array.from(bankSheet.getElementsByTagName("c"))
    .filter((cell) =>
      /^A(?:[2-9]|[12]\d|3[0-4])$/.test(cell.getAttribute("r") || ""),
    )
    .map((cell) =>
      cell.getAttribute("t") === "s"
        ? shared[Number(cell.getElementsByTagName("v")[0]?.textContent)]
        : cell.textContent || "",
    );
  const normalize = (value: string) =>
    value.trim().replace(/\s+/g, " ").toUpperCase();
  const escape = (value: string) =>
    value.replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&apos;",
        })[char]!,
    );
  // Respect the supplied bank-field limits; leave incompatible values blank,
  // never silently shorten names or guess ID types. Request references
  // are exported verbatim as text, including their original hyphens.
  const text = (value: string | undefined, limit: number, rule: RegExp) =>
    value && value.length <= limit && rule.test(value) ? value : "";
  let populated = sheet;
  for (let index = 0; index < 100; index++) {
    const item = items[index],
      row = index + 9;
    const values: (string | number)[] = item
      ? [
          text(item.beneficiaryName, 40, /^[A-Za-z ]+$/),
          banks.find(
            (bank) => normalize(bank) === normalize(item.bankName || ""),
          ) || "",
          text(
            item.bankAccountNumber,
            20,
            normalize(item.bankName || "") === "MAYBANK" ? /^\d{12}$/ : /^\d+$/,
          ),
          "",
          text(item.identificationNumber, 20, /^[A-Za-z0-9]+$/),
          item.amount,
          item.reference || "",
          text(item.purpose, 40, /^[A-Za-z0-9 ]+$/),
        ]
      : Array(8).fill("");
    for (let col = 0; col < 8; col++) {
      const address = `${String.fromCharCode(65 + col)}${row}`;
      const pattern = new RegExp(
        `<c\\b(?=[^>]*\\br="${address}")[^>]*?(?:\\/>|>[\\s\\S]*?<\\/c>)`,
      );
      const original = populated.match(pattern)?.[0];
      if (!original)
        throw new Error(`The Maybank template is missing cell ${address}.`);
      const style = original.match(/\bs="[^"]*"/)?.[0] || "";
      const value = values[col];
      const cell =
        typeof value === "number"
          ? `<c r="${address}" ${style}><v>${value.toFixed(2)}</v></c>`
          : `<c r="${address}" ${style} t="inlineStr"><is><t xml:space="preserve">${escape(value)}</t></is></c>`;
      populated = populated.replace(pattern, () => cell);
    }
  }
  const target = entries.find(
    (entry) => entry.name === "xl/worksheets/sheet1.xml",
  )!;
  target.payload = encoder.encode(populated);
  let checksum = 0xffffffff;
  for (const byte of target.payload) {
    checksum ^= byte;
    for (let bit = 0; bit < 8; bit++)
      checksum = (checksum >>> 1) ^ (checksum & 1 ? 0xedb88320 : 0);
  }
  checksum = (checksum ^ 0xffffffff) >>> 0;
  const localParts: Uint8Array[] = [],
    centralParts: Uint8Array[] = [];
  let offset = 0;
  for (const entry of entries) {
    const local = new DataView(entry.local.buffer),
      central = new DataView(entry.central.buffer);
    // Central-directory sizes are authoritative; omit optional data descriptors.
    local.setUint16(6, local.getUint16(6, true) & ~8, true);
    central.setUint16(8, central.getUint16(8, true) & ~8, true);
    if (entry === target) {
      local.setUint16(8, 0, true);
      central.setUint16(10, 0, true);
      central.setUint32(16, checksum, true);
      central.setUint32(20, entry.payload.length, true);
      central.setUint32(24, entry.payload.length, true);
    }
    local.setUint32(14, central.getUint32(16, true), true);
    local.setUint32(18, central.getUint32(20, true), true);
    local.setUint32(22, central.getUint32(24, true), true);
    central.setUint32(42, offset, true);
    localParts.push(entry.local, entry.payload);
    centralParts.push(entry.central);
    offset += entry.local.length + entry.payload.length;
  }
  const footer = bytes.slice(end),
    footerView = new DataView(footer.buffer);
  footerView.setUint32(
    12,
    centralParts.reduce((sum, part) => sum + part.length, 0),
    true,
  );
  footerView.setUint32(16, offset, true);
  return new Blob(
    [...localParts, ...centralParts, footer].map(
      (part) => new Uint8Array(part),
    ),
    {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    },
  );
}

export const MAYBANK_BANK_OPTIONS = [
  "MAYBANK",
  "AFFIN",
  "AGRO",
  "ALLIANCE",
  "AMBANK",
  "ALRAJHI",
  "BNP PARIBAS",
  "BANK OF CHINA",
  "BANK OF AMERICA",
  "BSN",
  "MUFG",
  "CIMB",
  "CITIBANK",
  "DEUTSCHE",
  "HSBC",
  "HONG LEONG",
  "ICBC",
  "BANK ISLAM",
  "JP MORGAN",
  "KUWAIT FH",
  "MIZUHO",
  "MUAMALAT",
  "OCBC",
  "PUBLIC BANK",
  "BANK RAKYAT",
  "RHB",
  "STANDARD CHARTERED",
  "SMBC",
  "UOB",
  "CHINA CONST BK (M)",
  "BANGKOK BANK BERHAD",
  "MBSB BANK BERHAD",
  "RYT BANK",
];

const money = (value: number) =>
  new Intl.NumberFormat("en-MY", { style: "currency", currency: "MYR" }).format(
    value,
  );
export function FinanceBankProgress({ step }: { step: number }) {
  return (
    <ol className={styles.bankProgress} aria-label="Bulk payment progress">
      {[
        "Choose payments",
        "Download Maybank file",
        "Confirm with bank",
        "Send to Director",
      ].map((label, index) => (
        <li
          key={label}
          data-complete={index + 1 < step}
          data-active={index + 1 === step}
          aria-current={index + 1 === step ? "step" : undefined}
        >
          <b>{index + 1 < step ? "✓" : index + 1}</b>
          <span>{label}</span>
        </li>
      ))}
    </ol>
  );
}
export function printBankChecklist(
  items: FinanceBankReviewItem[],
  batch?: string,
) {
  const popup = window.open("", "_blank");
  if (!popup) throw new Error("Allow pop-ups to open the checklist.");
  const escape = (value: string) =>
    value.replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c]!,
    );
  popup.document.write(
    `<!doctype html><html><head><title>Payment checklist</title><style>body{font:14px Arial;padding:32px;color:#173354}table{border-collapse:collapse;width:100%}td,th{padding:10px;text-align:left;border-bottom:1px solid #ddd}small{display:block} @media print{button{display:none}}</style></head><body><button onclick="window.print()">Print / Save as PDF</button><h1>Payment checklist</h1><p>${escape(batch || "Selected payments")} · ${items.length} payments · ${escape(money(items.reduce((n, i) => n + i.amount, 0)))}</p><table><thead><tr><th>Reference</th><th>Beneficiary / requester</th><th>Bank / account</th><th>Amount</th></tr></thead><tbody>${items.map((item) => `<tr><td>${escape(item.reference)}</td><td>${escape(item.beneficiaryName || "Finance to complete")}<small>Requester: ${escape(item.requester || "")}</small></td><td>${escape(item.bankName || "Finance to complete")}<small>${escape(item.bankAccountNumber || "")}</small></td><td>${escape(money(item.amount))}</td></tr>`).join("")}</tbody></table><p>Check against Maybank before confirming processing. This checklist does not establish payment or bank approval.</p></body></html>`,
  );
  popup.document.close();
}
function amountInCents(value: string) {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value.trim())) return null;
  return Math.round(Number(value) * 100);
}
type Props = {
  items: FinanceBankReviewItem[];
  onClose: () => void;
  onContinue: (
    method: "individual" | "bulk",
    id: string,
    keys: string[],
    count: number,
    total: number,
    reasons?: Record<string, string>,
  ) => Promise<void>;
  onReserve: (
    method: "individual" | "bulk",
    requestKey: string,
    items?: FinanceBankReviewItem[],
  ) => Promise<{ id: string; status: string }>;
  onCancelGroup: (id: string) => Promise<void>;
  initialGroup?: FinanceBankGroup;
};
export function FinancePaymentMethodDialog({
  items: originalItems,
  onClose,
  onContinue,
  onReserve,
  onCancelGroup,
  initialGroup,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null),
    operation = useRef(crypto.randomUUID());
  const [rows, setRows] = useState(originalItems);
  const [method, setMethod] = useState<"individual" | "bulk">(
    initialGroup?.method || "bulk",
  );
  const [step, setStep] = useState<
    "METHOD" | "CHOOSE" | "FILE" | "CONFIRM" | "INDIVIDUAL"
  >(
    initialGroup
      ? initialGroup.method === "bulk"
        ? "CONFIRM"
        : "INDIVIDUAL"
      : "METHOD",
  );
  const [reservation, setReservation] = useState(initialGroup?.id || "");
  const [reservationStarted, setReservationStarted] = useState(
    Boolean(initialGroup),
  );
  const [included, setIncluded] = useState(originalItems.map((i) => i.key));
  const [acceptedKeys, setAcceptedKeys] = useState(
    originalItems.map((i) => i.key),
  );
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [details, setDetails] = useState(false),
    [filter, setFilter] = useState("ALL");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [bankCount, setBankCount] = useState(""),
    [bankTotal, setBankTotal] = useState(""),
    [confirmed, setConfirmed] = useState(false);
  const [downloaded, setDownloaded] = useState(Boolean(initialGroup));
  const selected = rows.filter((row) => included.includes(row.key));
  const accepted = selected.filter((row) => acceptedKeys.includes(row.key));
  const total = selected.reduce(
    (n, row) => n + Math.round(row.amount * 100),
    0,
  );
  const acceptedTotal = accepted.reduce(
    (n, row) => n + Math.round(row.amount * 100),
    0,
  );
  const matches =
    /^\d+$/.test(bankCount) &&
    Number(bankCount) === accepted.length &&
    accepted.length > 0 &&
    amountInCents(bankTotal) === acceptedTotal;
  const needsBank = (item: FinanceBankReviewItem) =>
    !item.beneficiaryName?.trim() ||
    !MAYBANK_BANK_OPTIONS.includes(
      (item.bankName || "").trim().toUpperCase(),
    ) ||
    !(
      item.bankName?.trim().toUpperCase() === "MAYBANK"
        ? /^\d{12}$/
        : /^\d{1,20}$/
    ).test(item.bankAccountNumber || "");
  const missing = selected.filter(needsBank).length;
  const eligible =
    selected.length > 0 &&
    selected.length <= 100 &&
    total <= 25_000_000 &&
    selected.every((i) => Number.isFinite(i.amount) && i.amount >= 1);
  useEffect(() => {
    const dialog = dialogRef.current,
      previous = document.activeElement as HTMLElement | null,
      overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog?.showModal();
    return () => {
      dialog?.close();
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);
  const edit = (
    key: string,
    field: "beneficiaryName" | "bankName" | "bankAccountNumber",
    value: string,
  ) =>
    setRows((current) =>
      current.map((row) =>
        row.key === key ? { ...row, [field]: value } : row,
      ),
    );
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "The bank action failed.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function reserve() {
    if (reservation) return reservation;
    setReservationStarted(true);
    const group = await onReserve(method, operation.current, selected);
    if (group.status !== "RESERVED")
      throw new Error(
        "This batch has already advanced. Resume it from By batch.",
      );
    setReservation(group.id);
    return group.id;
  }
  async function download() {
    let response = await fetch(
      "/assets/templates/maybank/Payment_Template.xlsx",
      { cache: "no-store" },
    );
    if (response.status === 404)
      response = await fetch("/templates/maybank/Payment_Template.xlsx", {
        cache: "no-store",
      });
    if (!response.ok)
      throw new Error("The Maybank template could not be loaded.");
    const workbook = await populateMaybankTemplate(
      await response.arrayBuffer(),
      selected,
    );
    await reserve();
    const url = URL.createObjectURL(workbook),
      link = document.createElement("a");
    link.href = url;
    link.download = "Maybank-prepared-payments.xlsx";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    setDownloaded(true);
  }
  async function cancelBatch() {
    if (!reservation) return onClose();
    if (
      !window.confirm(
        "Cancel only if Maybank accepted no payments. Cancel this unpaid batch?",
      )
    )
      return;
    await onCancelGroup(reservation);
    onClose();
  }
  const title =
    step === "METHOD"
      ? "How do you want to pay?"
      : step === "CHOOSE"
        ? "Choose payments to pay together"
        : step === "FILE"
          ? "Download the Maybank file"
          : step === "CONFIRM"
            ? "Confirm what Maybank accepted"
            : "Pay each request in Maybank2u Biz";
  function paymentTable() {
    return (
      <div className={styles.bankTable}>
        <table>
          <thead>
            <tr>
              <th>Reference</th>
              <th>Beneficiary</th>
              <th>Bank account</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            {selected.map((row) => (
              <tr key={row.key}>
                <td>
                  <strong>{row.reference}</strong>
                </td>
                <td>
                  {row.beneficiaryName || "Finance to complete"}
                  <small>Requester: {row.requester}</small>
                </td>
                <td>
                  {row.bankName || "Not recorded"}
                  <small>
                    {row.bankAccountNumber || "Account not recorded"}
                  </small>
                </td>
                <td>{money(row.amount)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan={3}>Total</th>
              <th>{money(total / 100)}</th>
            </tr>
          </tfoot>
        </table>
      </div>
    );
  }
  if (typeof document === "undefined") return null;
  return createPortal(
    <dialog
      ref={dialogRef}
      className={`${styles.slackModal} ${styles.bankWizard}`}
      aria-labelledby="finance-method-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <header>
        <div>
          <span>
            {step === "METHOD"
              ? "Process payments"
              : method === "bulk"
                ? `Bulk payment${reservation ? ` · Batch ${reservation}` : ""}`
                : "One-by-one payment"}
          </span>
          <h2 id="finance-method-title">{title}</h2>
          <p>
            {step === "METHOD"
              ? "Pick one way to pay the payments you selected."
              : `${selected.length} payments · ${money(total / 100)}`}
          </p>
        </div>
        <button
          type="button"
          aria-label="Close bank payment steps"
          disabled={busy}
          onClick={onClose}
        >
          ×
        </button>
      </header>
      {method === "bulk" && step !== "METHOD" && (
        <FinanceBankProgress
          step={step === "CHOOSE" ? 1 : step === "FILE" ? 2 : 3}
        />
      )}
      {step === "METHOD" && (
        <>
          <div className={styles.bankSummary}>
            {selected.length} payments selected · {money(total / 100)}{" "}
            <button
              type="button"
              aria-expanded={details}
              onClick={() => setDetails(!details)}
            >
              {details ? "Hide details ⌃" : "View details ⌄"}
            </button>
          </div>
          {details && paymentTable()}
          <fieldset
            className={styles.bankMethodCards}
            disabled={busy || reservationStarted}
          >
            <legend className={styles.srOnly}>Payment method</legend>
            {(["individual", "bulk"] as const).map((value) => (
              <label key={value} data-selected={method === value}>
                <input
                  type="radio"
                  name="bank-method"
                  checked={method === value}
                  onChange={() => setMethod(value)}
                />
                <span>
                  <strong>
                    {value === "bulk" ? "Bulk with Maybank file" : "One by one"}
                  </strong>
                  <small>
                    {value === "bulk"
                      ? "Estuary makes one Maybank file for many payments. You upload it once."
                      : "Pay each payment yourself in Maybank2u Biz, then mark it as paid here."}
                  </small>
                  <em>
                    {value === "bulk"
                      ? "Best for 4 or more"
                      : "Best for 1–3 payments"}
                  </em>
                </span>
              </label>
            ))}
          </fieldset>
          <section className={styles.bankHint}>
            <strong>
              {method === "bulk" ? "How bulk works" : "How one by one works"}
            </strong>
            <div className={styles.bankHow}>
              {(method === "bulk"
                ? [
                    "Choose payments",
                    "Download the Maybank file",
                    "Upload in Maybank2u Biz, confirm here",
                    "Send to Director on Slack",
                  ]
                : [
                    "Check selected payments",
                    "Pay in Maybank2u Biz",
                    "Confirm processing here",
                    "Send to Director on Slack",
                  ]
              ).map((text, index) => (
                <span key={text}>
                  <b>{index + 1}</b>
                  {text}
                </span>
              ))}
            </div>
          </section>
        </>
      )}
      {step === "CHOOSE" && (
        <>
          <div className={styles.bankToolbar}>
            <div className={styles.flowTypeTabs}>
              {["ALL", ...new Set(rows.map((i) => i.type))].map((type) => (
                <button
                  key={type}
                  type="button"
                  aria-pressed={filter === type}
                  onClick={() => setFilter(type)}
                >
                  {type === "ALL" ? "All" : type}{" "}
                  <small>
                    {
                      rows.filter((i) => type === "ALL" || i.type === type)
                        .length
                    }
                  </small>
                </button>
              ))}
            </div>
            <small>No bank details? Add them in the next step.</small>
          </div>
          <div className={styles.bankTable}>
            <table>
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      aria-label="Choose all visible payments"
                      checked={rows
                        .filter((i) => filter === "ALL" || i.type === filter)
                        .every((i) => included.includes(i.key))}
                      onChange={(event) => {
                        const keys = rows
                          .filter((i) => filter === "ALL" || i.type === filter)
                          .map((i) => i.key);
                        setIncluded((current) =>
                          event.target.checked
                            ? [...new Set([...current, ...keys])]
                            : current.filter((key) => !keys.includes(key)),
                        );
                      }}
                    />
                  </th>
                  <th>Reference</th>
                  <th>Pay to</th>
                  <th>Bank</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {rows
                  .filter((i) => filter === "ALL" || i.type === filter)
                  .map((row) => (
                    <tr key={row.key}>
                      <td>
                        <input
                          aria-label={`Choose ${row.reference}`}
                          type="checkbox"
                          checked={included.includes(row.key)}
                          onChange={() =>
                            setIncluded((current) =>
                              current.includes(row.key)
                                ? current.filter((key) => key !== row.key)
                                : [...current, row.key],
                            )
                          }
                        />
                      </td>
                      <td>{row.reference}</td>
                      <td>{row.beneficiaryName || "Finance to complete"}</td>
                      <td>
                        {row.bankName || (
                          <span className={styles.bankWarning}>
                            No bank details
                          </span>
                        )}
                      </td>
                      <td>{money(row.amount)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {!eligible && (
            <p className={styles.bankWarning}>
              Choose 1–100 payments of at least RM1 each, up to RM250,000 total.
            </p>
          )}
        </>
      )}
      {step === "FILE" && (
        <>
          <p className={styles.bankMuted}>
            Estuary fills the Maybank template with your {selected.length}{" "}
            payments. Complete batch header and ID Type in Excel; other
            unavailable or template-incompatible details remain blank.
          </p>
          <div className={styles.bankTable}>
            <table>
              <thead>
                <tr>
                  <th>Beneficiary name</th>
                  <th>Bank</th>
                  <th>Account no.</th>
                  <th>Amount</th>
                  <th>Payment ref</th>
                </tr>
              </thead>
              <tbody>
                {selected.map((row) => (
                  <tr key={row.key} data-missing={needsBank(row)}>
                    <td>
                      <input
                        aria-label={`Beneficiary for ${row.reference}`}
                        disabled={reservationStarted}
                        value={row.beneficiaryName || ""}
                        onChange={(e) =>
                          edit(row.key, "beneficiaryName", e.target.value)
                        }
                        placeholder="Beneficiary name"
                      />
                    </td>
                    <td>
                      <select
                        aria-label={`Bank for ${row.reference}`}
                        disabled={reservationStarted}
                        value={(row.bankName || "").trim().toUpperCase()}
                        onChange={(e) =>
                          edit(row.key, "bankName", e.target.value)
                        }
                      >
                        <option value="">Choose bank</option>
                        {MAYBANK_BANK_OPTIONS.map((bank) => (
                          <option key={bank}>{bank}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        aria-label={`Account for ${row.reference}`}
                        disabled={reservationStarted}
                        value={row.bankAccountNumber || ""}
                        onChange={(e) =>
                          edit(row.key, "bankAccountNumber", e.target.value)
                        }
                        placeholder="Account number"
                      />
                    </td>
                    <td>{money(row.amount)}</td>
                    <td>
                      {row.reference}
                      {!reservationStarted && (
                        <button
                          className={styles.bankTextButton}
                          type="button"
                          onClick={() =>
                            setIncluded((current) =>
                              current.filter((key) => key !== row.key),
                            )
                          }
                        >
                          Remove from batch
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={styles.bankMuted}>
            Bank details entered here are saved with this batch, not to a
            recipient profile. After download the membership and details are
            fixed. Cancel an unpaid batch to make changes.
          </p>
          <div className={styles.bankDownloads}>
            <button
              type="button"
              className={styles.bankPrimary}
              disabled={busy || missing > 0 || !eligible}
              onClick={() => void run(download)}
            >
              {busy ? "Preparing…" : "↓ Download Maybank file (.xlsx)"}
            </button>
            <button
              type="button"
              onClick={() => {
                try {
                  printBankChecklist(selected, reservation);
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            >
              ↓ Checklist / Print PDF
            </button>
            {missing > 0 && (
              <small className={styles.bankWarning}>
                Add valid bank details for {missing} payment
                {missing === 1 ? "" : "s"} to download.
              </small>
            )}
          </div>
          <p className={styles.bankMuted}>
            Open the file in Excel, then File → Save As → CSV before uploading
            to Maybank2u Biz. Payment references keep the original request
            numbers.
          </p>
          <div className={styles.bankNotice}>
            Downloading doesn’t pay anything.{" "}
            {reservation
              ? `This batch is saved as ${reservation}; its payments are reserved until you confirm with the bank.`
              : "Payments are reserved when you download, so they cannot be prepared twice."}
          </div>
        </>
      )}
      {step === "CONFIRM" && (
        <>
          <div className={styles.bankHint}>
            <strong>
              Save the file as .csv, upload it in Maybank2u Biz, then tell us
              what the bank accepted.
            </strong>
            <small>
              You can close this window. The batch is saved in Sent to Director
              → By batch.
            </small>
            <button
              type="button"
              disabled={busy}
              onClick={() => void run(download)}
            >
              ↓ Maybank file
            </button>
          </div>
          <h3 className={styles.bankSectionTitle}>
            1. Did the bank accept each payment?
          </h3>
          <p className={styles.bankMuted}>
            Untick payments Maybank rejected. Only those go back to Pending; the
            others carry on.
          </p>
          <div className={styles.bankTable}>
            <table>
              <thead>
                <tr>
                  <th>Bank accepted?</th>
                  <th>Reference</th>
                  <th>Pay to</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {selected.map((row) => {
                  const accepted = acceptedKeys.includes(row.key);
                  return (
                    <tr key={row.key} data-rejected={!accepted}>
                      <td>
                        <label>
                          <input
                            type="checkbox"
                            aria-label={`Bank accepted ${row.reference}`}
                            checked={accepted}
                            onChange={(e) => {
                              setAcceptedKeys((current) =>
                                e.target.checked
                                  ? [...current, row.key]
                                  : current.filter((key) => key !== row.key),
                              );
                              setConfirmed(false);
                            }}
                          />
                          {accepted ? "Accepted" : "Rejected"}
                        </label>
                        {!accepted && (
                          <small>
                            Returns to Pending with its request details kept.
                          </small>
                        )}
                      </td>
                      <td>
                        {row.reference}
                        {!accepted && (
                          <select
                            aria-label={`Rejection reason for ${row.reference}`}
                            value={reasons[row.key] || ""}
                            onChange={(e) =>
                              setReasons((current) => ({
                                ...current,
                                [row.key]: e.target.value,
                              }))
                            }
                          >
                            <option value="">Reason (optional)</option>
                            <option>Wrong account number</option>
                            <option>Bank rejected</option>
                            <option>Not uploaded</option>
                            <option>Other</option>
                          </select>
                        )}
                      </td>
                      <td>{row.beneficiaryName || "Finance to complete"}</td>
                      <td>{money(row.amount)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <h3 className={styles.bankSectionTitle}>
            2. Check the totals match Maybank
          </h3>
          <div className={styles.bankMatchGrid}>
            <label>
              Estuary (accepted)
              <output>
                {accepted.length} · {money(acceptedTotal / 100)}
              </output>
            </label>
            <label>
              Maybank records
              <input
                aria-label="Maybank accepted records"
                inputMode="numeric"
                value={bankCount}
                onChange={(e) => {
                  setBankCount(e.target.value);
                  setConfirmed(false);
                }}
              />
            </label>
            <label>
              Maybank total (RM)
              <input
                aria-label="Maybank accepted total"
                inputMode="decimal"
                value={bankTotal}
                onChange={(e) => {
                  setBankTotal(e.target.value);
                  setConfirmed(false);
                }}
              />
            </label>
            <span data-match={matches}>
              {matches ? "✓ Matches" : "Check totals"}
            </span>
          </div>
          <label className={styles.bankConfirmCheck}>
            <input
              type="checkbox"
              disabled={!matches || busy}
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            I checked the beneficiaries, accounts, amounts and references in
            Maybank.
          </label>
        </>
      )}
      {step === "INDIVIDUAL" && (
        <>
          {paymentTable()}
          <div className={styles.bankHint}>
            Pay each selected request in Maybank2u Biz as Maker. Keep its
            original reference with the payment. Preparation does not mark it
            paid.
          </div>
          <label className={styles.bankConfirmCheck}>
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            I checked every request and completed each payment in Maybank2u Biz.
          </label>
        </>
      )}
      {error && (
        <p role="alert" className={styles.slackSendError}>
          {error}
          {reservationStarted &&
            !reservation &&
            " Retry with this unchanged selection, or close and check By batch before preparing another group."}
        </p>
      )}
      <footer className={styles.bankFooter}>
        {step === "METHOD" ? (
          <button type="button" disabled={busy} onClick={onClose}>
            Cancel
          </button>
        ) : (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setError("");
                if (step === "CHOOSE") setStep("METHOD");
                else if (step === "FILE") {
                  if (reservationStarted && !reservation) onClose();
                  else setStep(reservation ? "CONFIRM" : "CHOOSE");
                } else if (step === "CONFIRM") setStep("FILE");
                else if (!reservation) setStep("METHOD");
                else onClose();
              }}
            >
              ← Back
            </button>
            <button
              type="button"
              className={styles.bankCancel}
              disabled={busy}
              onClick={() => void run(cancelBatch)}
            >
              {reservation ? "Cancel batch" : "Cancel"}
            </button>
          </>
        )}
        <span>
          {step === "CHOOSE"
            ? `${selected.length} selected · ${money(total / 100)}`
            : step === "CONFIRM"
              ? `${selected.length - accepted.length} rejected goes back to Pending`
              : ""}
        </span>
        <button
          type="button"
          className={styles.bankPrimary}
          disabled={
            busy ||
            (step === "CHOOSE" && !eligible) ||
            (step === "FILE" &&
              (!downloaded || missing > 0 || !selected.length)) ||
            (step === "CONFIRM" && (!confirmed || !matches)) ||
            (step === "INDIVIDUAL" && !confirmed)
          }
          onClick={() =>
            void run(async () => {
              if (step === "METHOD") {
                if (method === "bulk") setStep("CHOOSE");
                else {
                  await reserve();
                  setStep("INDIVIDUAL");
                }
              } else if (step === "CHOOSE") setStep("FILE");
              else if (step === "FILE") setStep("CONFIRM");
              else {
                const id = await reserve();
                await onContinue(
                  method,
                  id,
                  method === "bulk"
                    ? accepted.map((i) => i.key)
                    : selected.map((i) => i.key),
                  method === "bulk" ? accepted.length : selected.length,
                  method === "bulk" ? acceptedTotal : total,
                  reasons,
                );
              }
            })
          }
        >
          {busy
            ? "Saving…"
            : step === "METHOD"
              ? "Continue →"
              : step === "CHOOSE"
                ? "Next: Maybank file →"
                : step === "FILE"
                  ? "Next: Confirm with bank →"
                  : `Mark ${method === "bulk" ? accepted.length : selected.length} as processed →`}
        </button>
      </footer>
    </dialog>,
    document.body,
  );
}
