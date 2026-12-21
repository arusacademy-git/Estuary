"use client";

import { useEffect, useState } from "react";

import type { ReactNode } from "react";

import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";

import RoleSidebar from "./role-sidebar";
import { BetaHeaderIcons } from "./beta-header-icons";

import {
  clearAuthenticatedBetaAccount,
  storeAuthenticatedBetaAccount,
  type BetaAccount,
} from "@/lib/auth/beta-accounts";

import styles from "./beta.module.css";
import { loadSharedProgrammes } from "@/features/administration/admin-settings";

type PaymentContext = {
  type:
    | "payment-voucher"
    | "invoice"
    | "travel"
    | "cash-advance"
    | "petty-cash"
    | "claim";
};

function paymentContext(pathname: string): PaymentContext | null {
  const detailRoute =
    pathname.includes("/payment-records/") ||
    pathname.includes("/payment-requests/") ||
    /^(?:\/beta)?\/payment-vouchers\/[^/]+/.test(pathname);
  if (!detailRoute || pathname.endsWith("/new") || pathname.endsWith("/bulk"))
    return null;
  if (pathname.includes("/petty-cash/")) return { type: "petty-cash" };
  if (pathname.includes("/cash-advance/")) return { type: "cash-advance" };
  if (pathname.includes("/invoice-payment")) return { type: "invoice" };
  if (pathname.includes("/travel-allowance")) return { type: "travel" };
  if (pathname.includes("/claims/")) return { type: "claim" };
  if (pathname.includes("/payment-vouchers/"))
    return { type: "payment-voucher" };
  return null;
}

export default function BetaShell({
  children,
  authenticatedAccount,
}: Readonly<{
  children: ReactNode;
  authenticatedAccount: BetaAccount | null;
}>) {
  const pathname = usePathname();

  const isPublicPage =
    pathname === "/" ||
    pathname === "/beta" ||
    pathname.startsWith("/recipient/") ||
    pathname.startsWith("/beta/recipient/");
  const account = authenticatedAccount;
  const currentPaymentContext = paymentContext(pathname);
  const [legacySessionReady, setLegacySessionReady] = useState(false);
  const [programmeState, setProgrammeState] = useState<
    "loading" | "ready" | "error"
  >("loading");
  const [switchingPersona, setSwitchingPersona] = useState(false);
  const [personaError, setPersonaError] = useState("");

  useEffect(() => {
    let active = true;
    if (account) {
      storeAuthenticatedBetaAccount(account);
    } else {
      clearAuthenticatedBetaAccount();
    }
    queueMicrotask(() => {
      if (active) setLegacySessionReady(true);
    });
    return () => {
      active = false;
    };
  }, [account]);

  useEffect(() => {
    if (!account) return;
    let active = true;
    loadSharedProgrammes()
      .then(() => {
        if (active) setProgrammeState("ready");
      })
      .catch(() => {
        if (active) setProgrammeState("error");
      });
    return () => {
      active = false;
    };
  }, [account]);

  async function handleSignOut() {
    clearAuthenticatedBetaAccount();
    await signOut({ redirectTo: "/" });
  }

  async function switchPersona(persona: string) {
    setSwitchingPersona(true);
    setPersonaError("");
    try {
      const response = await fetch("/api/v1/developer/persona", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ persona }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          message?: string;
        } | null;
        throw new Error(
          body?.message ?? "Could not switch test role. Reload and try again.",
        );
      }
      if (persona === "finance") {
        window.localStorage.setItem("estuary:finance-workspace", "finance");
      }
      clearAuthenticatedBetaAccount();
      window.location.assign(
        persona === "finance"
          ? "/beta/dashboard?workspace=finance"
          : "/beta/dashboard",
      );
    } catch (error) {
      setPersonaError(
        error instanceof Error ? error.message : "Could not switch test role.",
      );
      setSwitchingPersona(false);
    }
  }

  if (isPublicPage) {
    return children;
  }

  if (!legacySessionReady || !account || programmeState !== "ready") {
    return (
      <main className={styles.sessionLoading}>
        {programmeState === "error"
          ? "Shared programme settings are unavailable. Reload to try again."
          : "Loading your Estuary workspace…"}
      </main>
    );
  }

  return (
    <div className={styles.shell}>
      <RoleSidebar account={account} />

      <main
        className={styles.main}
        data-payment-context={currentPaymentContext?.type}
      >
        {account.developer && (
          <div className={styles.developerBar}>
            <strong>Developer test access</strong>
            <span>
              Actions use the selected test account and are saved in this
              environment.
            </span>
            <label>
              Test role{" "}
              <select
                aria-label="Developer test role"
                value={account.developer.persona}
                disabled={switchingPersona}
                onChange={(event) => void switchPersona(event.target.value)}
              >
                <option value="staff">Staff</option>
                <option value="manager">Programme Manager</option>
                <option value="director">Director</option>
                <option value="finance">Finance</option>
                <option value="admin">Administrator</option>
              </select>
            </label>
            {personaError && <span role="alert">{personaError}</span>}
          </div>
        )}
        <header className={styles.header}>
          <strong className={styles.headerBrand}>Estuary Beta</strong>

          <div className={styles.headerAccount}>
            <BetaHeaderIcons accountId={account.id} />

            <div className={styles.headerIdentity}>
              <span>{account.name}</span>
              <small>{account.position}</small>
            </div>

            <button
              className={styles.signOutButton}
              type="button"
              onClick={handleSignOut}
            >
              Sign out
            </button>
          </div>
        </header>

        {children}
      </main>
    </div>
  );
}
