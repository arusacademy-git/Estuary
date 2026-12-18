"use client";

import { useEffect, useRef, useState } from "react";
import { MyRequestAction } from "@/features/payment-records/components/shared/my-request-action";
import { paymentVoucherProofDueAt } from "@/domain/payment-vouchers/payment-timing";
import {
  elapsedMinutesBetween,
  formatElapsedDuration,
} from "@/features/payment-records/components/shared/payment-progress-duration";
import styles from "./personal-payment-tracker.module.css";

type PaymentType =
  | "PAYMENT_VOUCHER"
  | "INVOICE_PAYMENT"
  | "PETTY_CASH"
  | "CASH_ADVANCE"
  | "EXPENSE_CLAIM"
  | "TRAVEL_ALLOWANCE";
type RecordItem = {
  id: string;
  type: PaymentType;
  reference: string;
  typeLabel: string;
  status: string;
  statusLabel: string;
  amount: number;
  purpose: string;
  href: string;
  updatedAt: string;
  submittedAt?: string;
};
type Timing = {
  dueAt?: string;
  startedAt?: string;
  paid?: boolean;
  error?: string;
};
const endpoints: Record<PaymentType, string> = {
  PAYMENT_VOUCHER: "/api/v1/payment-vouchers",
  INVOICE_PAYMENT: "/api/v1/payment-requests/invoice-payment",
  PETTY_CASH: "/api/v1/payment-requests/petty-cash",
  CASH_ADVANCE: "/api/v1/payment-requests/cash-advance",
  EXPENSE_CLAIM: "/api/v1/payment-requests/claims",
  TRAVEL_ALLOWANCE: "/api/v1/payment-requests/travel-allowance",
};
const excluded = new Set([
  "DRAFT",
  "COMPLETED",
  "PAID",
  "RECONCILED",
  "CLOSED",
  "ARCHIVED",
  "INACTIVE",
  "REJECTED",
  "PAYMENT_REJECTED",
  "RETURNED_TO_STAFF",
  "RETURNED_TO_CLAIMANT",
  "TRANSACTION_PROOF_UPLOADED",
  "AWAITING_RECIPIENT_SIGNATURE",
  "AWAITING_STAFF_CONFIRMATION",
  "AWAITING_SIGNED_PV_UPLOAD",
  "AWAITING_STAFF_VERIFICATION",
  "AWAITING_SIGNATURE",
  "PENDING_RECONCILIATION",
  "PROCESSED_PENDING_RECONCILIATION",
  "PENDING_FINANCE_RECONCILIATION",
  "CANCELLED",
  "CANCELED",
]);
function text(data: Record<string, unknown>, name: string) {
  return typeof data[name] === "string" ? (data[name] as string) : undefined;
}
function timingFor(type: PaymentType, data: Record<string, unknown>): Timing {
  const start = text(data, "submittedAt") ?? text(data, "createdAt");
  const bankPaid = text(data, "paymentMadeAt") ?? text(data, "bankApprovedAt");
  const proofPaid = text(data, "paymentProofUploadedAt");
  let dueAt: string | undefined;
  if (type === "EXPENSE_CLAIM") dueAt = text(data, "paymentRunAt");
  else if (type === "TRAVEL_ALLOWANCE")
    dueAt =
      text(data, "paymentDueAt") ??
      (text(data, "paymentDueDate")
        ? data.paymentDueDate + "T17:00:00+08:00"
        : undefined);
  else
    dueAt =
      text(
        data,
        type === "CASH_ADVANCE" ? "paymentDueAt" : "paymentProofDueAt",
      ) ?? (start ? paymentVoucherProofDueAt(start) : undefined);
  return {
    startedAt: start,
    dueAt,
    paid: Boolean(
      ["CASH_ADVANCE", "TRAVEL_ALLOWANCE", "EXPENSE_CLAIM"].includes(type)
        ? bankPaid
        : proofPaid,
    ),
  };
}

async function fetchPaymentTiming(
  type: PaymentType,
  endpoint: string,
  signal: AbortSignal,
) {
  const response = await fetch(endpoint, { cache: "no-store", signal });
  const body = (await response.json()) as {
    data?: Record<string, unknown>;
    message?: string;
  };
  if (!response.ok || !body.data)
    throw new Error(body.message ?? "Payment timing could not be loaded.");
  return timingFor(type, body.data);
}

