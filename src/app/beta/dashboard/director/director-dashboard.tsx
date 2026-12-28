"use client";
import Link from "next/link";
import { ApprovalResultBanner, type ApprovalResult } from "@/features/payment-request/components/shared/approval-result-banner";
import { isProjectManagerAccount } from "@/features/administration/admin-settings";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  directorAttention,
  directorCanReview,
  directorAwaitingBankDecision,
  directorRecordGroup,
  fetchDirectorDashboard,
  type DirectorDashboardRecord,
} from "@/data/dashboard/director-dashboard-api";
import type { BetaAccount } from "@/lib/auth/beta-accounts";
import { ManagerDashboardMyRequest } from "../manager/manager-dashboard-my-request";
import styles from "../manager/manager-dashboard.module.css";
import shared from "../staff/staff-dashboard.module.css";
import directorStyles from "./director-dashboard.module.css";
import {
  DirectorDashboardOrgOverview,
  DirectorOverviewTable,
  directorAttentionLabels,
} from "./director-dashboard-org-overview";

import {
  fetchPaymentVoucher,
  approvePaymentVoucher,
  rejectPaymentVoucher,
} from "@/data/payment-vouchers/payment-voucher-api";
import {
  fetchInvoicePayment,
  reviewInvoicePaymentByDirector,
  returnInvoicePaymentByDirector,
} from "@/data/payment-requests/invoice-payment/api";
import {
  fetchCashAdvance,
  approveCashAdvanceByDirector,
  returnCashAdvanceByDirector,
} from "@/data/payment-requests/cash-advance/cash-advance-api";
import {
  fetchPettyCashRequest,
  approvePettyCashByDirector,
  returnPettyCashByDirector,
} from "@/data/payment-requests/petty-cash/api";
import {
  fetchTravelAllowance,
  approveTravelAllowanceByDirector,
  returnTravelAllowanceByDirector,
} from "@/data/payment-requests/travel-allowance/api";
import { useUserSignature } from "@/features/signatures/hooks/use-user-signature";
import {
  notifyFinanceInvoicePaymentApprovedByDirector,
  notifyStaffInvoicePaymentReturned,
} from "@/features/payment-request/notifications/invoice-payment-notifications";
import {
  notifyCashAdvanceDirectorApproved,
  notifyCashAdvanceReturned,
} from "@/features/payment-request/notifications/cash-advance-notifications";
import {
  notifyTravelAllowanceDirectorApproved,
  notifyTravelAllowanceReturned,
} from "@/features/payment-request/notifications/travel-allowance-notifications";
import type { PaymentVoucherRecord } from "@/domain/payment-vouchers/types";
import type { InvoicePaymentRequestRecord } from "@/domain/payment-requests/invoice-payment/types";
import type { CashAdvanceRecord } from "@/domain/payment-requests/cash-advance/types";
import type { PettyCashRecord } from "@/domain/payment-requests/petty-cash/types";
import type { TravelAllowanceRecord } from "@/domain/payment-requests/travel-allowance/types";
const SharedPV = lazy(() =>
  import("@/features/payment-voucher/components/shared/payment-voucher-review-modal").then(
    (module) => ({ default: module.PaymentVoucherReviewModal }),
  ),
);
const SharedINV = lazy(() =>
  import("@/features/payment-request/components/invoice-payment/shared/invoice-payment-review-modal").then(
    (module) => ({ default: module.InvoicePaymentReviewModal }),
  ),
);
const SharedCA = lazy(() =>
  import("@/features/payment-request/components/cash-advance/shared/cash-advance-review-modal").then(
    (module) => ({ default: module.CashAdvanceReviewModal }),
  ),
);
const SharedPC = lazy(() =>
  import("@/features/payment-request/components/petty-cash/shared/petty-cash-review-modal").then(
    (module) => ({ default: module.PettyCashReviewModal }),
  ),
);
const SharedTA = lazy(() =>
  import("@/features/payment-request/components/travel-allowance/director/travel-allowance-director-review").then(
    (module) => ({ default: module.TravelAllowanceReviewModal }),
  ),
);
import { fetchClaimRequest } from "@/data/payment-requests/claims/api";
import type { ClaimRecord } from "@/domain/payment-requests/claims/types";
const SharedCL = lazy(() =>
  import("@/features/payment-request/components/claims/director/claim-director-review").then(
    (module) => ({ default: module.ClaimDirectorReviewModal }),
  ),
);
type ReviewData =
  | { type: "PAYMENT_VOUCHER"; data: PaymentVoucherRecord }
  | { type: "INVOICE_PAYMENT"; data: InvoicePaymentRequestRecord }
  | { type: "CASH_ADVANCE"; data: CashAdvanceRecord }
  | { type: "PETTY_CASH"; data: PettyCashRecord }
  | { type: "TRAVEL_ALLOWANCE"; data: TravelAllowanceRecord }
  | { type: "EXPENSE_CLAIM"; data: ClaimRecord };
