"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";

import { fetchPettyCashLedger } from "@/data/payment-requests/petty-cash/api";
import type {
  PettyCashLedgerTransaction,
  PettyCashLedgerSummary,
  PettyCashLocation,
  PettyCashRole,
} from "@/domain/payment-requests/petty-cash/types";

import styles from "../petty-cash.module.css";

const PAGE_SIZE = 10;
const currentMonth = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 7);
const money = (value: number) =>
  new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
    minimumFractionDigits: 2,
  }).format(value);

function date(value: string) {
  const parsed = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-MY", { day: "numeric", month: "short" });
}

function fullDate(value: string) {
  const parsed = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-MY", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

function monthLabel(value: string) {
  const parsed = new Date(`${value}-01T12:00:00`);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-MY", {
        month: "long",
        year: "numeric",
      });
}

function locationLabel(location: PettyCashLocation) {
  return location === "PENANG" ? "Penang Office" : "KL Office";
}

function locationShortLabel(location: PettyCashLocation) {
  return location === "PENANG" ? "Penang" : "KL";
}

function transactionDescription(item: PettyCashLedgerTransaction) {
  const legacy = item.requestNumber
    ? `${item.requestNumber} · ${item.name}`
    : "";
  const note = item.notes.trim();
  return !note || note === legacy ? item.name : note;
}

function transactionStatus(item: PettyCashLedgerTransaction) {
  if (item.notes.toLowerCase().includes("pending")) return "Pending review";
  return item.moneyIn > 0 ? "Completed" : "Recorded";
}

