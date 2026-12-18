"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  fetchManagerDashboard,
  type ManagerDashboardRecord,
} from "@/data/dashboard/manager-dashboard-api";
import type { BetaAccount } from "@/lib/auth/beta-accounts";

import styles from "./manager-dashboard.module.css";
import { ManagerDashboardMyRequest } from "./manager-dashboard-my-request";
import { ManagerNotificationOverview } from "./manager-notification-overview";

type ManagerTab = "TEAM" | "MINE";

const createOptions = [
  {
    type: "PAYMENT_VOUCHER",
    label: "Payment Voucher",
    description: "Pay a person or vendor",
    href: "/beta/payment-vouchers/new",
  },
  {
    type: "INVOICE_PAYMENT",
    label: "Invoice Payment",
    description: "Pay against a supplier invoice",
    href: "/beta/payment-requests/invoice-payment/new",
  },
  {
    type: "TRAVEL_ALLOWANCE",
    label: "Travel Allowance",
    description: "Get approval and allowance for travel",
    href: "/beta/payment-requests/travel-allowance/new",
  },
  {
    type: "CASH_ADVANCE",
    label: "Cash Advance",
    description: "Get money before an activity",
    href: "/beta/payment-requests/cash-advance/new",
  },
  {
    type: "PETTY_CASH",
    label: "Petty Cash",
    description: "Small day-to-day spending",
    href: "/beta/payment-requests/petty-cash/new",
  },
  {
    type: "EXPENSE_CLAIM",
    label: "Claim",
    description: "Get reimbursed for an expense",
    href: "/beta/payment-requests/claims/new",
  },
] as const;

export function ManagerDashboard({ account }: { account: BetaAccount }) {
  const [tab, setTab] = useState<ManagerTab>("TEAM");
  const [records, setRecords] = useState<ManagerDashboardRecord[]>([]);
  const [loadedAccount, setLoadedAccount] = useState("");
  const [warning, setWarning] = useState("");
  const [now, setNow] = useState(() => new Date());
  const [paymentMenuOpen, setPaymentMenuOpen] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true,
      inFlight = false,
      hasLoaded = false;
    async function refresh() {
      if (inFlight) return;
      inFlight = true;
      try {
        const result = await fetchManagerDashboard(account);
        if (active) {
          setRecords(result.records);
          setWarning("");
          hasLoaded = true;
        }
      } catch {
        if (active) {
          if (!hasLoaded) setRecords([]);
          setWarning(
            "Manager records could not be refreshed. Counts may be out of date.",
          );
        }
      } finally {
        inFlight = false;
        if (active) setLoadedAccount(account.id);
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    window.addEventListener("estuary:finance-queue-changed", refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("estuary:finance-queue-changed", refresh);
    };
  }, [account]);
  const visible =
    loadedAccount === account.id
      ? records.filter((record) => record.status !== "DRAFT")
      : [];
  const mine = visible.filter((record) => record.requesterId === account.id);
  const team = visible.filter(
    (record) =>
      record.requesterId !== account.id &&
      !["CANCELLED", "CANCELED", "INACTIVE"].includes(record.status),
  );
  const lastUsedType = [...mine].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  )[0]?.type;
  const recentOption = createOptions.find(
    (option) => option.type === lastUsedType,
  );
  const greeting =
    now.getHours() < 12
      ? "Good morning"
      : now.getHours() < 18
        ? "Good afternoon"
        : "Good evening";

  if (loadedAccount !== account.id)
    return <div className={styles.loading}>Loading Manager workspace…</div>;

  return (
    <main className={styles.dashboard}>
      <section className={styles.hero}>
        <div>
          <p>
            {greeting}, {account.name.split(" ")[0]} ·{" "}
            {new Intl.DateTimeFormat("en-MY", { dateStyle: "medium" }).format(
              now,
            )}
          </p>
          <h1>Manager workspace</h1>
          <span>
            Stay informed on your team’s payment requests. Directors and Finance
            handle decisions; you are kept informed.
          </span>
          <button className={styles.managerGuide} type="button" disabled>
            How it works · step-by-step guide
          </button>
        </div>
        <div className={styles.heroActions}>
          <button
            aria-expanded={paymentMenuOpen}
            onClick={() => setPaymentMenuOpen((open) => !open)}
            type="button"
          >
            ＋ Request a payment
          </button>
          <nav aria-label="Manager dashboard view" className={styles.tabs}>
            <button
              aria-pressed={tab === "TEAM"}
              onClick={() => setTab("TEAM")}
              type="button"
            >
              Team approvals <span>{team.length}</span>
            </button>
            <button
              aria-pressed={tab === "MINE"}
              onClick={() => setTab("MINE")}
              type="button"
            >
              My requests <span>{mine.length}</span>
            </button>
          </nav>

          {paymentMenuOpen && (
            <div className={styles.paymentMenu}>
              {recentOption && (
                <div className={styles.paymentMenuGroup}>
                  <span>Recent</span>
                  <Link
                    data-type={recentOption.type}
                    href={recentOption.href}
                    onClick={() => setPaymentMenuOpen(false)}
                  >
                    <i />
                    <b>{recentOption.label}</b>
                    <small>{recentOption.description}</small>
                    <em>Last used</em>
                  </Link>
                </div>
              )}
              <div className={styles.paymentMenuGroup}>
                <span>All payment types</span>
                {createOptions.map((option) => (
                  <Link
                    data-type={option.type}
                    href={option.href}
                    key={option.type}
                    onClick={() => setPaymentMenuOpen(false)}
                  >
                    <i />
                    <b>{option.label}</b>
                    <small>{option.description}</small>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {warning && (
        <p role="alert" className={styles.managerWarning}>
          {warning}
        </p>
      )}
      {tab === "TEAM" && (
        <ManagerNotificationOverview
          key={account.id}
          account={account}
          records={team}
        />
      )}
      {tab === "MINE" && (
        <ManagerDashboardMyRequest
          key={account.id}
          account={account}
          records={mine}
        />
      )}
    </main>
  );
}
