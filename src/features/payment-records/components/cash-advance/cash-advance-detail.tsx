"use client";

import { CashAdvanceReconciliation } from "@/features/payment-request/components/cash-advance/staff/reconciliation/cash-advance-reconciliation";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";

import { CashAdvanceManagerAcknowledgement } from "@/features/payment-request/components/cash-advance/shared/cash-advance-manager-acknowledgement";
import { fetchCashAdvance } from "@/data/payment-requests/cash-advance/cash-advance-api";
import type {
  CashAdvanceRecord,
  CashAdvanceDocument,
} from "@/domain/payment-requests/cash-advance/types";
import {
  getBetaAccount,
  readBetaSession,
  type BetaAccount,
} from "@/lib/auth/beta-accounts";
import { CashAdvanceDetail as CashAdvanceReceipt } from "@/features/payment-request/components/cash-advance/cash-advance-detail";
import { standardPaymentStatusLabel } from "@/domain/payment-requests/standard-payment-status";
import receiptStyles from "@/features/payment-request/components/cash-advance/cash-advance.module.css";
import { PaymentRecordActionCard } from "../shared/payment-record-action-card";

import styles from "./cash-advance-records.module.css";
import completedStyles from "../invoice-payment/invoice-payment-records.module.css";
import detailStateStyles from "../shared/my-request-action.module.css";
import { CashAdvanceProgress } from "@/features/payment-request/components/cash-advance/cash-advance-progress";
import { CashAdvancePdfForms } from "@/features/payment-request/components/cash-advance/cash-advance-pdf-forms";
import {
  elapsedMinutesBetween,
  formatElapsedDuration,
} from "../shared/payment-progress-duration";

function canView(record: CashAdvanceRecord, account: BetaAccount) {
  if (record.managerApproverId === account.id) return true;
  if (record.requesterId === account.id) return true;
  if (account.role === "staff") return record.requesterId === account.id;
  if (account.role === "manager")
    return record.managerApproverId === account.id;
  if (account.role === "director")
    return record.directorApproverId === account.id;
  return account.role === "finance";
}

const money = (value: number) =>
  new Intl.NumberFormat("en-MY", { style: "currency", currency: "MYR" }).format(
    value,
  );
const date = (value?: string) =>
  value
    ? new Date(value).toLocaleDateString("en-MY", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kuala_Lumpur",
      })
    : "Not recorded";
const person = (id?: string) =>
  id ? (getBetaAccount(id)?.name ?? id) : "Not recorded";
