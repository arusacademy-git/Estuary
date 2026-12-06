"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  addPettyCashTopup,
  fetchPettyCashLedger,
} from "@/data/payment-requests/petty-cash/api";
import type {
  PettyCashLedgerTransaction,
  PettyCashLedgerSummary,
  PettyCashLocation,
  PettyCashRole,
  PettyCashTopupInput,
} from "@/domain/payment-requests/petty-cash/types";
import { readBetaSession } from "@/lib/auth/beta-accounts";
import { DIVISION_SELECT_OPTIONS } from "@/shared/constants/payment-options";
import styles from "../petty-cash.module.css";

const PAGE_SIZE = 10;
const today = () =>
  new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
const money = (amount: number) =>
  new Intl.NumberFormat("en-MY", { style: "currency", currency: "MYR" }).format(
    amount,
  );
const officeName = (location: PettyCashLocation) =>
  location === "PENANG" ? "Penang Office" : "KL Office";
function date(value: string, full = false) {
  const parsed = new Date(
    value.length === 10 ? `${value}T12:00:00+08:00` : value,
  );
  return Number.isNaN(parsed.getTime())
    ? "—"
    : parsed.toLocaleDateString("en-MY", {
        timeZone: "Asia/Kuala_Lumpur",
        day: "numeric",
        month: "short",
        ...(full ? { year: "numeric" } : {}),
      });
}
function monthName(value: string) {
  if (value === "ALL") return "All months";
  return new Date(`${value}-01T12:00:00+08:00`).toLocaleDateString("en-MY", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kuala_Lumpur",
  });
}
function shortDate(value: string) {
  return new Date(
    value.length === 10 ? `${value}T12:00:00+08:00` : value,
  ).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    timeZone: "Asia/Kuala_Lumpur",
  });
}
const status = (item: PettyCashLedgerTransaction) =>
  item.status ?? (item.moneyIn ? "Completed" : "Recorded");
const description = (item: PettyCashLedgerTransaction) =>
  item.notes && item.notes !== `${item.requestNumber} · ${item.name}`
    ? item.notes
    : item.name;
type SortKey =
  | "date"
  | "location"
  | "description"
  | "status"
  | "moneyIn"
  | "moneyOut"
  | "balance";
const columns: Array<{ key: SortKey; label: string }> = [
  { key: "date", label: "Date" },
  { key: "location", label: "Office" },
  { key: "description", label: "Description" },
  { key: "status", label: "Status" },
  { key: "moneyIn", label: "Money in" },
  { key: "moneyOut", label: "Money out" },
  { key: "balance", label: "Balance" },
];