export function PettyCashOverview({ role }: { role: PettyCashRole }) {
  const [month, setMonth] = useState(currentMonth());
  const [location, setLocation] = useState<PettyCashLocation | "">("");
  const [transactionType, setTransactionType] = useState<
    "ALL" | "MONEY_IN" | "MONEY_OUT"
  >("ALL");
  const [page, setPage] = useState(1);
  const [summaries, setSummaries] = useState<PettyCashLedgerSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetchPettyCashLedger({
      organizationId: "beta-arus-org",
      month,
    })
      .then((values) => {
        if (!cancelled) setSummaries(values);
      })
      .catch((caught) => {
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
  }, [month]);

  function changeLocation(value: PettyCashLocation | "") {
    setPage(1);
    setLocation(value);
  }

  function changeMonth(value: string) {
    setLoading(true);
    setError("");
    setPage(1);
    setMonth(value);
  }

  function changeTransactionType(value: "ALL" | "MONEY_IN" | "MONEY_OUT") {
    setPage(1);
    setTransactionType(value);
  }

  const totals = useMemo(
    () =>
      summaries.reduce(
        (value, summary) => ({
          openingBalance: value.openingBalance + summary.openingBalance,
          moneyIn: value.moneyIn + summary.moneyIn,
          moneyOut: value.moneyOut + summary.moneyOut,
          balance: value.balance + summary.balance,
        }),
        { openingBalance: 0, moneyIn: 0, moneyOut: 0, balance: 0 },
      ),
    [summaries],
  );

  const transactions = useMemo(
    () =>
      summaries
        .flatMap((summary) => summary.transactions)
        .filter((item) => {
          if (location && item.location !== location) return false;
          if (transactionType === "MONEY_IN") return item.moneyIn > 0;
          if (transactionType === "MONEY_OUT") return item.moneyOut > 0;
          return true;
        })
        .sort(
          (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id),
        ),
    [location, summaries, transactionType],
  );

  const pageCount = Math.max(1, Math.ceil(transactions.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleTransactions = transactions.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  const rangeStart = transactions.length
    ? (currentPage - 1) * PAGE_SIZE + 1
    : 0;
  const rangeEnd = Math.min(currentPage * PAGE_SIZE, transactions.length);
  const roleLabel = {
    staff: "Staff",
    manager: "Manager",
    director: "Director",
    finance: "Finance",
  }[role];

  return (
    <main className={styles.pettyOverviewPage}>
      <header className={styles.pettyOverviewHero}>
        <div>
          <p>Petty Cash · Overview</p>
          <h1>Petty cash</h1>
          <span>
            Cash held at the Penang and KL offices: what came in, what was spent
            and what is left.
          </span>
        </div>
        <span className={styles.pettyViewBadge}>◉ View only · {roleLabel}</span>
      </header>

      <section className={styles.pettyOverviewStats}>
        <article>
          <span>Brought forward</span>
          <strong>{money(totals.openingBalance)}</strong>
          <small>Balance from the previous month</small>
        </article>
        <article data-tone="in">
          <span>Money in</span>
          <strong>{money(totals.moneyIn)}</strong>
          <small>Allocations and top-ups</small>
        </article>
        <article data-tone="out">
          <span>Money out</span>
          <strong>{money(totals.moneyOut)}</strong>
          <small>Paid petty cash requests</small>
        </article>
        <article data-tone="balance">
          <span>Available balance</span>
          <strong>{money(totals.balance)}</strong>
          <small>Both offices · {monthLabel(month)}</small>
        </article>
      </section>

      <section className={styles.pettyOfficeGrid}>
        {summaries.map((summary) => {
          const availableBase = Math.max(
            summary.openingBalance + summary.moneyIn,
            1,
          );
          const remainingPercent = Math.max(
            0,
            Math.min(100, Math.round((summary.balance / availableBase) * 100)),
          );
          const lowBalance = remainingPercent <= 25;
          const latestTransaction = [...summary.transactions].sort((a, b) =>
            b.date.localeCompare(a.date),
          )[0];
          return (
            <article key={summary.location} data-low={lowBalance || undefined}>
              <header>
                <div>
                  <Image
                    alt=""
                    aria-hidden="true"
                    height={40}
                    src="/assets/icons/office-building-tile.png"
                    width={40}
                  />
                  <span>
                    <strong>{locationLabel(summary.location)}</strong>
                    <small>
                      Updated{" "}
                      {latestTransaction
                        ? fullDate(latestTransaction.date)
                        : monthLabel(summary.month)}
                    </small>
                  </span>
                </div>
                <b>{lowBalance ? "Low balance" : "Sufficient"}</b>
              </header>
              <p>Available cash</p>
              <h2>{money(summary.balance)}</h2>
              <div className={styles.pettyBalanceTrack}>
                <span style={{ width: `${remainingPercent}%` }} />
              </div>
              <div className={styles.pettyBalanceCaption}>
                <span>Balance against float of {money(availableBase)}</span>
                <strong>{remainingPercent}%</strong>
              </div>
              <dl>
                <div>
                  <dt>Opening balance</dt>
                  <dd>{money(summary.openingBalance)}</dd>
                </div>
                <div>
                  <dt>Spent</dt>
                  <dd>{money(summary.moneyOut)}</dd>
                </div>
                <div>
                  <dt>Money in</dt>
                  <dd>{money(summary.moneyIn)}</dd>
                </div>
                <div>
                  <dt>Monthly allocation</dt>
                  <dd>{money(summary.allocation)}</dd>
                </div>
              </dl>
            </article>
          );
        })}
      </section>

      <section className={styles.pettyLedgerPanel}>
        <header>
          <div>
            <p>Recent transactions</p>
            <h2>Petty cash ledger</h2>
            <span>
              Every allocation, top-up and payment across both offices, newest
              first.
            </span>
          </div>
          <b>
            {location ? locationLabel(location) : "Both offices"} ·{" "}
            {monthLabel(month)} · {transactions.length} transactions
          </b>
        </header>

        <div className={styles.pettyLedgerFilters}>
          <label>
            <span>Office</span>
            <select
              value={location}
              onChange={(event) =>
                changeLocation(event.target.value as PettyCashLocation | "")
              }
            >
              <option value="">All offices</option>
              <option value="PENANG">Penang Office</option>
              <option value="KUALA_LUMPUR">KL Office</option>
            </select>
          </label>
          <label>
            <span>Month</span>
            <input
              type="month"
              value={month}
              onChange={(event) => changeMonth(event.target.value)}
            />
          </label>
          <label>
            <span>Transaction</span>
            <select
              value={transactionType}
              onChange={(event) =>
                changeTransactionType(
                  event.target.value as "ALL" | "MONEY_IN" | "MONEY_OUT",
                )
              }
            >
              <option value="ALL">All transactions</option>
              <option value="MONEY_IN">Money in</option>
              <option value="MONEY_OUT">Money out</option>
            </select>
          </label>
        </div>

        {error && <div className={styles.error}>{error}</div>}
        {loading ? (
          <div className={styles.pettyLedgerEmpty}>Loading ledger…</div>
        ) : transactions.length === 0 ? (
          <div className={styles.pettyLedgerEmpty}>
            No transactions match the selected filters.
          </div>
        ) : (
          <div className={styles.pettyLedgerTableWrap}>
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Office</th>
                  <th>Description</th>
                  <th>Status</th>
                  <th>Money in</th>
                  <th>Money out</th>
                  <th>Balance</th>
                  <th>Receipt</th>
                </tr>
              </thead>
              <tbody>
                {visibleTransactions.map((item) => {
                  const status = transactionStatus(item);
                  return (
                    <tr key={item.id}>
                      <td>{date(item.date)}</td>
                      <td>
                        <strong>{locationShortLabel(item.location)}</strong>
                      </td>
                      <td>
                        <strong>{transactionDescription(item)}</strong>
                        <small>
                          {[item.requestNumber, item.name]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                      </td>
                      <td>
                        <span
                          className={styles.pettyLedgerStatus}
                          data-status={status}
                        >
                          {status}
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
                        {item.proofLink ? (
                          <a
                            href={item.proofLink}
                            rel="noreferrer"
                            target="_blank"
                          >
                            View
                          </a>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <footer className={styles.pettyLedgerFooter}>
          <span>
            Showing {rangeStart}–{rangeEnd} of {transactions.length}{" "}
            transactions
          </span>
          <strong>Closing balance: {money(totals.balance)}</strong>
          <nav aria-label="Petty Cash ledger pages">
            <button
              disabled={currentPage === 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              type="button"
            >
              ‹
            </button>
            {Array.from({ length: pageCount }, (_, index) => index + 1).map(
              (pageNumber) => (
                <button
                  aria-current={pageNumber === currentPage ? "page" : undefined}
                  key={pageNumber}
                  onClick={() => setPage(pageNumber)}
                  type="button"
                >
                  {pageNumber}
                </button>
              ),
            )}
            <button
              disabled={currentPage === pageCount}
              onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
              type="button"
            >
              ›
            </button>
          </nav>
        </footer>
      </section>
    </main>
  );
}
