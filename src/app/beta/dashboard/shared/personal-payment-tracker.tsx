'use client';

import { useEffect, useRef, useState } from 'react';

import { paymentVoucherProofDueAt } from '@/domain/payment-vouchers/payment-timing';
import { MyRequestAction } from '@/features/payment-records/components/shared/my-request-action';
import {
  businessMinutesBetween,
  formatBusinessDuration,
} from '@/features/payment-records/components/shared/payment-progress-duration';

import styles from './personal-payment-tracker.module.css';

type PaymentType =
  | 'PAYMENT_VOUCHER'
  | 'INVOICE_PAYMENT'
  | 'PETTY_CASH'
  | 'CASH_ADVANCE'
  | 'EXPENSE_CLAIM'
  | 'TRAVEL_ALLOWANCE';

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
};

type Timing = {
  holidays?: string[];
  dueAt?: string;
  startedAt?: string;
  paid?: boolean;
  warning?: string;
  error?: string;
};

type PrefetchItem = {
  key: string;
  type: PaymentType;
  endpoint: string;
};

const ENDPOINTS: Record<PaymentType, string> = {
  PAYMENT_VOUCHER: '/api/v1/payment-vouchers',
  INVOICE_PAYMENT: '/api/v1/payment-requests/invoice-payment',
  PETTY_CASH: '/api/v1/payment-requests/petty-cash',
  CASH_ADVANCE: '/api/v1/payment-requests/cash-advance',
  EXPENSE_CLAIM: '/api/v1/payment-requests/claims',
  TRAVEL_ALLOWANCE: '/api/v1/payment-requests/travel-allowance',
};

const EXCLUDED_STATUSES = new Set([
  'DRAFT',
  'COMPLETED',
  'PAID',
  'RECONCILED',
  'CLOSED',
  'ARCHIVED',
  'INACTIVE',
  'REJECTED',
  'PAYMENT_REJECTED',
  'RETURNED_TO_STAFF',
  'RETURNED_TO_CLAIMANT',
  'TRANSACTION_PROOF_UPLOADED',
  'AWAITING_RECIPIENT_SIGNATURE',
  'AWAITING_STAFF_CONFIRMATION',
  'AWAITING_SIGNED_PV_UPLOAD',
  'AWAITING_STAFF_VERIFICATION',
  'AWAITING_SIGNATURE',
]);

const BANK_PAID_TYPES = new Set<PaymentType>(['CASH_ADVANCE', 'TRAVEL_ALLOWANCE', 'EXPENSE_CLAIM']);
const CALENDAR_TYPES = new Set<PaymentType>(['EXPENSE_CLAIM', 'TRAVEL_ALLOWANCE']);

const CURRENCY_FORMATTER = new Intl.NumberFormat('en-MY', {
  style: 'currency',
  currency: 'MYR',
});

const DUE_DATE_FORMATTER = new Intl.DateTimeFormat('en-MY', {
  weekday: 'short',
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'Asia/Kuala_Lumpur',
});

function readStringField(data: Record<string, unknown>, name: string) {
  return typeof data[name] === 'string' ? (data[name] as string) : undefined;
}

function readHolidays(data: Record<string, unknown>) {
  if (!Array.isArray(data.paymentCalendarHolidays)) return [];
  return data.paymentCalendarHolidays.filter((value): value is string => typeof value === 'string');
}

function resolveDueAt(type: PaymentType, data: Record<string, unknown>, startedAt?: string) {
  if (type === 'EXPENSE_CLAIM') {
    return readStringField(data, 'paymentRunAt');
  }
  if (type === 'TRAVEL_ALLOWANCE') {
    const dueDate = readStringField(data, 'paymentDueDate');
    return readStringField(data, 'paymentDueAt') ?? (dueDate ? `${dueDate}T17:00:00+08:00` : undefined);
  }
  const dueField = type === 'CASH_ADVANCE' ? 'paymentDueAt' : 'paymentProofDueAt';
  return readStringField(data, dueField) ?? (startedAt ? paymentVoucherProofDueAt(startedAt) : undefined);
}

function timingFor(type: PaymentType, data: Record<string, unknown>): Timing {
  const startedAt = readStringField(data, 'submittedAt') ?? readStringField(data, 'createdAt');
  const bankPaid = readStringField(data, 'paymentMadeAt') ?? readStringField(data, 'bankApprovedAt');
  const proofPaid = readStringField(data, 'paymentProofUploadedAt');
  const paid = Boolean(BANK_PAID_TYPES.has(type) ? bankPaid : proofPaid);
  const warning =
    readStringField(data, 'paymentCalendarWarning') ?? readStringField(data, 'paymentRunCalendarWarning');

  return {
    holidays: readHolidays(data),
    startedAt,
    dueAt: resolveDueAt(type, data, startedAt),
    paid,
    warning,
  };
}

async function fetchPaymentTiming(type: PaymentType, endpoint: string, signal: AbortSignal) {
  const response = await fetch(endpoint, { cache: 'no-store', signal });
  const body = (await response.json()) as { data?: Record<string, unknown>; message?: string };
  if (!response.ok || !body.data) {
    throw new Error(body.message ?? 'Payment timing could not be loaded.');
  }
  return timingFor(type, body.data);
}

