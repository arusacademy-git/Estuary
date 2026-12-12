"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { acknowledgeCashAdvanceByManager } from "@/data/payment-requests/cash-advance/cash-advance-api";
import { canAcknowledgeCashAdvance } from "@/domain/payment-requests/cash-advance/policy";
import type { CashAdvanceRecord } from "@/domain/payment-requests/cash-advance/types";
import { useUserSignature } from "@/features/signatures/hooks/use-user-signature";
import styles from "../cash-advance.module.css";

export function CashAdvanceManagerAcknowledgement({
  record,
  userId,
  onAcknowledged,
}: {
  record: CashAdvanceRecord;
  userId: string;
  onAcknowledged: (record: CashAdvanceRecord) => void;
}) {
  const assigned = record.managerApproverId === userId;
  const {
    signature,
    isLoading,
    error: signatureError,
  } = useUserSignature(assigned ? userId : undefined, record.organizationId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  if (!assigned || !canAcknowledgeCashAdvance(record.status)) return null;
  async function acknowledge() {
    if (!signature || !confirmed || saving) return;
    setSaving(true);
    setError("");
    try {
      const updated = await acknowledgeCashAdvanceByManager(
        record.id,
        userId,
        signature.id,
      );
      onAcknowledged(updated);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Acknowledgement could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className={styles.sideCard}>
      <h3>Manager acknowledgement (optional)</h3>
      <p className={styles.muted}>
        This confirms you have seen the request. It is not an approval. Director
        review, payment and reconciliation continue even if you do not sign.
      </p>
      {record.managerAcknowledgedAt ? (
        <p role="status">
          Acknowledged on{" "}
          {new Date(record.managerAcknowledgedAt).toLocaleString("en-MY", {
            timeZone: "Asia/Kuala_Lumpur",
          })}
          .
        </p>
      ) : (
        <>
          {isLoading ? (
            <p role="status">Loading your saved signature…</p>
          ) : signature ? (
            <>
              <div className={styles.signature}>
                <Image
                  alt="Manager acknowledgement signature"
                  src={signature.imageUrl}
                  width={220}
                  height={70}
                  style={{
                    maxWidth: "100%",
                    width: "auto",
                    height: "auto",
                    maxHeight: 70,
                  }}
                  unoptimized
                />
              </div>
              <label className={styles.financePaymentConfirmation}>
                <input
                  type="checkbox"
                  checked={confirmed}
                  disabled={saving}
                  onChange={(event) => setConfirmed(event.target.checked)}
                />{" "}
                I acknowledge receipt of this request for information only.
              </label>
              <button
                className={styles.primary}
                type="button"
                disabled={saving || !confirmed}
                onClick={acknowledge}
              >
                {saving ? "Saving…" : "Sign acknowledgement (optional)"}
              </button>
            </>
          ) : (
            <p>
              Add your signature in{" "}
              <Link href="/beta/settings/signature">Settings</Link> if you wish
              to acknowledge. You can leave this unsigned.
            </p>
          )}
          {(error || signatureError) && (
            <p className={styles.error} role="alert">
              {error || signatureError}
            </p>
          )}
        </>
      )}
    </section>
  );
}