async function loadReview(
  record: DirectorDashboardRecord,
): Promise<ReviewData> {
  switch (record.type) {
    case "PAYMENT_VOUCHER": {
      const data = await fetchPaymentVoucher(record.id);
      if (!data) throw new Error("Payment Voucher not found.");
      return { type: record.type, data };
    }
    case "INVOICE_PAYMENT":
      return { type: record.type, data: await fetchInvoicePayment(record.id) };
    case "CASH_ADVANCE":
      return { type: record.type, data: await fetchCashAdvance(record.id) };
    case "PETTY_CASH":
      return {
        type: record.type,
        data: await fetchPettyCashRequest(record.id),
      };
    case "TRAVEL_ALLOWANCE":
      return { type: record.type, data: await fetchTravelAllowance(record.id) };
    case "EXPENSE_CLAIM":
      return { type: record.type, data: await fetchClaimRequest(record.id) };
  }
}

const allCreateOptions = [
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
type Filter = "PENDING" | "REJECTED" | "COMPLETED";
const stats: Record<
  Filter,
  { label: string; description: string; icon: string }
> = {
  PENDING: {
    label: "Pending approval",
    description: "Waiting for your decision",
    icon: "in-progress-clock-icon.png",
  },
  REJECTED: {
    label: "Rejected",
    description: "Closed with a reason · requester submits a new form",
    icon: "rejected-inactive-shield-white.png",
  },
  COMPLETED: {
    label: "Completed",
    description: "Paid or fully closed",
    icon: "completed-check-icon.png",
  },
};
function ReviewState({
  label,
  error,
  onClose,
}: {
  label: string;
  error?: string;
  onClose: () => void;
}) {
  return (
    <div className={directorStyles.reviewLoadingBackdrop} role="presentation">
      <section
        className={directorStyles.reviewLoading}
        role="dialog"
        aria-modal="true"
        aria-label={error ? label + " unavailable" : "Loading " + label}
        aria-busy={!error}
      >
        <button
          type="button"
          className={directorStyles.reviewStateClose}
          aria-label="Close review"
          onClick={onClose}
        >
          ×
        </button>
        <div
          className={directorStyles.reviewStateContent}
          role={error ? "alert" : "status"}
          aria-live="polite"
        >
          {!error && (
            <span className={directorStyles.reviewSpinner} aria-hidden="true" />
          )}
          <h2>{error ? label + " unavailable" : "Loading " + label}</h2>
          <p>{error || "Reading the " + label + " record…"}</p>
        </div>
      </section>
    </div>
  );
}
function ReviewOverlay({
  record,
  account,
  onClose,
  index,
  count,
  onPrevious,
  onNext,
  readOnly = false,
  onDecided,
}: {
  record: DirectorDashboardRecord;
  account: BetaAccount;
  onClose: () => void;
  index: number;
  count: number;
  onPrevious: () => void;
  onNext: () => void;
  readOnly?: boolean;
  onDecided: (message: ApprovalResult) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState<ReviewData | null>(null),
    [error, setError] = useState(""),
    [saving, setSaving] = useState(false),
    [rejectOpen, setRejectOpen] = useState(false),
    [reason, setReason] = useState("");
  const { signature } = useUserSignature(account.id);
  useEffect(() => {
    let active = true,
      busy = false,
      lastStatus = "";
    async function refresh() {
      if (busy) return;
      busy = true;
      try {
        const data = await loadReview(record);
        if (active) {
          setLoaded(data);
          setError("");
          if (lastStatus && lastStatus !== data.data.status)
            window.dispatchEvent(new Event("estuary:finance-queue-changed"));
          lastStatus = data.data.status;
        }
      } catch (error) {
        if (active)
          setError(
            error instanceof Error
              ? error.message
              : "Could not refresh request.",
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
  }, [record]);
  useEffect(() => {
    const focused = document.activeElement as HTMLElement | null,
      overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      focused?.focus();
    };
  }, []);
  const hasLoaded = Boolean(loaded);
  useEffect(() => {
    const timer = window.setTimeout(
      () =>
        root.current
          ?.querySelector<HTMLElement>(
            "button:not(:disabled),a[href],input:not(:disabled),textarea",
          )
          ?.focus(),
      0,
    );
    return () => window.clearTimeout(timer);
  }, [hasLoaded]);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (!saving) onClose();
      }
      if (event.key === "Tab") {
        const nodes = [
          ...(root.current?.querySelectorAll<HTMLElement>(
            'button:not(:disabled),a[href],input:not(:disabled),textarea:not(:disabled),[tabindex="0"]',
          ) ?? []),
        ].filter((node) => node.getClientRects().length);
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
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [saving, onClose]);
  const assigned =
    loaded?.type === "PAYMENT_VOUCHER"
      ? loaded.data.directorId
      : loaded?.type === "TRAVEL_ALLOWANCE"
        ? loaded.data.projectDirectorId
        : loaded?.data.directorApproverId;
  const actionable = Boolean(
    !readOnly &&
    loaded &&
    loaded.type !== "EXPENSE_CLAIM" &&
    directorCanReview(record, account.id) &&
    assigned === account.id &&
    ["PENDING_DIRECTOR_APPROVAL", "PENDING_DIRECTOR_REVIEW"].includes(
      loaded.data.status,
    ),
  );
  async function decide(approve: boolean) {
    if (!loaded || !actionable || saving) return;
    if (!approve && !reason.trim()) {
      setError("Enter a reason before returning/rejecting.");
      return;
    }
    if (
      approve &&
      ["PAYMENT_VOUCHER", "CASH_ADVANCE"].includes(loaded.type) &&
      !signature
    ) {
      setError(
        "Upload your signature in Settings before approving this request.",
      );
      return;
    }
    setSaving(true);
    setError("");
    try {
      const id = record.id,
        actor = account.id,
        remarks = reason.trim();
      switch (loaded.type) {
        case "EXPENSE_CLAIM":
          throw new Error(
            "Record Claim bank decisions using the payment-list buttons in Slack.",
          );
        case "PAYMENT_VOUCHER":
          if (approve) await approvePaymentVoucher(id, actor, signature!.id);
          else await rejectPaymentVoucher(id, actor, remarks);
          break;
        case "INVOICE_PAYMENT":
          if (approve) {
            const updated = await reviewInvoicePaymentByDirector(id, actor);
            notifyFinanceInvoicePaymentApprovedByDirector(updated, account);
          } else {
            const updated = await returnInvoicePaymentByDirector(
              id,
              actor,
              remarks,
            );
            notifyStaffInvoicePaymentReturned(updated, account, "Director");
          }
          break;
        case "CASH_ADVANCE":
          if (approve) {
            const updated = await approveCashAdvanceByDirector(
              id,
              actor,
              signature!.id,
            );
            notifyCashAdvanceDirectorApproved(updated, account);
          } else {
            const updated = await returnCashAdvanceByDirector(
              id,
              actor,
              remarks,
            );
            notifyCashAdvanceReturned(updated, account, "Director");
          }
          break;
        case "PETTY_CASH":
          if (approve) await approvePettyCashByDirector(id, actor);
          else await returnPettyCashByDirector(id, actor, remarks);
          break;
        case "TRAVEL_ALLOWANCE":
          if (approve) {
            const updated = await approveTravelAllowanceByDirector(id, actor);
            notifyTravelAllowanceDirectorApproved(updated, account);
          } else {
            const updated = await returnTravelAllowanceByDirector(
              id,
              actor,
              remarks,
            );
            notifyTravelAllowanceReturned(updated, account, "Director");
          }
          break;
      }
      onDecided({
        tone: approve ? "success" : "error",
        title: record.reference + (approve ? " approved." : " rejected."),
        detail: `RM ${record.amount.toFixed(2)}. ` + (approve
          ? "The decision was saved. The request continues to its next workflow stage."
          : "The request is closed. The requester must submit a new form if payment is still needed."),
      });
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Decision could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  }
  const common = {
    mode: "director" as const,
    position: index + 1 + " of " + count,
    readOnly: !actionable,
    saving,
    error,
    signatureUrl: signature?.imageUrl,
    rejectOpen,
    rejectReason: reason,
    previousDisabled: saving || index === 0,
    nextDisabled: saving || index === count - 1,
    onClose: () => {
      if (!saving) onClose();
    },
    onPrevious: () => {
      if (!saving) onPrevious();
    },
    onNext: () => {
      if (!saving) onNext();
    },
    onApprove: () => void decide(true),
    onMarkSeen: () => void decide(true),
    onOpenReject: () => setRejectOpen(true),
    onCancelReject: () => {
      setRejectOpen(false);
      setReason("");
    },
    onRejectReasonChange: setReason,
    onReject: () => void decide(false),
  };
  return createPortal(
    <div ref={root}>
      <Suspense
        fallback={
          <ReviewState
            label={record.type === "EXPENSE_CLAIM" ? "Claim" : record.typeLabel}
            onClose={onClose}
          />
        }
      >
        {!loaded ? (
          <ReviewState
            label={record.type === "EXPENSE_CLAIM" ? "Claim" : record.typeLabel}
            error={error}
            onClose={onClose}
          />
        ) : loaded.type === "PAYMENT_VOUCHER" ? (
          <SharedPV {...common} voucher={loaded.data} documents={[]} />
        ) : loaded.type === "INVOICE_PAYMENT" ? (
          <SharedINV {...common} record={loaded.data} />
        ) : loaded.type === "CASH_ADVANCE" ? (
          <SharedCA {...common} record={loaded.data} />
        ) : loaded.type === "PETTY_CASH" ? (
          <SharedPC {...common} record={loaded.data} />
        ) : loaded.type === "TRAVEL_ALLOWANCE" ? (
          <SharedTA {...common} record={loaded.data} />
        ) : (
          <SharedCL {...common} userId={account.id} record={loaded.data} />
        )}
      </Suspense>
    </div>,
    document.body,
  );
}
export function DirectorDashboard({ account }: { account: BetaAccount }) {
  const createOptions = allCreateOptions.filter(
    (option) =>
      option.type !== "TRAVEL_ALLOWANCE" || isProjectManagerAccount(account),
  );

  const [tab, setTab] = useState<"APPROVALS" | "MINE">("APPROVALS"),
    [insights, setInsights] = useState(false),
    [filter, setFilter] = useState<Filter | null>(null);
  const [records, setRecords] = useState<DirectorDashboardRecord[]>([]),
    [org, setOrg] = useState<DirectorDashboardRecord[]>([]),
    [loadedAccount, setLoadedAccount] = useState(""),
    [warning, setWarning] = useState("");
  const [decisionMessage, setDecisionMessage] = useState<ApprovalResult | null>(null);
  const [reviewReadOnly, setReviewReadOnly] = useState(false);
  const [now, setNow] = useState(() => new Date()),
    [paymentMenuOpen, setPaymentMenuOpen] = useState(false),
    [reviewQueue, setReviewQueue] = useState<DirectorDashboardRecord[]>([]),
    [reviewIndex, setReviewIndex] = useState(0);
  const review = reviewQueue[reviewIndex];
  useEffect(() => {
    let active = true,
      inFlight = false,
      hasLoaded = false;
    async function refresh() {
      if (inFlight) return;
      inFlight = true;
      try {
        const result = await fetchDirectorDashboard(account);
        if (active) {
          setRecords(result.records);
          setOrg(result.organizationRecords);
          setWarning("");
          hasLoaded = true;
        }
      } catch {
        if (active) {
          if (!hasLoaded) {
            setRecords([]);
            setOrg([]);
          }
          setWarning(
            "Director records could not be refreshed. Counts may be out of date.",
          );
        }
      } finally {
        inFlight = false;
        if (active) setLoadedAccount(account.id);
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 30000),
      clock = window.setInterval(() => setNow(new Date()), 60000);
    window.addEventListener("focus", refresh);
    window.addEventListener("estuary:finance-queue-changed", refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.clearInterval(clock);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("estuary:finance-queue-changed", refresh);
    };
  }, [account]);
  const eligible = (record: DirectorDashboardRecord) =>
    !["DRAFT", "CANCELLED", "CANCELED", "INACTIVE"].includes(record.status);
  const visible = loadedAccount === account.id ? records.filter(eligible) : [],
    organization = loadedAccount === account.id ? org.filter(eligible) : [];
  const mine = visible.filter((record) => record.requesterId === account.id),
    team = visible.filter((record) => record.requesterId !== account.id);
  const counts = {
    PENDING: team.filter(
      (record) =>
        directorCanReview(record, account.id) ||
        directorAwaitingBankDecision(record, account.id),
    ).length,
    REJECTED: team.filter(
      (record) => directorRecordGroup(record) === "REJECTED",
    ).length,
    COMPLETED: team.filter(
      (record) => directorRecordGroup(record) === "COMPLETED",
    ).length,
  };
  const lastUsedType = [...mine].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  )[0]?.type,
    recentOption = createOptions.find((option) => option.type === lastUsedType);
  const closeReview = () => {
    setReviewQueue([]);
    setReviewIndex(0);
    window.dispatchEvent(new Event("estuary:finance-queue-changed"));
  };
  if (loadedAccount !== account.id)
    return <div className={styles.loading}>Loading Director workspace…</div>;
  return (
    <main className={shared.dashboard}>
      {insights ? (
        <>
          <section className={shared.hero}>
            <div>
              <h1>Insights</h1>
              <p className={directorStyles.description}>
                Where the money is going, and what needs attention across every
                team.
              </p>
            </div>
            <button
              className={shared.clearFilter}
              type="button"
              onClick={() => setInsights(false)}
            >
              ← Back to overview
            </button>
          </section>
          {warning && (
            <p className={shared.warning} role="alert">
              {warning}
            </p>
          )}
          <DirectorDashboardOrgOverview
            account={account}
            now={now}
            records={organization}
          />
        </>
      ) : (
        <>
          <section className={styles.hero}>
            <div>
              <p>
                {now.getHours() < 12
                  ? "Good morning"
                  : now.getHours() < 18
                    ? "Good afternoon"
                    : "Good evening"}
                , {account.name.split(" ")[0]} ·{" "}
                {new Intl.DateTimeFormat("en-MY", {
                  dateStyle: "medium",
                }).format(now)}
              </p>
              <h1>Director workspace</h1>
              <span>
                Requests waiting for your decision come first. Everything else
                is here to keep an eye on.
              </span>
              <button className={styles.managerGuide} type="button" disabled>
                How it works · step-by-step guide
              </button>
            </div>
            <div className={styles.heroActions}>
              <button
                type="button"
                aria-expanded={paymentMenuOpen}
                onClick={() => setPaymentMenuOpen((open) => !open)}
              >
                ＋ Request a payment
              </button>
              <nav aria-label="Director dashboard view" className={styles.tabs}>
                <button
                  type="button"
                  aria-pressed={tab === "APPROVALS"}
                  onClick={() => setTab("APPROVALS")}
                >
                  Approvals <span>{counts.PENDING}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={tab === "MINE"}
                  onClick={() => setTab("MINE")}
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
            <p className={shared.warning} role="alert">
              {warning}
            </p>
          )}
          {tab === "APPROVALS" ? (
            <>
              <section className={shared.section}>
                <div className={directorStyles.insightCallout}>
                  <div>
                    <h2 className={directorStyles.insightTitle}>
                      <i
                        aria-hidden="true"
                        className={directorStyles.insightIcon}
                      />
                      Organisation insights
                    </h2>
                    <p className={directorStyles.description}>
                      Spending by project, payment types and what needs
                      attention across every team.
                    </p>
                    <div className={directorStyles.insightChips}>
                      {Object.entries(directorAttentionLabels).map(
                        ([key, label]) => (
                          <span key={key}>
                            <strong>
                              {
                                organization.filter(
                                  (record) =>
                                    directorAttention(record, now)[
                                    key as keyof typeof directorAttentionLabels
                                    ],
                                ).length
                              }
                            </strong>{" "}
                            {label}
                          </span>
                        ),
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    className={shared.clearFilter}
                    onClick={() => {
                      setPaymentMenuOpen(false);
                      setInsights(true);
                    }}
                  >
                    View org insights →
                  </button>
                </div>
              </section>
              <section
                className={shared.stats + " " + directorStyles.approvalStats}
                aria-label="Director approval status filters"
              >
                {(Object.keys(stats) as Filter[]).map((key) => (
                  <button
                    type="button"
                    key={key}
                    data-tone={key}
                    aria-pressed={filter === key}
                    onClick={() =>
                      setFilter((current) => (current === key ? null : key))
                    }
                  >
                    <span>
                      {stats[key].label}
                      <i aria-hidden="true">
                        <span
                          className={shared.statIcon}
                          style={{
                            maskImage:
                              "url(/assets/icons/" + stats[key].icon + ")",
                            WebkitMaskImage:
                              "url(/assets/icons/" + stats[key].icon + ")",
                          }}
                        />
                      </i>
                    </span>
                    <strong>{counts[key]}</strong>
                    <small>{stats[key].description}</small>
                    {filter === key && <em>Showing below ↓</em>}
                  </button>
                ))}
              </section>
              <section className={shared.section}>
                <h2>
                  {filter ? stats[filter].label : "All assigned requests"}
                </h2>
                <p className={directorStyles.description}>
                  {filter === "REJECTED"
                    ? "Rejected requests are closed. If payment is still needed, the requester submits a new form."
                    : "Review requests assigned to you. Other records are available to view."}
                </p>
                {filter === "REJECTED" && (
                  <p className={shared.rejectedNotice}>
                    Rejected requests can’t be amended. The requester submits a
                    new form with corrected details.
                  </p>
                )}
                {filter && (
                  <button
                    type="button"
                    className={shared.clearFilter}
                    onClick={() => setFilter(null)}
                  >
                    Show all statuses
                  </button>
                )}
                {decisionMessage && (
                  <div className={directorStyles.actionFeedback}>
                    <ApprovalResultBanner result={decisionMessage} variant="inline"
                      onDismiss={() => setDecisionMessage(null)} />
                  </div>
                )}
                <DirectorOverviewTable
                  account={account}
                  now={now}
                  records={team}
                  filterToken={filter || "ALL"}
                  include={(record) =>
                    !filter ||
                    (filter === "PENDING"
                      ? directorCanReview(record, account.id) ||
                      directorAwaitingBankDecision(record, account.id)
                      : directorRecordGroup(record) === filter)
                  }
                  canReview={(record) => directorCanReview(record, account.id)}
                  onView={(record) => {
                    setReviewReadOnly(true);
                    setReviewQueue([record]);
                    setReviewIndex(0);
                  }}
                  onReview={(record) => {
                    setDecisionMessage(null);
                    setReviewReadOnly(false);
                    setReviewQueue([record]);
                    setReviewIndex(0);
                  }}
                  onReviewSelected={(items) => {
                    setDecisionMessage(null);
                    setReviewReadOnly(false);
                    const current = items
                      .map((item) =>
                        team.find(
                          (record) =>
                            record.id === item.id && record.type === item.type,
                        ),
                      )
                      .filter((record): record is DirectorDashboardRecord =>
                        Boolean(
                          record && directorCanReview(record, account.id),
                        ),
                      );
                    setReviewQueue(current);
                    setReviewIndex(0);
                  }}
                />
              </section>
            </>
          ) : (
            <ManagerDashboardMyRequest
              key={account.id}
              account={account}
              records={mine}
            />
          )}
        </>
      )}
      {review && (
        <ReviewOverlay
          key={review.type + review.id}
          account={account}
          readOnly={reviewReadOnly}
          onDecided={(message) => {
            setDecisionMessage(message);
            window.dispatchEvent(new Event("estuary:finance-queue-changed"));
            if (reviewIndex < reviewQueue.length - 1)
              setReviewIndex((index) => index + 1);
            else closeReview();
          }}
          record={review}
          onClose={closeReview}
          index={reviewIndex}
          count={reviewQueue.length}
          onPrevious={() => setReviewIndex((index) => Math.max(0, index - 1))}
          onNext={() =>
            setReviewIndex((index) =>
              Math.min(reviewQueue.length - 1, index + 1),
            )
          }
        />
      )}
    </main>
  );
}