export function PettyCashOverview({ role }: { role: PettyCashRole }) {
  const [month, setMonth] = useState("ALL");
  const [location, setLocation] = useState<PettyCashLocation | "ALL">("ALL");
  const [project, setProject] = useState("ALL");
  const [sort, setSort] = useState<{ key: SortKey; direction: "asc" | "desc" }>(
    { key: "date", direction: "desc" },
  );
  const [page, setPage] = useState(1);
  const [summaries, setSummaries] = useState<PettyCashLedgerSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [revision, setRevision] = useState(0);
  const [topup, setTopup] = useState<{
    location: PettyCashLocation;
    amount: string;
    date: string;
    key: string;
  } | null>(null);
  const [attachment, setAttachment] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState("");
  const [receipt, setReceipt] = useState<string | null>(null);
  const busy = useRef(false);
  const opener = useRef<HTMLButtonElement | null>(null);
  const modal = useRef<HTMLElement>(null);
  const amountInput = useRef<HTMLInputElement>(null);
  const receiptModal = useRef<HTMLElement>(null);
  const receiptOpener = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchPettyCashLedger({ organizationId: "beta-arus-org", month: "ALL" })
      .then((values) => {
        if (!cancelled) {
          setSummaries(values);
          setError("");
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled)
          setError(
            caught instanceof Error
              ? caught.message
              : "Ledger could not be loaded.",
          );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [revision]);

  const modalKind = topup ? "topup" : receipt ? "receipt" : "";
  useEffect(() => {
    if (!modalKind) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const container =
      modalKind === "topup" ? modal.current : receiptModal.current;
    const trigger =
      modalKind === "topup" ? opener.current : receiptOpener.current;
    (modalKind === "topup"
      ? amountInput.current
      : container?.querySelector<HTMLButtonElement>("button")
    )?.focus();
    function keyboard(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy.current) {
        setTopup(null);
        setReceipt(null);
      }
      if (event.key !== "Tab" || !container) return;
      const nodes = Array.from(
        container.querySelectorAll<HTMLElement>(
          'button:not(:disabled),input:not(:disabled),a[href],iframe,[tabindex="0"]',
        ),
      );
      const first = nodes[0],
        last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
    document.addEventListener("keydown", keyboard);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", keyboard);
      trigger?.focus();
    };
  }, [modalKind]);

  const all = summaries.flatMap((summary) => summary.transactions);
  const projectOptions = [
    ...new Set(
      [
        ...DIVISION_SELECT_OPTIONS.map((option) => option.value),
        ...all.flatMap((item) => item.projectNames ?? []),
        ...(project === "ALL" ? [] : [project]),
      ].filter(Boolean),
    ),
  ].sort((left, right) => left.localeCompare(right));
  const transactions = all
    .filter(
      (item) =>
        (location === "ALL" || item.location === location) &&
        (month === "ALL" || item.date.slice(0, 7) === month) &&
        (project === "ALL" || item.projectNames?.includes(project)),
    )
    .sort((a, b) => {
      const left =
        sort.key === "description"
          ? description(a)
          : sort.key === "status"
            ? status(a)
            : sort.key === "location"
              ? officeName(a.location)
              : sort.key === "date"
                ? (a.occurredAt ?? a.date)
                : a[sort.key];
      const right =
        sort.key === "description"
          ? description(b)
          : sort.key === "status"
            ? status(b)
            : sort.key === "location"
              ? officeName(b.location)
              : sort.key === "date"
                ? (b.occurredAt ?? b.date)
                : b[sort.key];
      const result =
        typeof left === "number" && typeof right === "number"
          ? left - right
          : String(left).localeCompare(String(right), undefined, {
              numeric: true,
              sensitivity: "base",
            });
      return (
        (sort.direction === "asc" ? result : -result) ||
        b.date.localeCompare(a.date) ||
        b.id.localeCompare(a.id)
      );
    });
  const pages = Math.max(1, Math.ceil(transactions.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const visible = transactions.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  const monthOptions = [
    ...new Set(all.map((item) => item.date.slice(0, 7))),
  ].sort((a, b) => b.localeCompare(a));

  function switchOffice(value: PettyCashLocation | "ALL") {
    setLocation(value);
    setPage(1);
    setSuccess("");
  }
  function changeMonth(value: string) {
    setMonth(value);
    setPage(1);
    setSuccess("");
  }
  function closeTopup() {
    if (!busy.current) {
      setTopup(null);
      setAttachment(null);
    }
  }
  async function submitTopup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!topup || role !== "finance" || busy.current) return;
    const account = readBetaSession();
    if (!account || account.role !== "finance")
      return setModalError("Sign in to the Finance workspace to add a top-up.");
    const amount = Number(topup.amount);
    if (
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !/^\d+(\.\d{1,2})?$/.test(topup.amount)
    )
      return setModalError(
        "Enter a positive amount with up to two decimal places.",
      );
    busy.current = true;
    setSaving(true);
    setModalError("");
    try {
      let document: PettyCashTopupInput["attachment"];
      if (attachment) {
        if (
          !["application/pdf", "image/png", "image/jpeg"].includes(
            attachment.type,
          ) ||
          attachment.size > 3 * 1024 * 1024
        )
          throw new Error("Choose a PDF, PNG or JPG up to 3 MB.");
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () =>
            reject(new Error("Attachment could not be read."));
          reader.readAsDataURL(attachment);
        });
        document = { name: attachment.name, dataUrl };
      }
      await addPettyCashTopup({
        organizationId: "beta-arus-org",
        financeId: account.id,
        location: topup.location,
        amount,
        date: topup.date,
        idempotencyKey: topup.key,
        attachment: document,
      });
      setMonth("ALL");
      setLocation(location === "ALL" ? "ALL" : topup.location);
      setProject("ALL");
      setPage(1);
      setLoading(true);
      setRevision((value) => value + 1);
      setSuccess(`${money(amount)} added to ${officeName(topup.location)}.`);
      setTopup(null);
      setAttachment(null);
      window.dispatchEvent(new Event("estuary:finance-queue-changed"));
    } catch (caught) {
      setModalError(
        caught instanceof Error ? caught.message : "Top-up could not be saved.",
      );
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <main className={styles.pettyOverviewPage}>
      <header className={styles.pettyOverviewHero}>
        <div>
          <p>Petty cash · Overview</p>
          <h1>Petty cash</h1>
          <span>
            Each office has its own cash, so Penang and KL are tracked
            separately and never added together.
          </span>
        </div>
        {role !== "finance" && (
          <span className={styles.pettyViewBadge}>View only</span>
        )}
      </header>
      {success && (
        <div className={styles.pettySuccess} role="status">
          {success}
        </div>
      )}
      {error && (
        <div className={styles.error} role="alert">
          {error}{" "}
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setRevision((value) => value + 1);
            }}
          >
            Retry
          </button>
        </div>
      )}
      <section
        className={styles.pettyOfficeGrid}
        aria-label="Separate office balances"
        aria-busy={loading}
      >
        {(["PENANG", "KUALA_LUMPUR"] as const).map((office) => (
          <OfficeCashCard
            key={office}
            location={office}
            summary={summaries.find((item) => item.location === office)}
            loading={loading}
            failed={Boolean(error)}
            canTopup={role === "finance"}
            onTopup={(button) => {
              opener.current = button;
              setModalError("");
              setAttachment(null);
              setTopup({
                location: office,
                amount: "",
                date: today(),
                key: crypto.randomUUID(),
              });
            }}
          />
        ))}
      </section>
      <section className={styles.pettyLedgerPanel}>
        <header>
          <div>
            <p>Recent transactions</p>
            <h2>Petty cash ledger</h2>
            <span>
              Every top-up and payment across offices, newest first. Filter by
              office, project or month.
            </span>
          </div>
          <b>
            {location === "ALL" ? "All offices" : officeName(location)} ·{" "}
            {monthName(month)} · {loading || error ? "—" : transactions.length}{" "}
            transactions
          </b>
        </header>
        <div className={styles.pettyLedgerFilters}>
          <label>
            <span className={styles.pettySrOnly}>Office</span>
            <select
              aria-label="Office"
              value={location}
              onChange={(event) =>
                switchOffice(event.target.value as PettyCashLocation | "ALL")
              }
            >
              <option value="ALL">All offices</option>
              <option value="PENANG">Penang</option>
              <option value="KUALA_LUMPUR">KL</option>
            </select>
          </label>
          <label>
            <span className={styles.pettySrOnly}>Project Name</span>
            <select
              aria-label="Project Name"
              value={project}
              onChange={(event) => {
                setProject(event.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">All projects</option>
              {projectOptions.map((value) => (
                <option value={value} key={value}>
                  {DIVISION_SELECT_OPTIONS.find(
                    (option) => option.value === value,
                  )?.label ?? value}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className={styles.pettySrOnly}>Month</span>
            <select
              value={month}
              onChange={(event) => changeMonth(event.target.value)}
            >
              <option value="ALL">All months</option>
              {monthOptions.map((value) => (
                <option value={value} key={value}>
                  {monthName(value)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className={styles.pettyLedgerTableWrap}>
          <table>
            <thead>
              <tr>
                {columns.map((column) => (
                  <th
                    key={column.key}
                    aria-sort={
                      sort.key === column.key
                        ? sort.direction === "asc"
                          ? "ascending"
                          : "descending"
                        : "none"
                    }
                  >
                    <button
                      type="button"
                      className={styles.pettySortButton}
                      onClick={() => {
                        setSort({
                          key: column.key,
                          direction:
                            sort.key === column.key && sort.direction === "asc"
                              ? "desc"
                              : "asc",
                        });
                        setPage(1);
                      }}
                    >
                      {column.label}
                      <span aria-hidden="true">
                        {sort.key === column.key
                          ? sort.direction === "asc"
                            ? "↑"
                            : "↓"
                          : "↕"}
                      </span>
                    </button>
                  </th>
                ))}
                <th>Receipt</th>
              </tr>
            </thead>
            <tbody>
              {loading || error || !visible.length ? (
                <tr>
                  <td colSpan={8} className={styles.pettyLedgerEmpty}>
                    {loading
                      ? "Loading ledger…"
                      : error
                        ? "Ledger unavailable. Please retry."
                        : "No transactions match the selected filters."}
                  </td>
                </tr>
              ) : (
                visible.map((item) => (
                  <tr key={item.id}>
                    <td>{date(item.date)}</td>
                    <td>
                      <strong>
                        {item.location === "PENANG" ? "Penang" : "KL"}
                      </strong>
                    </td>
                    <td>
                      <strong>{description(item)}</strong>
                      <small>
                        {item.kind === "OPENING" ||
                        item.id.startsWith("carry-forward-")
                          ? "From previous month"
                          : item.requestNumber
                            ? `${item.requestNumber} · ${item.name}`
                            : item.moneyIn
                              ? "Added by Finance"
                              : item.name}
                      </small>
                    </td>
                    <td>
                      <span
                        className={styles.pettyLedgerStatus}
                        data-status={status(item)}
                      >
                        {status(item)}
                      </span>
                    </td>
                    <td className={styles.pettyMoneyIn}>
                      {item.moneyIn ? `+${money(item.moneyIn)}` : "—"}
                    </td>
                    <td className={styles.pettyMoneyOut}>
                      {item.moneyOut ? `−${money(item.moneyOut)}` : "—"}
                    </td>
                    <td className={styles.pettyLedgerBalance}>
                      {money(item.balance)}
                    </td>
                    <td>
                      {item.proofLink?.startsWith("data:") ? (
                        <button
                          type="button"
                          className={styles.pettyReceiptButton}
                          onClick={(event) => {
                            receiptOpener.current = event.currentTarget;
                            setReceipt(item.proofLink!);
                          }}
                        >
                          View
                        </button>
                      ) : item.proofLink &&
                        /^(https?:\/\/|\/api\/)/.test(item.proofLink) ? (
                        <a
                          href={item.proofLink}
                          target="_blank"
                          rel="noreferrer"
                        >
                          View
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <footer className={styles.pettyLedgerFooter}>
          <span>
            Showing{" "}
            {!transactions.length || loading || error
              ? 0
              : (currentPage - 1) * PAGE_SIZE + 1}
            –
            {loading || error
              ? 0
              : Math.min(currentPage * PAGE_SIZE, transactions.length)}{" "}
            of {loading || error ? 0 : transactions.length} transactions
          </span>
          <nav aria-label="Ledger pages">
            <button
              type="button"
              aria-label="Previous page"
              disabled={currentPage === 1 || loading}
              onClick={() => setPage(currentPage - 1)}
            >
              ‹
            </button>
            {Array.from(
              new Set([
                1,
                Math.max(1, currentPage - 1),
                currentPage,
                Math.min(pages, currentPage + 1),
                pages,
              ]),
            )
              .sort((a, b) => a - b)
              .map((number) => (
                <button
                  type="button"
                  key={number}
                  aria-current={number === currentPage ? "page" : undefined}
                  onClick={() => setPage(number)}
                >
                  {number}
                </button>
              ))}
            <button
              type="button"
              aria-label="Next page"
              disabled={currentPage === pages || loading}
              onClick={() => setPage(currentPage + 1)}
            >
              ›
            </button>
          </nav>
        </footer>
      </section>
      {topup && role === "finance" && (
        <div
          className={styles.pettyModalBackdrop}
          onClick={(event) => {
            if (event.target === event.currentTarget) closeTopup();
          }}
        >
          <section
            ref={modal}
            className={styles.pettyTopupModal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="petty-topup-title"
          >
            <header>
              <div>
                <p>Petty cash · {officeName(topup.location)}</p>
                <h2 id="petty-topup-title">Add top-up</h2>
                <span>
                  Add cash to the {officeName(topup.location)} petty cash.
                </span>
              </div>
              <button
                type="button"
                aria-label="Close top-up"
                disabled={saving}
                onClick={closeTopup}
              >
                ×
              </button>
            </header>
            <form onSubmit={submitTopup}>
              <div className={styles.pettyTopupBody}>
                <div className={styles.pettyTopupFields}>
                  <label>
                    Amount (RM)
                    <input
                      ref={amountInput}
                      inputMode="decimal"
                      type="number"
                      min="0.01"
                      max="9999999.99"
                      step="0.01"
                      required
                      disabled={saving}
                      value={topup.amount}
                      onChange={(event) =>
                        setTopup({ ...topup, amount: event.target.value })
                      }
                    />
                  </label>
                  <label>
                    Top-up date (DD/MM/YY)
                    <input
                      type="date"
                      required
                      max={today()}
                      disabled={saving}
                      value={topup.date}
                      onChange={(event) =>
                        setTopup({ ...topup, date: event.target.value })
                      }
                    />
                  </label>
                </div>
                <label className={styles.pettyAttachment}>
                  <span aria-hidden="true">+</span>
                  <span>
                    <strong>Attachment (optional)</strong>
                    <small>
                      {attachment?.name ?? "Add a slip or note if you have one"}
                    </small>
                  </span>
                  <span className={styles.pettyUpload}>
                    Upload
                    <input
                      type="file"
                      accept="application/pdf,image/png,image/jpeg"
                      disabled={saving}
                      onChange={(event) =>
                        setAttachment(event.target.files?.[0] ?? null)
                      }
                    />
                  </span>
                </label>
                <div className={styles.pettyAfterTopup}>
                  <span>Balance after top-up</span>
                  <strong>
                    {money(
                      (summaries.find(
                        (value) => value.location === topup.location,
                      )?.balance ?? 0) + (Number(topup.amount) || 0),
                    )}
                  </strong>
                </div>
                {modalError && (
                  <p className={styles.error} role="alert">
                    {modalError}
                  </p>
                )}
              </div>
              <footer>
                <button type="button" disabled={saving} onClick={closeTopup}>
                  Cancel
                </button>
                <button type="submit" disabled={saving}>
                  {saving ? "Adding…" : "Add top-up"}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
      {receipt && (
        <div className={styles.pettyModalBackdrop}>
          <section
            ref={receiptModal}
            className={styles.pettyReceiptModal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="petty-receipt-title"
          >
            <header>
              <h2 id="petty-receipt-title">Receipt</h2>
              <button
                type="button"
                aria-label="Close receipt"
                onClick={() => setReceipt(null)}
              >
                ×
              </button>
            </header>
            {receipt.startsWith("data:image/") ? (
              <Image
                src={receipt}
                alt="Petty cash receipt"
                width={900}
                height={900}
                unoptimized
              />
            ) : (
              <iframe title="Petty cash receipt" src={receipt} />
            )}
          </section>
        </div>
      )}
    </main>
  );
}

function OfficeCashCard({
  location,
  summary,
  loading,
  failed,
  canTopup,
  onTopup,
}: {
  location: PettyCashLocation;
  summary?: PettyCashLedgerSummary;
  loading: boolean;
  failed: boolean;
  canTopup: boolean;
  onTopup: (button: HTMLButtonElement) => void;
}) {
  const rows = summary?.transactions ?? [];
  const opening = rows.find(
    (item) => item.kind === "OPENING" || item.id.startsWith("carry-forward-"),
  );
  const withdrawal =
    (summary?.openingBalance ?? 0) +
    rows
      .filter((item) => item !== opening)
      .reduce((total, item) => total + item.moneyIn, 0);
  const percent =
    withdrawal > 0
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(((summary?.balance ?? 0) / withdrawal) * 100),
          ),
        )
      : 0;
  const low = percent <= 50;
  const latest = [...rows].sort((a, b) =>
    (b.occurredAt ?? b.date).localeCompare(a.occurredAt ?? a.date),
  )[0];
  const lastTopup = [...rows]
    .filter((item) => item.moneyIn > 0 && item !== opening)
    .sort((a, b) =>
      (b.occurredAt ?? b.date).localeCompare(a.occurredAt ?? a.date),
    )[0];
  const pending = loading || failed;
  return (
    <article
      data-low={(!pending && low) || undefined}
      aria-label={`${officeName(location)} balance`}
    >
      <header>
        <div>
          <Image
            alt=""
            height={36}
            width={36}
            src="/assets/icons/office-building-tile.png"
          />
          <span>
            <strong>{officeName(location)}</strong>
            <small>
              {loading
                ? "Loading office balance…"
                : latest
                  ? `Updated ${date(latest.date, true)}`
                  : "No transactions yet"}
            </small>
          </span>
        </div>
        {!pending && <b>{low ? "Low balance" : "Sufficient"}</b>}
      </header>
      <p>Available cash</p>
      <h2>{pending ? "—" : money(summary?.balance ?? 0)}</h2>
      <div className={styles.pettyBalanceCaption}>
        <span>
          Balance against total withdrawal of{" "}
          {pending ? "—" : money(withdrawal)}
        </span>
        <strong>{pending ? "—" : `${percent}%`}</strong>
      </div>
      <div className={styles.pettyBalanceTrack}>
        <span style={{ width: pending ? "0%" : `${percent}%` }} />
      </div>
      <dl>
        <div>
          <dt>Total withdrawal</dt>
          <dd>{pending ? "—" : money(withdrawal)}</dd>
        </div>
        <div>
          <dt>Spent</dt>
          <dd>{pending ? "—" : money(summary?.moneyOut ?? 0)}</dd>
        </div>
        <div>
          <dt>Pending verification</dt>
          <dd>{pending ? "—" : money(summary?.pendingVerification ?? 0)}</dd>
        </div>
        <div>
          <dt>Last top-up</dt>
          <dd>{pending ? "—" : lastTopup ? shortDate(lastTopup.date) : "—"}</dd>
        </div>
      </dl>
      {canTopup && (
        <button
          type="button"
          aria-label={`Add top-up for ${officeName(location)}`}
          className={styles.pettyTopupButton}
          disabled={pending}
          onClick={(event) => onTopup(event.currentTarget)}
        >
          + Add top-up
        </button>
      )}
    </article>
  );
}