export function PersonalPaymentTracker({
  accountId,
  records,
}: {
  accountId: string;
  records: readonly RecordItem[];
}) {
  const [index, setIndex] = useState(0);
  const [revision, setRevision] = useState(0);
  const [timings, setTimings] = useState<Record<string, Timing>>({});
  const loaded = useRef(new Map<string, Timing>());
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1);
    const timer = window.setInterval(() => setNow(new Date()), 60000);
    window.addEventListener("estuary:finance-queue-changed", refresh);
    window.addEventListener("estuary:action-counts-changed", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("estuary:finance-queue-changed", refresh);
      window.removeEventListener("estuary:action-counts-changed", refresh);
    };
  }, []);
  const keyFor = (record: RecordItem) =>
    accountId +
    ":" +
    record.type +
    ":" +
    record.id +
    ":" +
    record.updatedAt +
    ":" +
    revision;
  const eligible = records
    .filter(
      (record) =>
        !excluded.has(record.status) &&
        !record.status.includes("RECONCIL") &&
        !(
          ["CASH_ADVANCE", "TRAVEL_ALLOWANCE", "EXPENSE_CLAIM"].includes(
            record.type,
          ) && record.status === "APPROVED_IN_BANK"
        ) &&
        !timings[keyFor(record)]?.paid,
    )
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
  const position = Math.min(index, Math.max(0, eligible.length - 1));
  const selected = eligible[position];
  const key = selected ? keyFor(selected) : "";
  const type = selected?.type;
  const endpoint = selected
    ? endpoints[selected.type] + "/" + encodeURIComponent(selected.id)
    : "";
  useEffect(() => {
    if (!key || !type || !endpoint || loaded.current.has(key)) return;
    const controller = new AbortController();
    fetchPaymentTiming(type, endpoint, controller.signal)
      .then((timing) => {
        if (controller.signal.aborted) return;
        loaded.current.set(key, timing);
        setTimings((current) => ({ ...current, [key]: timing }));
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setTimings((current) => ({
            ...current,
            [key]: {
              error:
                error instanceof Error
                  ? error.message
                  : "Payment timing could not be loaded.",
            },
          }));
      });
    return () => controller.abort();
  }, [key, type, endpoint]);
  // Limit background work to the next two cards. A revision/status update uses
  // a new cache key, so processing actions always refresh payment timing.
  const prefetchPlan = JSON.stringify(
    eligible.slice(position + 1, position + 3).map((record) => ({
      key: keyFor(record),
      type: record.type,
      endpoint: endpoints[record.type] + "/" + encodeURIComponent(record.id),
    })),
  );
  useEffect(() => {
    const controller = new AbortController();
    const plan = JSON.parse(prefetchPlan) as Array<{
      key: string;
      type: PaymentType;
      endpoint: string;
    }>;
    for (const item of plan) {
      if (loaded.current.has(item.key)) continue;
      void fetchPaymentTiming(item.type, item.endpoint, controller.signal)
        .then((timing) => {
          if (controller.signal.aborted) return;
          loaded.current.set(item.key, timing);
          setTimings((current) => ({ ...current, [item.key]: timing }));
        })
        // A failed prefetch is retried normally when the user opens that card.
        .catch(() => undefined);
    }
    return () => controller.abort();
  }, [prefetchPlan]);
  const timing = timings[key];
  const due = timing?.dueAt ? new Date(timing.dueAt) : null;
  const validDue = due && !Number.isNaN(due.getTime()) ? due : null;
  const overdue = validDue ? now > validDue : false;
  const elapsed = timing?.startedAt
    ? elapsedMinutesBetween(timing.startedAt, now)
    : 0;
  const total =
    timing?.startedAt && validDue
      ? elapsedMinutesBetween(timing.startedAt, validDue)
      : 0;
  const remaining = validDue ? elapsedMinutesBetween(now, validDue) : 0;
  const percentage = overdue
    ? 100
    : total > 0
      ? Math.min(100, Math.max(0, (elapsed / total) * 100))
      : 0;
  const label =
    selected?.type === "EXPENSE_CLAIM"
      ? "Next payment run"
      : selected?.type === "TRAVEL_ALLOWANCE"
        ? "Pay by"
        : selected?.type === "CASH_ADVANCE"
          ? "Payment due"
          : "Payment proof due";
  const note =
    selected?.type === "EXPENSE_CLAIM"
      ? "15th and 30th; weekends and public holidays do not shift run dates."
      : selected?.type === "TRAVEL_ALLOWANCE"
        ? "One calendar day before the first travel date, including weekends and public holidays."
        : "Target counted from submission. Approval and processing are required before payment.";
  return (
    <section className={styles.card} aria-label="Personal payment tracker">
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Payment tracker</p>
          <h2>When will I be paid?</h2>
          <p className={styles.subtitle}>
            Your unpaid requests and target payment timing. Use the arrows to
            move between them.
          </p>
        </div>
        {selected && (
          <nav
            className={styles.navigation}
            aria-label="Payment tracker navigation"
          >
            <span aria-live="polite">
              {position + 1} of {eligible.length}
            </span>
            <button
              type="button"
              aria-label="Previous request"
              disabled={position === 0}
              onClick={() => setIndex(position - 1)}
            >
              ‹
            </button>
            <button
              type="button"
              aria-label="Next request"
              disabled={position >= eligible.length - 1}
              onClick={() => setIndex(position + 1)}
            >
              ›
            </button>
          </nav>
        )}
      </header>
      {!selected ? (
        <p className={styles.empty}>
          No unpaid requests to track. Check your action messages and request
          status filters for corrections or reconciliation.
        </p>
      ) : (
        <>
          <div className={styles.grid}>
            <article className={styles.request}>
              <div className={styles.reference}>
                <strong>{selected.reference}</strong>
                <span className={styles.badge}>{selected.statusLabel}</span>
              </div>
              <p>
                {selected.typeLabel}
                {selected.submittedAt
                  ? ` · Submitted ${new Intl.DateTimeFormat("en-MY", { dateStyle: "medium" }).format(new Date(selected.submittedAt))}`
                  : ""}
              </p>
              <p className={styles.requestAmount}>
                <strong>
                  {new Intl.NumberFormat("en-MY", {
                    style: "currency",
                    currency: "MYR",
                  }).format(selected.amount)}
                </strong>
              </p>
              <p className={styles.purpose}>
                <span>Purpose</span> {selected.purpose || selected.typeLabel}
              </p>
              <div className={styles.details}>
                <MyRequestAction
                  key={selected.type + selected.id}
                  record={{
                    id: selected.id,
                    type:
                      selected.type === "EXPENSE_CLAIM"
                        ? "CLAIM"
                        : selected.type,
                    reference: selected.reference,
                    purpose: selected.purpose,
                    amount: selected.amount,
                    href: selected.href,
                    draft: false,
                  }}
                  label="View details →"
                  organizationId="beta-arus-org"
                  requesterId={accountId}
                  onDraftDeleted={() => undefined}
                />
              </div>
            </article>
            <article
              className={styles.deadline}
              data-overdue={overdue}
              aria-busy={!timing}
            >
              {!timing ? (
                <div
                  className={styles.skeleton}
                  role="status"
                  aria-live="polite"
                >
                  <span className={styles.srOnly}>Loading payment timing…</span>
                  <div className={styles.skeletonHeader} aria-hidden="true">
                    <span className={styles.skeletonIcon} />
                    <div className={styles.skeletonHeading}>
                      <span />
                      <span />
                    </div>
                    <span className={styles.skeletonBadge} />
                  </div>
                  <div className={styles.skeletonBar} aria-hidden="true" />
                  <div className={styles.skeletonLines} aria-hidden="true">
                    <span />
                    <span />
                  </div>
                </div>
              ) : timing.error ? (
                <>
                  <p role="alert">{timing.error}</p>
                  <button
                    type="button"
                    onClick={() => setRevision((value) => value + 1)}
                  >
                    Retry
                  </button>
                </>
              ) : (
                <>
                  <div className={styles.deadlineHeader}>
                    <i aria-hidden="true">
                      <svg
                        width="22"
                        height="22"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                      >
                        <circle cx="12" cy="12" r="9" />
                        <path d="M12 7v5l3 2" />
                      </svg>
                    </i>
                    <div>
                      <small>{label}</small>
                      <strong>
                        {validDue
                          ? new Intl.DateTimeFormat("en-MY", {
                            weekday: "short",
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                            hour12: false,
                            timeZone: "Asia/Kuala_Lumpur",
                          }).format(validDue)
                          : "Target unavailable"}
                      </strong>
                    </div>
                    <span className={styles.health} data-overdue={overdue}>
                      {validDue
                        ? overdue
                          ? "Overdue"
                          : "On track"
                        : "Pending"}
                    </span>
                  </div>
                  <div
                    className={styles.track}
                    role="progressbar"
                    aria-label="Time toward payment target"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(percentage)}
                  >
                    <span style={{ width: percentage + "%" }} />
                  </div>
                  <p className={styles.duration}>
                    {overdue
                      ? "Payment target has passed."
                      : validDue
                        ? formatElapsedDuration(remaining) + " left."
                        : "Open details to review the request."}
                  </p>
                  <p className={styles.note}>{note}</p>
                </>
              )}
            </article>
          </div>
          {eligible.length > 1 && eligible.length <= 12 && (
            <div className={styles.dots} aria-label="Choose request">
              {eligible.map((record, dot) => (
                <button
                  key={record.type + record.id}
                  type="button"
                  aria-label={"Show " + record.reference}
                  aria-current={dot === position ? "true" : undefined}
                  onClick={() => setIndex(dot)}
                />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