function dueLabelFor(type?: PaymentType) {
  switch (type) {
    case 'EXPENSE_CLAIM':
      return 'Next payment run';
    case 'TRAVEL_ALLOWANCE':
      return 'Pay by';
    case 'CASH_ADVANCE':
      return 'Payment due';
    default:
      return 'Payment proof due';
  }
}

function noteFor(type?: PaymentType) {
  switch (type) {
    case 'EXPENSE_CLAIM':
      return '15th and 30th; weekends and Kuala Lumpur public holidays move to the next working day.';
    case 'TRAVEL_ALLOWANCE':
      return 'One working day before the first travel date, excluding weekends and Kuala Lumpur public holidays.';
    default:
      return 'Target counted from submission. Approval and processing are required before payment.';
  }
}

function statusBadgeFor(timing: Timing, validDue: Date | null, overdue: boolean) {
  if (timing.warning) return 'Check calendar';
  if (!validDue) return 'Pending';
  return overdue ? 'Overdue' : 'On track';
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
    window.addEventListener('estuary:finance-queue-changed', refresh);
    window.addEventListener('estuary:action-counts-changed', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('estuary:finance-queue-changed', refresh);
      window.removeEventListener('estuary:action-counts-changed', refresh);
    };
  }, []);

  const keyFor = (record: RecordItem) =>
    `${accountId}:${record.type}:${record.id}:${record.updatedAt}:${revision}`;

  const endpointFor = (record: RecordItem) =>
    `${ENDPOINTS[record.type]}/${encodeURIComponent(record.id)}`;

  const isEligible = (record: RecordItem) => {
    if (EXCLUDED_STATUSES.has(record.status) || record.status.includes('RECONCIL')) {
      return false;
    }
    if (BANK_PAID_TYPES.has(record.type) && record.status === 'APPROVED_IN_BANK') {
      return false;
    }
    return !timings[keyFor(record)]?.paid;
  };

  const eligible = records
    .filter(isEligible)
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));

  const position = Math.min(index, Math.max(0, eligible.length - 1));
  const selected = eligible[position];
  const key = selected ? keyFor(selected) : '';
  const type = selected?.type;
  const endpoint = selected ? endpointFor(selected) : '';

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
        if (!controller.signal.aborted) {
          const message =
            error instanceof Error ? error.message : 'Payment timing could not be loaded.';
          setTimings((current) => ({ ...current, [key]: { error: message } }));
        }
      });

    return () => controller.abort();
  }, [key, type, endpoint]);

  // Limit background work to the next two cards. A revision/status update uses
  // a new cache key, so processing actions always refresh payment timing.
  const prefetchPlan = JSON.stringify(
    eligible.slice(position + 1, position + 3).map((record) => ({
      key: keyFor(record),
      type: record.type,
      endpoint: endpointFor(record),
    })),
  );

  useEffect(() => {
    const controller = new AbortController();
    const plan = JSON.parse(prefetchPlan) as PrefetchItem[];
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

  const calendar = type && CALENDAR_TYPES.has(type) ? { holidays: timing?.holidays ?? [] } : {};
  const elapsed = timing?.startedAt ? businessMinutesBetween(timing.startedAt, now, calendar) : 0;
  const total =
    timing?.startedAt && validDue ? businessMinutesBetween(timing.startedAt, validDue, calendar) : 0;
  const remaining = validDue ? businessMinutesBetween(now, validDue, calendar) : 0;
  const percentage = overdue ? 100 : total > 0 ? Math.min(100, Math.max(0, (elapsed / total) * 100)) : 0;

  return (
    <section className={styles.card} aria-label="Personal payment tracker">
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Payment tracker</p>
          <h2>When will I be paid?</h2>
          <p className={styles.subtitle}>
            Your unpaid requests and target payment timing. Use the arrows to move between them.
          </p>
        </div>
        {selected && (
          <nav className={styles.navigation} aria-label="Payment tracker navigation">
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
          No unpaid requests to track. Corrections and reconciliation remain in Needs your action below.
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
                {selected.typeLabel} · <strong>{CURRENCY_FORMATTER.format(selected.amount)}</strong>
              </p>
              <p>{selected.purpose || selected.typeLabel}</p>
              <div className={styles.details}>
                <MyRequestAction
                  key={selected.type + selected.id}
                  record={{
                    id: selected.id,
                    type: selected.type === 'EXPENSE_CLAIM' ? 'CLAIM' : selected.type,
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

            <article className={styles.deadline} data-overdue={overdue} aria-busy={!timing}>
              {!timing ? (
                <div className={styles.skeleton} role="status" aria-live="polite">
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
                  <button type="button" onClick={() => setRevision((value) => value + 1)}>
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
                      <small>{dueLabelFor(selected.type)}</small>
                      <strong>
                        {validDue ? DUE_DATE_FORMATTER.format(validDue) : 'Target unavailable'}
                      </strong>
                    </div>
                    <span className={styles.health} data-overdue={overdue}>
                      {statusBadgeFor(timing, validDue, overdue)}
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
                    <span style={{ width: `${percentage}%` }} />
                  </div>
                  <p className={styles.duration}>
                    {overdue
                      ? 'Payment target has passed.'
                      : validDue
                        ? `${formatBusinessDuration(remaining)} left.`
                        : 'Open details to review the request.'}
                  </p>
                  <p className={styles.note}>{timing.warning ?? noteFor(selected.type)}</p>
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
                  aria-label={`Show ${record.reference}`}
                  aria-current={dot === position ? 'true' : undefined}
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