"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import styles from "./approval-result-banner.module.css";

export type ApprovalResult = {
  tone: "success" | "warning" | "error" | "info";
  title: string;
  detail?: string;
};

const financeFeedbackEvent = "estuary:finance-action-feedback";

/** Presentation only: published after a successful existing save, never during a fetch. */
export function publishFinanceFeedback(result: ApprovalResult | null) {
  if (typeof window !== "undefined")
    window.dispatchEvent(new CustomEvent(financeFeedbackEvent, { detail: result }));
}

export function useFinanceActionFeedback() {
  const [result, setResult] = useState<ApprovalResult | null>(null);
  useEffect(() => {
    const receive = (event: Event) => setResult((event as CustomEvent<ApprovalResult | null>).detail);
    window.addEventListener(financeFeedbackEvent, receive);
    return () => window.removeEventListener(financeFeedbackEvent, receive);
  }, []);
  return { result, dismiss: () => setResult(null) };
}

export function publishFinanceSaved(record: {
  status: string; requestNumber?: string; voucherNumber?: string; returnedStage?: string;
}, reconciliationReturn = false) {
  const status = record.status;
  const rejected = status === "REJECTED" || status === "INACTIVE";
  const correction = reconciliationReturn || (status === "RETURNED_TO_STAFF" && record.returnedStage === "RECONCILIATION");
  const detail = rejected
    ? "The request is closed. A new request is required if payment is still needed."
    : correction ? "Reconciliation returned for correction. The existing deadline remains unchanged."
    : ["COMPLETED", "RECONCILED"].includes(status) ? "Completed. The saved record is available for reference."
    : status === "PENDING_RECONCILIATION" ? "Transaction proof saved. Requester reconciliation is required next."
    : status === "PAYMENT_PROCESSED" ? "Payment processing recorded. Director bank approval is still required."
    : status === "AWAITING_RECIPIENT_SIGNATURE" || status === "AWAITING_SIGNED_PV_UPLOAD"
      ? "PV generated. Awaiting the recipient’s signed voucher."
    : status === "APPROVED_IN_BANK" ? "Transaction proof saved. Continue with the next available Finance action."
    : status === "RETURNED_TO_STAFF" ? "Returned to the requester. Check the saved remarks and next action."
    : `Saved status: ${status.toLowerCase().replaceAll("_", " ")}.`;
  publishFinanceFeedback({ tone: rejected ? "error" : correction || status === "RETURNED_TO_STAFF" ? "warning" : "success",
    title: `${record.requestNumber || record.voucherNumber || "Payment"} — ${rejected ? "rejected" : "update saved"}.`, detail });
}

/** Carry only record identity; My Requests reads the actual owned record for its message. */
export function requestFeedbackHref(type: string, request?: string | string[], feedback = "submitted") {
  const query = new URLSearchParams({ scope: "mine", type, feedback });
  if (Array.isArray(request)) {
    if (request.length) query.set("requests", request.slice(0, 100).join(","));
  } else if (request) query.set("request", request);
  if (feedback === "draft") query.set("summary", "DRAFT");
  return `/beta/payment-records?${query}`;
}

type BannerAction = { label: string } & ({ href: string; onClick?: never } | { onClick: () => void; href?: never });

export function ApprovalResultBanner({ result, onDismiss, variant = "standalone", action }: {
  result: ApprovalResult;
  onDismiss: () => void;
  variant?: "standalone" | "inline";
  action?: BannerAction;
}) {
  return (
    <div aria-live={result.tone === "error" ? "assertive" : "polite"}
      className={styles.banner} data-tone={result.tone} data-variant={variant}
      role={result.tone === "error" ? "alert" : "status"}>
      <span aria-hidden="true" className={styles.icon}>
        {result.tone === "success" ? "✓" : result.tone === "info" ? "i" : result.tone === "warning" ? "!" : "×"}
      </span>
      <p><strong>{result.title}</strong>{result.detail && <span> {result.detail}</span>}</p>
      <div className={styles.actions}>
        {action && (action.href ? <Link className={styles.action} href={action.href}>{action.label}</Link>
          : <button className={styles.action} onClick={action.onClick} type="button">{action.label}</button>)}
        <button aria-label={variant === "inline" ? "Dismiss message" : undefined} className={styles.dismiss} onClick={onDismiss} type="button">
          {variant === "inline" ? "×" : "Dismiss"}
        </button>
      </div>
    </div>
  );
}
