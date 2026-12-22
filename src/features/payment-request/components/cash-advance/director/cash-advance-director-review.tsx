"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

import {
  approveCashAdvanceByDirector,
  fetchCashAdvance,
  returnCashAdvanceByDirector,
} from "@/data/payment-requests/cash-advance/cash-advance-api";
import type { CashAdvanceRecord } from "@/domain/payment-requests/cash-advance/types";
import {
  notifyCashAdvanceDirectorApproved,
  notifyCashAdvanceReturned,
} from "@/features/payment-request/notifications/cash-advance-notifications";
import { useUserSignature } from "@/features/signatures/hooks/use-user-signature";
import { readBetaSession } from "@/lib/auth/beta-accounts";

import { CashAdvanceDetail } from "../cash-advance-detail";
import styles from "../cash-advance.module.css";

import { cashAdvanceBankStatus } from "../shared/cash-advance-review-modal";

export function CashAdvanceDirectorReview({ id }: { id: string }) {
  const [record, setRecord] = useState<CashAdvanceRecord | null>(null);
  const [account] = useState<ReturnType<typeof readBetaSession>>(() =>
    readBetaSession(),
  );
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const { signature } = useUserSignature(account?.id);

  useEffect(() => {
    let active = true,
      busy = false,
      lastStatus = "";
    async function refresh() {
      if (busy) return;
      busy = true;
      try {
        const value = await fetchCashAdvance(id);
        if (active) {
          setRecord(value);
          setError("");
          if (lastStatus && lastStatus !== value.status)
            window.dispatchEvent(new Event("estuary:finance-queue-changed"));
          lastStatus = value.status;
        }
      } catch (error) {
        if (active)
          setError(
            error instanceof Error
              ? error.message
              : "Cash Advance could not be refreshed.",
          );
      } finally {
        busy = false;
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [id]);
  async function act(kind: "approve" | "return") {
    if (!account || account.role !== "director") {
      return setError("Sign in using a Director account.");
    }
    if (kind === "approve" && !signature) {
      return setError("Upload your signature in Settings before approving.");
    }

    setSaving(true);
    setError("");
    try {
      const updated =
        kind === "approve"
          ? await approveCashAdvanceByDirector(id, account.id, signature!.id)
          : await returnCashAdvanceByDirector(id, account.id, reason);

      if (kind === "approve") {
        notifyCashAdvanceDirectorApproved(updated, account);
      } else {
        notifyCashAdvanceReturned(updated, account, "Director");
      }
      setRecord(updated);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The Director action failed.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (error && !record) return <div className={styles.error}>{error}</div>;
  if (!record)
    return <div className={styles.notice}>Loading Cash Advance…</div>;

  if (account?.id === record.requesterId)
    return (
      <CashAdvanceDetail
        record={record}
        actions={
          <section className={styles.sideCard}>
            <h3>Another reviewer is required</h3>
            <p>
              You can view your request. Another assigned reviewer must approve,
              process payment or verify reconciliation.
            </p>
          </section>
        }
      />
    );
  const actions =
    record.status === "PENDING_DIRECTOR_APPROVAL" ? (
      <section className={styles.sideCard}>
        <h3>Director action</h3>
        {error && <div className={styles.error}>{error}</div>}
        {signature ? (
          <div className={styles.signature}>
            <strong>Saved signature</strong>
            <Image
              alt="Director signature"
              height={70}
              src={signature.imageUrl}
              style={{
                display: "block",
                height: "auto",
                maxHeight: 70,
                maxWidth: 220,
              }}
              unoptimized
              width={220}
            />
          </div>
        ) : (
          <div className={styles.error}>
            Upload your signature in{" "}
            <a href="/beta/settings/signature">Settings</a>.
          </div>
        )}
        <div className={styles.actions}>
          <button
            className={styles.primary}
            disabled={saving || !signature}
            onClick={() => act("approve")}
            type="button"
          >
            Sign and approve
          </button>
        </div>
        <div className={styles.field}>
          <label>Rejection reason</label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
        <button
          className={styles.danger}
          disabled={saving}
          onClick={() => act("return")}
          type="button"
        >
          Reject request
        </button>
      </section>
    ) : undefined;

  const bankStatus = cashAdvanceBankStatus(record.status);
  const bankActions = bankStatus ? (
    <section className={styles.sideCard}>
      <h3>{bankStatus.title}</h3>
      <p>{bankStatus.copy}</p>
      <p>Updates automatically when Estuary receives the decision.</p>
      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}
    </section>
  ) : undefined;
  return (
    <CashAdvanceDetail
      actions={bankActions ?? actions}
      backHref="/beta/director/payment-requests/cash-advance"
      record={record}
    />
  );
}