function saveDocument(file: CashAdvanceDocument) {
  const link = document.createElement("a");
  link.href = file.dataUrl;
  link.download = file.fileName;
  link.click();
}
function Value({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className={completedStyles.detailSection}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function CashAdvanceDocumentRow({
  file,
  icon = "/assets/icons/document-tile.png",
  onView,
}: {
  file: CashAdvanceDocument;
  icon?: string;
  onView: (file: CashAdvanceDocument) => void;
}) {
  return (
    <div className={completedStyles.completedDocument}>
      <Image src={icon} width={36} height={36} alt="" />
      <div>
        <strong>{file.fileName}</strong>
        <small>{Math.max(1, Math.round(file.size / 1024))} KB</small>
      </div>
      <button type="button" onClick={() => onView(file)}>
        View
      </button>
      <button type="button" onClick={() => saveDocument(file)}>
        Download
      </button>
    </div>
  );
}

export function CompletedCashAdvanceRecordDetails({
  record,
  embedded = false,
  onClose,
}: {
  record: CashAdvanceRecord;
  embedded?: boolean;
  onClose?: () => void;
}) {
  const [preview, setPreview] = useState<CashAdvanceDocument | null>(null);
  const reconciliation =
    record.reconciliation && !record.reconciliation.isDraft
      ? record.reconciliation
      : undefined;
  const spent = reconciliation?.totalSpent;
  const balance =
    spent === undefined
      ? undefined
      : Number((record.totalAmount - spent).toFixed(2));
  const outcome =
    balance === undefined
      ? "Not recorded"
      : balance > 0
        ? "Underspend"
        : balance < 0
          ? "Overspend"
          : "No balance";
  const difference =
    balance === undefined
      ? "Not recorded"
      : balance > 0
        ? money(balance) + " to return"
        : balance < 0
          ? money(-balance) + " owed to staff"
          : money(0);
  const documents: CashAdvanceDocument[] = [];
  for (const file of [
    ...(reconciliation?.expenses.flatMap((expense) =>
      expense.receipt ? [expense.receipt] : [],
    ) ?? []),
    ...(record.supportingDocuments ?? []),
  ])
    if (
      !documents.some(
        (existing) =>
          existing.id === file.id && existing.dataUrl === file.dataUrl,
      )
    )
      documents.push(file);
  const description =
    balance === undefined
      ? "Finance closed this record. Reconciliation details are not available."
      : balance > 0
        ? `Unused balance: ${money(balance)}. ${reconciliation?.balanceReturnProof ? "Balance return proof is recorded." : "Balance return proof is not recorded."}`
        : balance < 0
          ? `Actual spending exceeded the advance by ${money(-balance)}. A separate Finance reimbursement receipt is not recorded.`
          : "Actual spending matches the advance. No balance is due.";
  const start = record.submittedAt ?? record.createdAt;
  const paid = record.paymentMadeAt ?? record.bankApprovedAt;
  const completed = record.completedAt;
  const paymentOnTime =
    paid && record.paymentDueAt
      ? Date.parse(paid) <= Date.parse(record.paymentDueAt)
      : undefined;
  const reconOnTime =
    completed && record.reconciliationDueAt
      ? Date.parse(completed) <= Date.parse(record.reconciliationDueAt)
      : undefined;

  return (
    <main
      className={`${completedStyles.completedPage} ${embedded ? completedStyles.completedEmbedded : ""}`}
    >
      {!embedded && (
        <Link
          className={completedStyles.completedBack}
          href="/beta/payment-records/cash-advances"
        >
          ← Back to Cash Advance records
        </Link>
      )}
      <header className={completedStyles.completedHeader}>
        <span className={`${completedStyles.completedType} ${styles.caType}`}>
          CA
        </span>
        <div>
          <div className={completedStyles.completedTitle}>
            <h1>{record.requestNumber}</h1>
            <span className={styles.reconciledBadge}>Reconciled</span>
          </div>
          <p>
            Cash Advance · {outcome} · {money(record.totalAmount)} · Request
            details and progress
          </p>
        </div>
        {onClose && (
          <button
            className={completedStyles.completedClose}
            type="button"
            aria-label="Close Cash Advance details"
            onClick={onClose}
          >
            ×
          </button>
        )}
      </header>
      <div className={completedStyles.completedBody}>
        <section className={completedStyles.completedBanner}>
          <span className={completedStyles.completedCheck}>
            <Image
              src="/assets/icons/completed-check-white.png"
              alt=""
              width={24}
              height={24}
            />
          </span>
          <div>
            <span>Current next action</span>
            <h2>Cash Advance reconciled and completed</h2>
            <p>{description} The record is closed and locked.</p>
          </div>
          <CashAdvancePdfForms record={record} selector />
        </section>
        <div className={completedStyles.completedLayout}>
          <article className={completedStyles.completedCard}>
            <Section title="Request overview">
              <span className={completedStyles.completedReference}>
                Reference {record.requestNumber}
              </span>
              <dl className={completedStyles.detailGrid}>
                <Value label="Request date" value={date(record.requestDate)} />
                <Value label="Submitted by" value={record.requesterName} />
                <Value label="Department" value={record.requesterDepartment} />
                <Value label="Position" value={record.requesterPosition} />
                <Value label="Project" value={record.projectName} />
                <Value
                  label="Sub-project code"
                  value={record.projectSubCode || "—"}
                />
                <Value label="Contact" value={record.requesterContact} />
                <Value
                  label="Manager (notified)"
                  value={person(record.managerApproverId)}
                />
                <Value
                  label="Manager acknowledgement (optional)"
                  value={
                    record.managerAcknowledgedAt
                      ? `Signed ${date(record.managerAcknowledgedAt)}`
                      : "Not signed · not required"
                  }
                />
                <Value
                  label="Director"
                  value={person(record.directorApproverId)}
                />
                <Value
                  label="Reconcile by"
                  value={date(
                    record.reconciliationDueAt ?? record.reconciliationDueDate,
                  )}
                />
              </dl>
              <div className={completedStyles.completedPurpose}>
                <span>Purpose</span>
                <p>{record.purpose}</p>
                <p>
                  Finance paid the advance first. Requester reconciliation and
                  Finance verification are due within 30 calendar days of
                  payment.
                </p>
              </div>
            </Section>
            <Section title="Payment account">
              <dl className={completedStyles.detailGrid}>
                <Value
                  label="Account holder"
                  value={record.accountHolderName}
                />
                <Value label="Bank" value={record.bankName} />
                <Value
                  label="Account number"
                  value={record.bankAccountNumber}
                />
              </dl>
            </Section>
            <Section title="Planned expenses">
              <div className={styles.completedTableWrap}>
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Description</th>
                      <th>Purpose</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {record.lines.map((line, index) => (
                      <tr key={line.id}>
                        <td>{index + 1}</td>
                        <td>{line.description}</td>
                        <td>{line.purpose}</td>
                        <td>{money(line.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={3}>Advance paid</td>
                      <td>{money(record.totalAmount)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </Section>
            <Section title="Reconciliation">
              <span className={completedStyles.completedPaidBadge}>
                {outcome}
              </span>
              <dl className={completedStyles.detailGrid}>
                <Value
                  label="Actual spent"
                  value={spent === undefined ? "Not recorded" : money(spent)}
                />
                <Value
                  label={
                    balance && balance > 0 ? "Unused balance" : "Difference"
                  }
                  value={difference}
                />
                <Value label="Outcome" value={outcome} />
              </dl>
              {reconciliation && (
                <>
                  <div className={styles.completedTableWrap}>
                    <table className={styles.completedReconciliationTable}>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Supplier</th>
                          <th>Description</th>
                          <th>Account</th>
                          <th>Amount</th>
                          <th>Receipt</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reconciliation.expenses.map((expense) => (
                          <tr key={expense.id}>
                            <td>{date(expense.expenseDate)}</td>
                            <td>{expense.supplier}</td>
                            <td>{expense.description}</td>
                            <td>{expense.accountType}</td>
                            <td>{money(expense.amount)}</td>
                            <td>
                              {expense.receipt ? (
                                <button
                                  type="button"
                                  onClick={() => setPreview(expense.receipt!)}
                                >
                                  {expense.receipt.fileName}
                                </button>
                              ) : (
                                "Not recorded"
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {reconciliation.includesParticipantAllowance && (
                    <div className={styles.completedTableWrap}>
                      <table>
                        <thead>
                          <tr>
                            <th>Participant</th>
                            <th>Activity</th>
                            <th>Date</th>
                            <th>Allowance</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reconciliation.participants.map((participant) => (
                            <tr key={participant.id}>
                              <td>{participant.participantName}</td>
                              <td>{participant.activity}</td>
                              <td>{date(participant.allowanceDate)}</td>
                              <td>{money(participant.amount)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
              {balance !== undefined && balance > 0 && (
                <p className={styles.settlementNote}>
                  {reconciliation?.balanceReturnProof
                    ? `Balance return proof recorded · ${date(reconciliation.balanceReturnDate)} · ${reconciliation.balanceReturnReference || "Reference not recorded"}`
                    : "Balance return evidence is not available."}
                </p>
              )}
              {balance !== undefined && balance < 0 && (
                <p className={styles.settlementNote}>
                  Overspend reimbursement: not recorded. Reconciliation
                  completion alone does not confirm that the difference was
                  paid.
                </p>
              )}
            </Section>
            <Section title="Finance and document record">
              <span className={completedStyles.completedPaidBadge}>
                Paid and reconciled
              </span>
              <dl className={completedStyles.detailGrid}>
                <Value
                  label="Payment made"
                  value={date(paid ?? record.financePaidAt)}
                />
                <Value
                  label="Bank reference"
                  value={record.financePaymentReference || "Not recorded"}
                />
                <Value
                  label="Advance amount"
                  value={money(record.totalAmount)}
                />
                <Value
                  label="Difference"
                  value={
                    balance === undefined
                      ? "Not recorded"
                      : balance < 0
                        ? "Reimbursement not recorded"
                        : balance !== undefined && balance > 0
                          ? reconciliation?.balanceReturnProof
                            ? "Return proof recorded"
                            : "Return proof not recorded"
                          : "No balance"
                  }
                />
                <Value label="Reconciled on" value={date(completed)} />
                <Value
                  label="Verified by"
                  value={person(record.completedById)}
                />
              </dl>
              <div className={completedStyles.completedDocuments}>
                <p className={completedStyles.completedLabel}>
                  Transaction receipt · uploaded by Finance
                </p>
                {record.financeTransactionProof ? (
                  <CashAdvanceDocumentRow
                    onView={setPreview}
                    file={record.financeTransactionProof}
                    icon="/assets/icons/receipt-tile.png"
                  />
                ) : (
                  <p className={completedStyles.completedMissing}>
                    No transaction receipt is available.
                  </p>
                )}
              </div>
              {reconciliation?.balanceReturnProof && (
                <div className={completedStyles.completedDocuments}>
                  <p className={completedStyles.completedLabel}>
                    Balance return proof · uploaded by requester
                  </p>
                  <CashAdvanceDocumentRow
                    onView={setPreview}
                    file={reconciliation.balanceReturnProof}
                    icon="/assets/icons/money-tile.png"
                  />
                </div>
              )}
              {reconciliation?.participantProof && (
                <div className={completedStyles.completedDocuments}>
                  <p className={completedStyles.completedLabel}>
                    Participant-signed allowance form
                  </p>
                  <CashAdvanceDocumentRow
                    onView={setPreview}
                    file={reconciliation.participantProof}
                  />
                </div>
              )}
              {documents.length > 0 && (
                <div className={completedStyles.completedDocuments}>
                  <p className={completedStyles.completedLabel}>
                    Receipts and supporting documents from requester
                  </p>
                  {documents.map((file) => (
                    <CashAdvanceDocumentRow
                      onView={setPreview}
                      key={file.id}
                      file={file}
                      icon={
                        file.mimeType.startsWith("image/")
                          ? "/assets/icons/image-tile.png"
                          : "/assets/icons/document-tile.png"
                      }
                    />
                  ))}
                </div>
              )}
              {preview && (
                <div
                  className={completedStyles.completedPreview}
                  ref={(node) => {
                    if (node)
                      node.scrollIntoView({
                        block: "nearest",
                        behavior: "smooth",
                      });
                  }}
                >
                  <header>
                    <strong>{preview.fileName}</strong>
                    <button type="button" onClick={() => setPreview(null)}>
                      Close preview
                    </button>
                  </header>
                  {preview.mimeType.startsWith("image/") ? (
                    <Image
                      src={preview.dataUrl}
                      alt={preview.fileName}
                      width={1000}
                      height={1200}
                      unoptimized
                    />
                  ) : preview.mimeType === "application/pdf" ? (
                    <iframe src={preview.dataUrl} title={preview.fileName} />
                  ) : (
                    <p>Preview unavailable. Use Download to save the file.</p>
                  )}
                </div>
              )}
            </Section>
          </article>
          <aside className={completedStyles.completedRail}>
            <CashAdvanceProgress
              record={record}
              beforeSummaries={
                <div className={styles.completedTiming}>
                  <div data-late={paymentOnTime === false || undefined}>
                    <span>Payment made in</span>
                    <strong>
                      {paid
                        ? formatElapsedDuration(
                            elapsedMinutesBetween(start, paid),
                          )
                        : "Not recorded"}
                    </strong>
                    <small>
                      Target: 24 elapsed hours ·{" "}
                      {paymentOnTime === undefined
                        ? "Timing unavailable"
                        : paymentOnTime
                          ? "Within target"
                          : "Late"}
                    </small>
                  </div>
                  <div data-late={reconOnTime === false || undefined}>
                    <span>Reconciled in</span>
                    <strong>
                      {paid && completed
                        ? formatElapsedDuration(
                            elapsedMinutesBetween(paid, completed),
                          )
                        : "Not recorded"}
                    </strong>
                    <small>
                      Target: 30 calendar days ·{" "}
                      {reconOnTime === undefined
                        ? "Timing unavailable"
                        : reconOnTime
                          ? "Within target"
                          : "Late"}
                    </small>
                  </div>
                </div>
              }
            />
          </aside>
        </div>
      </div>
    </main>
  );
}

export function CashAdvancePaymentRecordDetail({
  requestId,
  embedded = false,
  onClose,
}: {
  requestId: string;
  embedded?: boolean;
  onClose?: () => void;
}) {
  const [record, setRecord] = useState<CashAdvanceRecord | null>(null);
  const [account] = useState<BetaAccount | null>(() => readBetaSession());
  const [error, setError] = useState(() =>
    account ? "" : "Sign in to view this Cash Advance record.",
  );

  useEffect(() => {
    if (!account) return;
    let cancelled = false;

    fetchCashAdvance(requestId)
      .then((result) => {
        if (!canView(result, account))
          throw new Error(
            "This Cash Advance is not available to your account.",
          );
        if (!cancelled) setRecord(result);
      })
      .catch((caught) => {
        if (!cancelled)
          setError(
            caught instanceof Error
              ? caught.message
              : "Cash Advance could not be loaded.",
          );
      });

    return () => {
      cancelled = true;
    };
  }, [account, requestId]);

  if (error || !account || !record)
    return (
      <main
        className={detailStateStyles.recordState}
        data-loading={!error && account && !record ? true : undefined}
        aria-busy={Boolean(!error && account && !record)}
      >
        {onClose && (
          <button
            className={detailStateStyles.recordStateClose}
            type="button"
            aria-label="Close Cash Advance details"
            onClick={onClose}
          >
            ×
          </button>
        )}
        <div
          className={detailStateStyles.recordStateContent}
          role={!error && account ? "status" : undefined}
        >
          {!error && account && (
            <span
              className={detailStateStyles.recordSpinner}
              aria-hidden="true"
            />
          )}
          <h1>
            {error
              ? "Cash Advance unavailable"
              : !account
                ? "Sign in required"
                : "Loading Cash Advance"}
          </h1>
          <p>
            {error ||
              (!account
                ? "Sign in to view this Cash Advance record."
                : "Reading the payment record…")}
          </p>
        </div>
      </main>
    );
  if (record.status === "COMPLETED")
    return (
      <CompletedCashAdvanceRecordDetails
        record={record}
        embedded={embedded}
        onClose={onClose}
      />
    );

  const needsReconciliation =
    record.status === "PENDING_RECONCILIATION" ||
    (record.status === "RETURNED_TO_STAFF" &&
      record.returnedStage === "RECONCILIATION");
  const needsRequesterAction =
    account.id === record.requesterId && needsReconciliation;
  if (needsRequesterAction) {
    return <CashAdvanceReconciliation record={record} onClose={onClose} />;
  }
  const requesterActionHref = `/beta/payment-requests/cash-advance/${encodeURIComponent(record.requestNumber)}?view=reconciliation`;
  const actionDescription =
    "Complete the Cash Spent Summary and submit the reconciliation to Finance. The original deadline remains unchanged.";
  const actionLabel =
    record.status === "RETURNED_TO_STAFF"
      ? "Continue reconciliation →"
      : "Start reconciliation →";
  const actions = (
    <>
      <CashAdvanceManagerAcknowledgement
        record={record}
        userId={account.id}
        onAcknowledged={setRecord}
      />
      {account.id !== record.managerApproverId &&
        account.id !== record.requesterId && (
          <PaymentRecordActionCard
            account={account}
            requesterId={record.requesterId}
            directorApproverId={record.directorApproverId}
            managerApproverId={record.managerApproverId}
            paymentType="CA"
            reference={record.requestNumber}
            requestId={record.id}
            status={record.status}
          />
        )}
      {needsRequesterAction &&
        (record.status === "RETURNED_TO_STAFF" ? (
          <Link
            className={receiptStyles.returnCorrectionButton}
            href={requesterActionHref}
          >
            {actionLabel}
          </Link>
        ) : (
          <section
            className={`${receiptStyles.sideCard} ${receiptStyles.reconciliationActionCard}`}
          >
            <h3>Action required</h3>
            <p className={receiptStyles.muted}>{actionDescription}</p>
            <Link
              className={receiptStyles.actionLink}
              href={requesterActionHref}
            >
              {actionLabel}
            </Link>
          </section>
        ))}
    </>
  );

  return (
    <main
      className={`${completedStyles.completedPage} ${completedStyles.activeShell} ${embedded ? completedStyles.completedEmbedded : ""}`}
    >
      <header className={completedStyles.completedHeader}>
        <span className={`${completedStyles.completedType} ${styles.caType}`}>
          CA
        </span>
        <div>
          <div className={completedStyles.completedTitle}>
            <h1>{record.requestNumber}</h1>
            <span
              className={`${completedStyles.statusBadge} ${completedStyles.activeStatus}`}
            >
              {standardPaymentStatusLabel(record.status)}
            </span>
          </div>
          <p>
            Cash Advance · {record.requesterName} · {money(record.totalAmount)}{" "}
            · Request details and progress
          </p>
        </div>
        {onClose && (
          <button
            className={completedStyles.completedClose}
            type="button"
            aria-label="Close Cash Advance details"
            onClick={onClose}
          >
            ×
          </button>
        )}
      </header>
      <div
        className={`${completedStyles.completedBody} ${completedStyles.activeReceipt} ${completedStyles.activeContent}`}
      >
        <CashAdvanceReceipt
          embedded
          actions={actions}
          railFooter={<CashAdvanceProgress record={record} />}
          backHref="/beta/payment-records/cash-advances"
          record={record}
        />
      </div>
    </main>
  );
}
