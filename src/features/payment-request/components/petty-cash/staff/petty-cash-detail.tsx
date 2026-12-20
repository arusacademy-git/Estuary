"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";

import { fetchPettyCashRequest } from "@/data/payment-requests/petty-cash/api";
import type {
  PettyCashRecord,
  PettyCashReconciliationReceipt,
} from "@/domain/payment-requests/petty-cash/types";
import {
  getBetaAccount,
  readBetaSession,
  type BetaAccount,
} from "@/lib/auth/beta-accounts";
import { PettyCashStatusBadge } from "../petty-cash-status-badge";
import { PettyCashSupportingDocumentLink, pettyCashSupportingDocumentUrl } from "../shared/petty-cash-supporting-document";
import { PettyCashReconciliationForm } from "./petty-cash-reconciliation";
import { PaymentRecordActionCard } from "@/features/payment-records/components/shared/payment-record-action-card";
import { PaymentProgressTimeline } from "@/features/payment-records/components/shared/payment-progress-timeline";
import {
  elapsedMinutesBetween,
  formatElapsedDuration,
} from "@/features/payment-records/components/shared/payment-progress-duration";
import type {
  PaymentProgressStage,
  PaymentProgressSummary,
} from "@/features/payment-records/components/shared/payment-progress-types";
import styles from "../petty-cash.module.css";
import completedStyles from "@/features/payment-records/components/invoice-payment/invoice-payment-records.module.css";
import detailStateStyles from "@/features/payment-records/components/shared/my-request-action.module.css";
import { paymentVoucherProofDueAt } from "@/domain/payment-vouchers/payment-timing";
import { pettyCashReconciliationDueAt } from "@/domain/payment-requests/petty-cash/policy";

function money(value: number) {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(value);
}
function date(value?: string) {
  if (!value) return "Not recorded";
  const parsed = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-MY");
}
function canView(record: PettyCashRecord, account: BetaAccount) {
  if (record.requesterId === account.id) return true;
  if (account.role === "manager")
    return (
      record.managerApproverId === account.id ||
      record.managerApproverIds?.includes(account.id) ||
      record.financeReviewerId === account.id
    );
  if (account.role === "director")
    return (
      record.directorApproverId === account.id ||
      record.financeReviewerId === account.id
    );
  return account.role === "finance";
}

export function PettyCashDetail({
  requestId,
  showRoleAction = false,
  embedded = false,
  onClose,
}: {
  requestId: string;
  showRoleAction?: boolean;
  embedded?: boolean;
  onClose?: () => void;
}) {
  const [account] = useState<BetaAccount | null>(() => readBetaSession());
  const [record, setRecord] = useState<PettyCashRecord | null>(null);
  const [checked, setChecked] = useState(() => !account);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!account) return;
    let cancelled = false;
    fetchPettyCashRequest(requestId)
      .then((value) => {
        if (!cancelled) setRecord(value);
      })
      .catch((caught) => {
        if (!cancelled)
          setError(
            caught instanceof Error
              ? caught.message
              : "The request could not be loaded.",
          );
      })
      .finally(() => {
        if (!cancelled) setChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, [account, requestId]);
  if (!checked)
    return (
      <State
        onClose={onClose}
        title="Loading Petty Cash request"
        copy="Reading the payment record…"
      />
    );
  if (!account)
    return (
      <State
        title="Sign in required"
        copy="Sign in to view this Petty Cash request."
      />
    );
  if (!record)
    return (
      <State
        title="Petty Cash request not found"
        copy={error || "The request could not be found."}
      />
    );
  if (!canView(record, account))
    return (
      <State
        title="Record access required"
        copy="This Petty Cash request is not available to your account."
      />
    );

  if (["RECONCILED", "PAID"].includes(record.status))
    return (
      <CompletedPettyCashDetails
        record={record}
        embedded={embedded}
        onClose={onClose}
      />
    );

  const manager =
    getBetaAccount(record.managerApproverId)?.name ?? record.managerApproverId;
  const location = record.location === "PENANG" ? "Penang" : "Kuala Lumpur";
  const canCorrect =
    record.status === "RETURNED_TO_STAFF" && record.requesterId === account.id;
  const isRequesterReconciliation =
    record.status === "PENDING_RECONCILIATION" &&
    record.requesterId === account.id;

  if (isRequesterReconciliation) {
    return (
      <main
        className={`${styles.page} ${styles.detailPage} ${styles.reconciliationPage} ${embedded ? styles.embeddedRecord : ""}`}
      >
        {onClose && (
          <button
            className={detailStateStyles.recordStateClose}
            type="button"
            aria-label="Close Petty Cash details"
            onClick={onClose}
          >
            ×
          </button>
        )}
        <div className={styles.backRow}>
          <Link href="/beta/payment-records/petty-cash">
            ← Back to Petty Cash records
          </Link>
        </div>
        <header className={`${styles.detailHero} ${styles.reconciliationHero}`}>
          <div>
            <p>Petty Cash record</p>
            <h1>{record.requestNumber}</h1>
            <span>
              Submitted by {record.requesterName} · {date(record.createdAt)}
            </span>
          </div>
          <div>
            <small>Request total</small>
            <strong>{money(record.totalAmount)}</strong>
            <PettyCashStatusBadge status={record.status} />
          </div>
        </header>

        {record.returnRemarks && (
          <div className={styles.detailReturnNotice}>
            <strong>Reconciliation returned for correction</strong>
            <blockquote>{record.returnRemarks}</blockquote>
          </div>
        )}

        <div className={styles.reconciliationLayout}>
          <PettyCashReconciliationForm
            onSubmitted={setRecord}
            record={record}
            requesterId={account.id}
          />
          <aside className={styles.reconciliationContextCard}>
            <section className={styles.reconciliationContextSection}>
              <h2>Request overview</h2>
              <dl className={styles.reconciliationContextGrid}>
                <Value label="Request date" value={date(record.requestDate)} />
                <Value label="Requester" value={record.requesterName} />
                <Value label="Position" value={record.requesterPosition} />
                <Value label="Manager" value={manager} />
                <Value label="Office fund" value={`${location} Petty Cash`} />
                <Value label="Contact" value={record.requesterContact} />
              </dl>
            </section>

            <section className={styles.reconciliationContextSection}>
              <h2>Planned expenses</h2>
              <PettyCashSupportingDocumentLink record={record} />
              <div className={styles.reconciliationTableWrap}>
                <table className={styles.reconciliationTable}>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Details / purpose</th>
                      <th>Account</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {record.lines.map((line, index) => (
                      <tr key={line.id}>
                        <td>{index + 1}</td>
                        <td>
                          <strong>{line.details}</strong>
                          <small>{line.division} · Sub-project: {line.projectSubCode || "—"}</small>
                        </td>
                        <td>{line.accountType}</td>
                        <td>
                          <strong>{money(line.amount)}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className={styles.reconciliationContextTotal}>
                <span>Total requested</span>
                <strong>{money(record.totalAmount)}</strong>
              </div>
            </section>

            <section className={styles.reconciliationContextSection}>
              <h2>Finance payment</h2>
              <dl className={styles.reconciliationContextGrid}>
                <Value label="Payment date" value={date(record.paymentDate)} />
                <Value
                  label="Reference"
                  value={record.paymentReference || record.requestNumber}
                />
              </dl>
              {record.paymentProofLink && (
                <a
                  className={styles.reconciliationProofLink}
                  href={record.paymentProofLink}
                  rel="noreferrer"
                  target="_blank"
                >
                  Preview payment proof ↗
                </a>
              )}
            </section>

            <Progress record={record} manager={manager} />
          </aside>
        </div>
      </main>
    );
  }

  return (
    <main
      className={`${completedStyles.completedPage} ${completedStyles.activeShell} ${embedded ? completedStyles.completedEmbedded : ""}`}
    >
      <header className={completedStyles.completedHeader}>
        <span
          className={`${completedStyles.completedType} ${styles.completedPcType}`}
        >
          PC
        </span>
        <div>
          <div className={completedStyles.completedTitle}>
            <h1>{record.requestNumber}</h1>
            <PettyCashStatusBadge status={record.status} />
          </div>
          <p>
            Petty Cash · {record.requesterName} · {money(record.totalAmount)} ·
            Request details and progress
          </p>
        </div>
        {onClose && (
          <button
            className={completedStyles.completedClose}
            type="button"
            aria-label="Close Petty Cash details"
            onClick={onClose}
          >
            ×
          </button>
        )}
      </header>
      <div className={completedStyles.completedBody}>
        <div className={completedStyles.activeLayout}>
          <section
            className={`${styles.detailMain} ${completedStyles.activeContent}`}
          >
            <DetailSection title="Request overview">
              <dl className={styles.detailGrid}>
                <Value label="Request date" value={date(record.requestDate)} />
                <Value label="Requester" value={record.requesterName} />
                <Value label="Position" value={record.requesterPosition} />
                <Value label="Office fund" value={`${location} Petty Cash`} />
                <Value label="Manager" value={manager} />
                <Value label="Contact" value={record.requesterContact} />
              </dl>
            </DetailSection>
            {record.supportingDocument && (
              <DetailSection title="Supporting document">
                <PettyCashSupportingDocumentLink record={record} />
              </DetailSection>
            )}
            <DetailSection title="Planned expenses">
              <div className={styles.tableWrap}>
                <table className={styles.dataTable}>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Details / purpose</th>
                      <th>Account</th>
                      <th>Division</th>
                      <th>Estimated amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {record.lines.map((line, index) => (
                      <tr key={line.id}>
                        <td>{index + 1}</td>
                        <td>{line.details}</td>
                        <td>{line.accountType}</td>
                        <td>{line.division}<small>Sub-project: {line.projectSubCode || "—"}</small></td>
                        <td>
                          <strong>{money(line.amount)}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className={styles.detailTotal}>
                <span>Total requested</span>
                <strong>{money(record.totalAmount)}</strong>
              </div>
            </DetailSection>
            {record.notes && (
              <DetailSection title="Notes / purpose">
                <p className={styles.detailCopy}>{record.notes}</p>
              </DetailSection>
            )}
            {record.paymentReference && (
              <DetailSection title="Finance payment">
                <dl className={styles.detailGrid}>
                  <Value
                    label="Payment date"
                    value={date(record.paymentDate)}
                  />
                  <Value label="Reference" value={record.paymentReference} />
                  <div>
                    <dt>Payment proof</dt>
                    <dd>
                      {record.paymentProofLink ? (
                        <a
                          href={record.paymentProofLink}
                          rel="noreferrer"
                          target="_blank"
                        >
                          Preview payment proof
                        </a>
                      ) : (
                        "Not recorded"
                      )}
                    </dd>
                  </div>
                </dl>
              </DetailSection>
            )}
            {record.status === "PENDING_RECONCILIATION" &&
              record.returnRemarks && (
                <div className={styles.detailReturnNotice}>
                  <strong>Reconciliation returned for correction</strong>
                  <blockquote>{record.returnRemarks}</blockquote>
                </div>
              )}
            {record.status === "PENDING_RECONCILIATION" &&
              record.requesterId === account.id && (
                <PettyCashReconciliationForm
                  onSubmitted={setRecord}
                  record={record}
                  requesterId={account.id}
                />
              )}
            {record.reconciliation && (
              <DetailSection title="Reconciliation">
                <dl className={styles.detailGrid}>
                  <Value
                    label="Actual spent"
                    value={money(record.reconciliation.actualSpent)}
                  />
                  <Value
                    label="Returned balance"
                    value={money(record.reconciliation.returnedBalance)}
                  />
                  <Value
                    label="Submitted"
                    value={date(record.reconciliation.submittedAt)}
                  />
                  <Value
                    label="No balance declaration"
                    value={
                      record.reconciliation.noBalanceRemark || "Not applicable"
                    }
                  />
                </dl>
                <div className={styles.reconciliationFiles}>
                  {record.reconciliation.receipts.map((receipt) => (
                    <a
                      href={receipt.dataUrl}
                      key={receipt.id}
                      rel="noreferrer"
                      target="_blank"
                    >
                      {receipt.fileName}
                    </a>
                  ))}
                </div>
                {record.reconciliation.balanceReturnProof && (
                  <p>
                    <a
                      href={record.reconciliation.balanceReturnProof.dataUrl}
                      rel="noreferrer"
                      target="_blank"
                    >
                      Open balance return proof
                    </a>
                  </p>
                )}
              </DetailSection>
            )}
          </section>
          <aside className={styles.detailRail}>
            {showRoleAction && (
              <PaymentRecordActionCard
                account={account}
                directorApproverId={record.directorApproverId}
                managerApproverId={record.managerApproverId}
                paymentType="PC"
                reference={record.requestNumber}
                requestId={record.id}
                status={record.status}
              />
            )}
            {record.status === "RETURNED_TO_STAFF" && record.returnRemarks && (
              <div className={styles.detailReturnNotice}>
                <strong>Action required</strong>
                <small>Manager&apos;s remarks</small>
                <blockquote>{record.returnRemarks}</blockquote>
                <p>
                  Update the requested information and resubmit it to the
                  Manager.
                </p>
                {canCorrect && (
                  <Link
                    href={`/beta/payment-requests/petty-cash/new?amend=${encodeURIComponent(record.id)}`}
                  >
                    Start Corrections →
                  </Link>
                )}
              </div>
            )}
            <Progress record={record} manager={manager} />
          </aside>
        </div>
      </div>
    </main>
  );
}

type PettyCashFile = {
  name: string;
  url: string;
  mime?: string;
  size?: number;
};
function pettyCashFileUrl(value?: string) {
  if (!value) return undefined;
  if (/^data:(?:application\/pdf|image\/(?:png|jpeg));base64,/i.test(value))
    return value;
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}
function receiptFile(file: PettyCashReconciliationReceipt): PettyCashFile {
  return {
    name: file.fileName,
    url: file.dataUrl,
    mime: file.mimeType,
    size: file.size,
  };
}
function linkFile(value: string, name: string): PettyCashFile {
  const mime = value.match(/^data:([^;]+);/)?.[1];
  return {
    name:
      name +
      (mime === "image/png"
        ? ".png"
        : mime === "image/jpeg"
          ? ".jpg"
          : mime === "application/pdf"
            ? ".pdf"
            : ""),
    url: value,
    mime,
  };
}
function savePettyCashFile(file: PettyCashFile) {
  const url = pettyCashFileUrl(file.url);
  if (!url) return;
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.rel = "noreferrer";
  link.target = "_blank";
  link.click();
}
function PettyCashDocumentRow({
  file,
  icon,
  onView,
}: {
  file: PettyCashFile;
  icon: string;
  onView: (file: PettyCashFile) => void;
}) {
  if (!pettyCashFileUrl(file.url))
    return (
      <p className={completedStyles.completedMissing}>
        {file.name} · no valid document link is available.
      </p>
    );
  return (
    <div className={completedStyles.completedDocument}>
      <Image src={icon} alt="" width={36} height={36} />
      <div>
        <strong>{file.name}</strong>
        {file.size !== undefined && (
          <small>{Math.max(1, Math.round(file.size / 1024))} KB</small>
        )}
      </div>
      <button type="button" onClick={() => onView(file)}>
        View
      </button>
      <button type="button" onClick={() => savePettyCashFile(file)}>
        Download
      </button>
    </div>
  );
}
function completedDate(value?: string) {
  if (!value) return "Not recorded";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? "Not recorded"
    : parsed.toLocaleDateString("en-MY", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Kuala_Lumpur",
    });
}
function completedPerson(id?: string) {
  return id ? (getBetaAccount(id)?.name ?? id) : "Not recorded";
}
function CompletedSection({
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

export function CompletedPettyCashDetails({
  record,
  embedded = false,
  onClose,
}: {
  record: PettyCashRecord;
  embedded?: boolean;
  onClose?: () => void;
}) {
  const [preview, setPreview] = useState<PettyCashFile | null>(null);
  const reconciliation = record.reconciliation;
  const balance = reconciliation
    ? Number((record.totalAmount - reconciliation.actualSpent).toFixed(2))
    : undefined;
  const returned =
    balance !== undefined &&
    balance > 0 &&
    Boolean(reconciliation?.balanceReturnProof) &&
    (reconciliation?.returnedBalance ?? 0) >= balance;
  const outcome =
    balance === undefined
      ? "Not recorded"
      : balance === 0
        ? "No balance"
        : balance > 0
          ? "Underspend"
          : "Overspend (legacy record)";
  const office =
    record.location === "PENANG" ? "Penang petty cash" : "KL petty cash";
  const proof =
    record.paymentProofLink && pettyCashFileUrl(record.paymentProofLink)
      ? linkFile(
        record.paymentProofLink,
        record.requestNumber + "-payment-proof",
      )
      : undefined;
  const files = (reconciliation?.receipts ?? []).map(receiptFile);
  if (record.supportingDocument) {
    files.push({
      url: pettyCashSupportingDocumentUrl(record.id),
      name: record.supportingDocument.fileName,
      mime: record.supportingDocument.mimeType,
    });
  }
  for (const line of record.lines) {
    const link = pettyCashFileUrl(line.proofLink);
    if (link && !files.some((file) => file.url === link))
      files.push(linkFile(link, "Receipt-" + line.id));
  }
  const projects =
    [
      ...new Set(record.lines.map((line) => line.division).filter(Boolean)),
    ].join(", ") || "Not recorded";
  const note = !reconciliation
    ? "Finance closed this payment record. Separate reconciliation details are not recorded."
    : balance === 0
      ? "The requester reconciled the spending with no balance due."
      : balance !== undefined && balance > 0
        ? `Unused balance: ${money(balance)}. ${returned ? "Finance verified the recorded balance-return evidence." : "Complete balance-return evidence is not recorded."}`
        : "This legacy reconciliation has spending above the released amount; no additional reimbursement is inferred.";
  return (
    <main
      className={`${completedStyles.completedPage} ${embedded ? completedStyles.completedEmbedded : ""}`}
    >
      {!embedded && (
        <Link
          className={completedStyles.completedBack}
          href="/beta/payment-records/petty-cash"
        >
          ← Back to Petty Cash records
        </Link>
      )}
      <header className={completedStyles.completedHeader}>
        <span
          className={`${completedStyles.completedType} ${styles.completedPcType}`}
        >
          PC
        </span>
        <div>
          <div className={completedStyles.completedTitle}>
            <h1>{record.requestNumber}</h1>
            <span className={styles.completedPcBadge}>Completed</span>
          </div>
          <p>
            Petty Cash · {reconciliation ? outcome : "Paid record"} ·{" "}
            {money(record.totalAmount)} · Request details and progress
          </p>
        </div>
        {onClose && (
          <button
            className={completedStyles.completedClose}
            type="button"
            aria-label="Close Petty Cash details"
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
              width={24}
              height={24}
              alt=""
            />
          </span>
          <div>
            <span>Current next action</span>
            <h2>
              {reconciliation
                ? "Petty Cash reconciled and completed"
                : "Petty Cash paid and completed"}
            </h2>
            <p>{note} The record is closed and locked.</p>
          </div>
          {proof && (
            <button type="button" onClick={() => savePettyCashFile(proof)}>
              Download receipt
            </button>
          )}
        </section>
        <div className={completedStyles.completedLayout}>
          <article className={completedStyles.completedCard}>
            <CompletedSection title="Request overview">
              <span className={completedStyles.completedReference}>
                Reference {record.requestNumber}
              </span>
              <dl className={completedStyles.detailGrid}>
                <Value
                  label="Request date"
                  value={completedDate(record.requestDate)}
                />
                <Value label="Submitted by" value={record.requesterName} />
                <Value label="Position" value={record.requesterPosition} />
                <Value label="Office fund" value={office} />
                <Value label="Project" value={projects} />
                <Value label="Contact" value={record.requesterContact} />
                <Value
                  label="Manager (notified)"
                  value={completedPerson(record.managerApproverId)}
                />
                <Value
                  label="Director"
                  value={completedPerson(record.directorApproverId)}
                />
                <Value
                  label="Reconciliation"
                  value={reconciliation ? outcome : "Not recorded"}
                />
              </dl>
              <div className={completedStyles.completedPurpose}>
                <span>Purpose</span>
                <p>
                  {record.notes ||
                    record.lines.map((line) => line.details).join("; ")}
                </p>
                <p>
                  {reconciliation
                    ? "Finance released cash first; the requester then submitted receipts and balance information."
                    : "Payment information is shown as stored; no separate cash-first or reimbursement type was recorded."}
                </p>
              </div>
            </CompletedSection>
            <CompletedSection title="Requested expenses">
              <div className={styles.completedPcTable}>
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Supplier</th>
                      <th>Description</th>
                      <th>Account / project</th>
                      <th>Amount</th>
                      <th>Receipt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {record.lines.map((line) => (
                      <tr key={line.id}>
                        <td>{completedDate(line.expenseDate)}</td>
                        <td>{line.supplier || "Not recorded"}</td>
                        <td>{line.details}</td>
                        <td>
                          {line.accountType}
                          <small>{line.division} · Sub-project: {line.projectSubCode || "—"}</small>
                        </td>
                        <td>{money(line.amount)}</td>
                        <td>
                          {pettyCashFileUrl(line.proofLink) ? (
                            <button
                              type="button"
                              onClick={() =>
                                setPreview(
                                  linkFile(
                                    line.proofLink,
                                    "Receipt-" + line.id,
                                  ),
                                )
                              }
                            >
                              View receipt
                            </button>
                          ) : (
                            "Not recorded"
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={4}>Amount paid / released</td>
                      <td colSpan={2}>{money(record.totalAmount)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </CompletedSection>
            {reconciliation && (
              <CompletedSection title="Reconciliation">
                <span className={completedStyles.completedPaidBadge}>
                  {returned ? "Balance returned" : outcome}
                </span>
                <dl className={completedStyles.detailGrid}>
                  <Value
                    label="Actual spent"
                    value={money(reconciliation.actualSpent)}
                  />
                  <Value
                    label="Balance returned"
                    value={money(reconciliation.returnedBalance)}
                  />
                  <Value label="Outcome" value={outcome} />
                  <Value
                    label="Submitted on"
                    value={completedDate(reconciliation.submittedAt)}
                  />
                  <Value
                    label="Verified on"
                    value={completedDate(reconciliation.financeVerifiedAt)}
                  />
                  <Value
                    label="Verified by"
                    value={completedPerson(reconciliation.financeVerifiedById)}
                  />
                </dl>
                {balance === 0 && (
                  <div className={completedStyles.completedPurpose}>
                    <span>No-balance declaration</span>
                    <p>{reconciliation.noBalanceRemark || "Not recorded"}</p>
                  </div>
                )}
                {balance !== undefined && balance > 0 && (
                  <div className={completedStyles.completedPurpose}>
                    <span>Balance return</span>
                    <p>
                      Unused balance: {money(balance)} ·{" "}
                      {returned
                        ? "Return evidence recorded"
                        : "Return evidence unavailable or incomplete"}
                    </p>
                    <p>
                      {completedDate(reconciliation.balanceReturnDate)} ·
                      Reference{" "}
                      {reconciliation.balanceReturnReference || "Not recorded"}
                    </p>
                  </div>
                )}
              </CompletedSection>
            )}
            <CompletedSection title="Finance and document record">
              <span className={completedStyles.completedPaidBadge}>
                Paid and closed
              </span>
              <dl className={completedStyles.detailGrid}>
                <Value
                  label="Finance verified"
                  value={completedDate(record.financeVerifiedAt)}
                />
                <Value
                  label="Paid / cash released on"
                  value={completedDate(record.paidAt ?? record.paymentDate)}
                />
                <Value
                  label="Payment reference"
                  value={record.paymentReference || "Not recorded"}
                />
                <Value label="Amount paid" value={money(record.totalAmount)} />
                <Value label="Office fund" value={office} />
                <Value
                  label="Processed / verified by"
                  value={completedPerson(
                    record.paidById ?? record.financeVerifiedById,
                  )}
                />
              </dl>
              <div className={completedStyles.completedDocuments}>
                <p className={completedStyles.completedLabel}>
                  Payment receipt · recorded by Finance
                </p>
                {proof ? (
                  <PettyCashDocumentRow
                    file={proof}
                    icon="/assets/icons/receipt-tile.png"
                    onView={setPreview}
                  />
                ) : (
                  <p className={completedStyles.completedMissing}>
                    No Finance payment receipt is available.
                  </p>
                )}
              </div>
              {reconciliation?.balanceReturnProof && (
                <div className={completedStyles.completedDocuments}>
                  <p className={completedStyles.completedLabel}>
                    Balance return proof · uploaded by requester
                  </p>
                  <PettyCashDocumentRow
                    file={receiptFile(reconciliation.balanceReturnProof)}
                    icon="/assets/icons/money-tile.png"
                    onView={setPreview}
                  />
                </div>
              )}
              {files.length > 0 && (
                <div className={completedStyles.completedDocuments}>
                  <p className={completedStyles.completedLabel}>
                    Receipts from the requester
                  </p>
                  {files.map((file, index) => (
                    <PettyCashDocumentRow
                      key={file.url + index}
                      file={file}
                      icon={
                        file.mime?.startsWith("image/")
                          ? "/assets/icons/image-tile.png"
                          : "/assets/icons/document-tile.png"
                      }
                      onView={setPreview}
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
                    <strong>{preview.name}</strong>
                    <button type="button" onClick={() => setPreview(null)}>
                      Close preview
                    </button>
                  </header>
                  {preview.mime?.startsWith("image/") ||
                    /\.(?:png|jpe?g)(?:[?#].*)?$/i.test(preview.url) ? (
                    <Image
                      src={preview.url}
                      alt={preview.name}
                      width={1000}
                      height={1200}
                      unoptimized
                    />
                  ) : (
                    <iframe src={preview.url} title={preview.name} />
                  )}
                  <p className={completedStyles.completedPreviewNote}>
                    For external providers that block previews, use Download to
                    open or save the document.
                  </p>
                </div>
              )}
            </CompletedSection>
          </article>
          <aside className={completedStyles.completedRail}>
            <CompletedPettyCashProgress record={record} office={office} />
          </aside>
        </div>
      </div>
    </main>
  );
}

function CompletedPettyCashProgress({
  record,
  office,
}: {
  record: PettyCashRecord;
  office: string;
}) {
  const processing = record as PettyCashRecord & {
    financeProcessedAt?: string;
    financeProcessedById?: string;
  };
  const start = record.submittedAt ?? record.createdAt;
  const end = record.reconciliation?.financeVerifiedAt ?? record.updatedAt;
  const proofAt = record.paymentProofUploadedAt;
  const reconciliationAt = record.reconciliation?.submittedAt;
  const proofDue = record.paymentProofDueAt ?? paymentVoucherProofDueAt(start);
  const reconDue =
    record.reconciliationDueAt ??
    (record.paidAt ? pettyCashReconciliationDueAt(record.paidAt) : undefined);
  const paidOnTime = proofAt
    ? Date.parse(proofAt) <= Date.parse(proofDue)
    : undefined;
  const reconOnTime =
    reconciliationAt && reconDue
      ? Date.parse(reconciliationAt) <= Date.parse(reconDue)
      : undefined;
  const stages: PaymentProgressStage[] = [
    {
      id: "submission",
      title: "Petty Cash submitted",
      actorName: record.requesterName,
      actorRole: record.requesterRole,
      state: "complete",
      completedAt: start,
    },
  ];
  if (record.requesterRole === "staff")
    stages.push({
      id: "manager-info",
      title: "Manager notified (for info)",
      actorName: completedPerson(record.managerApproverId),
      actorRole: "Manager",
      informational: true,
      state: record.managerApprovedAt ? "complete" : "pending",
      description: "The request does not wait for Manager acknowledgement.",
      completedAt: record.managerApprovedAt,
    });
  if (["staff", "manager"].includes(record.requesterRole))
    stages.push({
      id: "director",
      title: "Director approval",
      actorName: completedPerson(record.directorApproverId),
      actorRole: "Director",
      state: "complete",
      receivedAt: start,
      completedAt: record.directorApprovedAt,
    });
  if (record.requesterRole === "finance")
    stages.push({
      id: "independent-info",
      title: "Independent preview (for info)",
      actorName: completedPerson(record.financeReviewerId),
      informational: true,
      state: record.requesterReviewedAt ? "complete" : "pending",
      completedAt: record.requesterReviewedAt,
    });
  stages.push({
    id: "finance",
    title: "Finance verification and processing",
    actorName: completedPerson(processing.financeProcessedById),
    actorRole: "Finance",
    state: "complete",
    receivedAt: record.directorApprovedAt ?? start,
    completedAt: processing.financeProcessedAt,
  });
  if (record.bankApprovedAt || record.status === "RECONCILED")
    stages.push({
      id: "bank",
      title: "Director bank approval",
      actorName: completedPerson(
        record.bankApprovedById ?? record.directorApproverId,
      ),
      actorRole: "Director",
      state: "complete",
      receivedAt: processing.financeProcessedAt,
      completedAt: record.bankApprovedAt,
    });
  stages.push({
    id: "proof",
    title: "Payment transaction receipt uploaded",
    actorRole: "Finance",
    state: "complete",
    receivedAt: record.bankApprovedAt,
    completedAt: proofAt,
  });
  if (record.reconciliation)
    stages.push(
      {
        id: "release",
        title: "Cash released for reconciliation",
        actorRole: "Finance",
        state: "complete",
        receivedAt: proofAt,
        completedAt: record.paidAt,
      },
      {
        id: "recon",
        title: "Requester reconciliation",
        actorName: record.requesterName,
        description: "Submitted receipts and unused-balance information.",
        state: "complete",
        receivedAt: record.paidAt,
        completedAt: reconciliationAt,
      },
      {
        id: "verify-recon",
        title: "Finance reconciliation verification",
        actorName: completedPerson(record.reconciliation.financeVerifiedById),
        actorRole: "Finance",
        state: "complete",
        receivedAt: reconciliationAt,
        completedAt: record.reconciliation.financeVerifiedAt,
      },
    );
  stages.push({
    id: "complete",
    title: "Petty Cash completed",
    description: "Closed and locked.",
    state: "complete",
    completedAt: end,
  });
  return (
    <PaymentProgressTimeline
      variant="approval"
      stages={stages}
      summaries={[
        { label: "Current status", value: "Completed", tone: "success" },
        {
          label: "Total lifecycle time",
          value: formatElapsedDuration(elapsedMinutesBetween(start, end)),
          tone: "neutral",
        },
      ]}
      beforeSummaries={
        <div className={styles.completedPcTiming}>
          <div
            data-state={
              paidOnTime === undefined ? "unknown" : paidOnTime ? "ok" : "late"
            }
          >
            <span>Submission to proof</span>
            <strong>
              {proofAt
                ? formatElapsedDuration(elapsedMinutesBetween(start, proofAt))
                : "Not recorded"}
            </strong>
            <small>
              Target: 24 elapsed hours ·{" "}
              {paidOnTime === undefined
                ? "Timing unavailable"
                : paidOnTime
                  ? "Within target"
                  : "Late"}
            </small>
          </div>
          {record.reconciliation ? (
            <div
              data-state={
                reconOnTime === undefined
                  ? "unknown"
                  : reconOnTime
                    ? "ok"
                    : "late"
              }
            >
              <span>Requester reconciled in</span>
              <strong>
                {record.paidAt && reconciliationAt
                  ? formatElapsedDuration(
                    elapsedMinutesBetween(record.paidAt, reconciliationAt),
                  )
                  : "Not recorded"}
              </strong>
              <small>
                Target: 24 elapsed hours after cash release ·{" "}
                {reconOnTime === undefined
                  ? "Timing unavailable"
                  : reconOnTime
                    ? "Within target"
                    : "Late"}
              </small>
            </div>
          ) : (
            <div data-state="unknown">
              <span>Office fund</span>
              <strong>{office}</strong>
              <small>{money(record.totalAmount)}</small>
            </div>
          )}
        </div>
      }
    />
  );
}

function Progress({
  record,
  manager,
}: {
  record: PettyCashRecord;
  manager: string;
}) {
  const requesterRole = record.requesterRole ?? "staff";
  const director =
    getBetaAccount(record.directorApproverId)?.name ?? "Director";
  const finance = record.financeVerifiedById
    ? (getBetaAccount(record.financeVerifiedById)?.name ??
      record.financeVerifiedById)
    : "Finance";
  const reconciliationSubmittedAt = record.reconciliation?.submittedAt;
  const reconciliationCompletedAt = record.reconciliation?.financeVerifiedAt;
  const reconciled = record.status === "RECONCILED";
  const returned = record.status === "RETURNED_TO_STAFF";
  const returnedStage = !returned
    ? null
    : record.returnedById === record.managerApproverId
      ? "manager-review"
      : record.returnedById === record.directorApproverId
        ? "director-review"
        : reconciliationSubmittedAt || record.paidAt
          ? "finance-reconciliation"
          : "finance-processing";
  const proofComplete =
    Boolean(record.paymentProofUploadedAt) ||
    [
      "TRANSACTION_PROOF_UPLOADED",
      "PENDING_RECONCILIATION",
      "PENDING_FINANCE_RECONCILIATION",
      "RECONCILED",
    ].includes(record.status);
  const stages: PaymentProgressStage[] = [
    {
      id: "submission",
      kind: "submission",
      title: "Petty Cash submitted",
      description: "The requester submitted the planned Petty Cash expenses.",
      actorName: record.requesterName,
      actorRole: requesterRole,
      state: "complete",
      receivedAt: record.createdAt,
      completedAt: record.createdAt,
    },
  ];

  if (requesterRole === "staff") {
    stages.push(
      {
        id: "manager-review",
        kind: "approval",
        title: "Manager approval",
        description:
          returnedStage === "manager-review"
            ? "The Manager returned the request for correction."
            : record.managerApprovedAt
              ? "The Manager approved the Petty Cash request."
              : "Waiting for mandatory Manager approval.",
        actorName: manager,
        actorRole: "Manager",
        state:
          returnedStage === "manager-review"
            ? "returned"
            : record.managerApprovedAt
              ? "complete"
              : record.status === "PENDING_MANAGER_APPROVAL"
                ? "current"
                : "pending",
        receivedAt: record.createdAt,
        completedAt:
          returnedStage === "manager-review"
            ? record.returnedAt
            : record.managerApprovedAt,
      },
      {
        id: "director-review",
        kind: "approval",
        title: "Director approval",
        description:
          returnedStage === "director-review"
            ? "The Director returned the request for correction."
            : record.directorApprovedAt
              ? "The Director approved the Petty Cash request."
              : "Director approval begins after Manager approval.",
        actorName: director,
        actorRole: "Director",
        state:
          returnedStage === "director-review"
            ? "returned"
            : record.directorApprovedAt
              ? "complete"
              : record.status === "PENDING_DIRECTOR_APPROVAL"
                ? "current"
                : "pending",
        receivedAt: record.managerApprovedAt,
        completedAt:
          returnedStage === "director-review"
            ? record.returnedAt
            : record.directorApprovedAt,
      },
    );
  } else if (requesterRole === "manager") {
    stages.push({
      id: "director-preview",
      kind: "approval",
      title: "Director preview",
      description: record.directorApprovedAt
        ? "The Director previewed the request."
        : "Informational preview; Finance is not blocked.",
      actorName: director,
      actorRole: "Director",
      informational: true,
      state: record.directorApprovedAt ? "complete" : "pending",
      receivedAt: record.createdAt,
      completedAt: record.directorApprovedAt,
    });
  } else if (requesterRole === "finance") {
    const previewAt =
      record.requesterReviewedAt ??
      (record.financeReviewerRole === "director"
        ? record.directorApprovedAt
        : record.managerApprovedAt);
    stages.push({
      id: "independent-preview",
      kind: "approval",
      title: "Independent preview",
      description: previewAt
        ? "The assigned independent reviewer previewed the request."
        : "Informational independent preview; Finance processing is not blocked.",
      actorName: record.financeReviewerId
        ? getBetaAccount(record.financeReviewerId)?.name
        : undefined,
      actorRole: record.financeReviewerRole,
      informational: true,
      state: previewAt ? "complete" : "pending",
      receivedAt: record.createdAt,
      completedAt: previewAt,
    });
  }

  const approvalEnd =
    requesterRole === "staff" ? record.directorApprovedAt : record.createdAt;
  stages.push(
    {
      id: "finance-processing",
      kind: "payment",
      title: "Finance verification and payment",
      description:
        returnedStage === "finance-processing"
          ? "Finance returned the request for correction."
          : record.paidAt
            ? "Finance verified and released the Petty Cash payment."
            : "Finance verifies the request and releases payment.",
      actorName: finance,
      actorRole: "Finance",
      state:
        returnedStage === "finance-processing"
          ? "returned"
          : record.paidAt
            ? "complete"
            : ["PENDING_FINANCE_REVIEW", "PENDING_FINANCE_PAYMENT"].includes(
              record.status,
            )
              ? "current"
              : "pending",
      receivedAt: approvalEnd,
      actionStartedAt: record.financeVerifiedAt,
      completedAt:
        returnedStage === "finance-processing"
          ? record.returnedAt
          : record.paidAt,
    },
    {
      id: "bank-approval",
      kind: "approval",
      title: "Director bank approval",
      description:
        "The Director confirms bank approval or returns payment to Finance.",
      actorRole: "Director",
      state: record.bankApprovedAt
        ? "complete"
        : record.status === "PAYMENT_PROCESSED"
          ? "current"
          : "pending",
      completedAt: record.bankApprovedAt,
    },
    {
      id: "transaction-proof",
      kind: "payment",
      title: "Payment transaction proof uploaded",
      description: proofComplete
        ? "Finance uploaded the payment transaction proof."
        : "Finance uploads transaction proof after bank approval, within 24 elapsed hours of submission.",
      actorName: finance,
      actorRole: "Finance",
      state: proofComplete
        ? "complete"
        : [
          "FINANCE_VERIFIED",
          "TRANSACTION_PROOF_UPLOADED",
          "APPROVED_IN_BANK",
          "PAID",
        ].includes(record.status)
          ? "current"
          : "pending",
      receivedAt: record.bankApprovedAt,
      completedAt: record.paymentProofUploadedAt,
    },
    {
      id: "reconciliation-submission",
      kind: "reconciliation",
      title: "Requester reconciliation",
      description: reconciliationSubmittedAt
        ? "The requester submitted receipts and balance information."
        : `Submit receipts and unused-balance details within 24 elapsed hours of receiving cash${record.reconciliationDueAt ? `, by ${new Date(record.reconciliationDueAt).toLocaleString("en-MY", { timeZone: "Asia/Kuala_Lumpur" })}` : ""}.`,
      actorName: record.requesterName,
      actorRole: requesterRole,
      state: reconciliationSubmittedAt
        ? "complete"
        : record.status === "PENDING_RECONCILIATION"
          ? "current"
          : "pending",
      receivedAt: record.paidAt,
      completedAt: reconciliationSubmittedAt,
    },
    {
      id: "finance-reconciliation",
      kind: "reconciliation",
      title: "Finance reconciliation review",
      description:
        returnedStage === "finance-reconciliation"
          ? "Finance returned the reconciliation for correction."
          : reconciled
            ? "Finance verified the receipts and returned balance."
            : "Finance reviews the submitted reconciliation evidence.",
      actorName: record.reconciliation?.financeVerifiedById
        ? getBetaAccount(record.reconciliation.financeVerifiedById)?.name
        : undefined,
      actorRole: "Finance",
      state:
        returnedStage === "finance-reconciliation"
          ? "returned"
          : reconciled
            ? "complete"
            : record.status === "PENDING_FINANCE_RECONCILIATION"
              ? "current"
              : "pending",
      receivedAt: reconciliationSubmittedAt,
      completedAt:
        returnedStage === "finance-reconciliation"
          ? record.returnedAt
          : reconciliationCompletedAt,
    },
    {
      id: "completed",
      kind: "completion",
      title: "Reconciled and completed",
      description: reconciled
        ? "The Petty Cash request is reconciled, closed and locked."
        : "The record closes after Finance verifies reconciliation.",
      state: reconciled ? "complete" : "pending",
      receivedAt: reconciliationCompletedAt,
      completedAt: reconciled
        ? (reconciliationCompletedAt ?? record.updatedAt)
        : null,
    },
  );

  if (returned) {
    const returnedIndex = stages.findIndex(
      (stage) => stage.state === "returned",
    );
    stages.splice(returnedIndex >= 0 ? returnedIndex + 1 : 1, 0, {
      id:
        returnedStage === "finance-reconciliation"
          ? "reconciliation-correction"
          : "request-correction",
      kind: "correction",
      title:
        returnedStage === "finance-reconciliation"
          ? "Correct and resubmit reconciliation"
          : "Correct and resubmit request",
      description:
        record.returnRemarks ||
        "Review the return remarks, make the required corrections and resubmit.",
      actorName: record.requesterName,
      actorRole: requesterRole,
      state: "current",
      receivedAt: record.returnedAt,
    });
  }

  const lifecycleEnd =
    reconciliationCompletedAt ?? (reconciled ? record.updatedAt : new Date());
  const summaries: PaymentProgressSummary[] = [
    {
      label: "Current update",
      value: reconciled
        ? "Petty Cash reconciled"
        : returned
          ? "Correction required"
          : record.status.replaceAll("_", " ").toLowerCase(),
      tone: reconciled ? "success" : returned ? "warning" : "active",
    },
    {
      label: reconciled ? "Total lifecycle time" : "Elapsed lifecycle time",
      value: formatElapsedDuration(
        elapsedMinutesBetween(record.createdAt, lifecycleEnd),
      ),
      tone: reconciled ? "success" : "neutral",
    },
  ];
  if (record.paidAt)
    summaries.push({
      label: "Reconciliation period",
      value: formatElapsedDuration(
        elapsedMinutesBetween(record.paidAt, lifecycleEnd),
      ),
      tone: reconciled ? "success" : returned ? "warning" : "neutral",
    });

  return (
    <PaymentProgressTimeline
      deadlines={[
        ...(record.paymentProofDueAt
          ? [
            {
              label: "Transaction proof due",
              dueAt: record.paymentProofDueAt,
              achievedAt: record.paymentProofUploadedAt ?? null,
              startedAt: record.submittedAt ?? record.createdAt,
              targetMinutes: 24 * 60,
            },
          ]
          : []),
        ...(record.reconciliationDueAt
          ? [
            {
              label: "Requester reconciliation due",
              dueAt: record.reconciliationDueAt,
              achievedAt: record.reconciliation?.submittedAt ?? null,
              startedAt: record.paidAt,
              targetMinutes: 24 * 60,
            },
          ]
          : []),
      ]}
      stages={stages}
      summaries={summaries}
    />
  );
}

function DetailSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className={styles.detailSection}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}
function Value({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
function State({
  title,
  copy,
  onClose,
}: {
  title: string;
  copy: string;
  onClose?: () => void;
}) {
  return (
    <main
      className={detailStateStyles.recordState}
      data-loading={title.startsWith("Loading") || undefined}
      aria-busy={title.startsWith("Loading")}
    >
      {onClose && (
        <button
          className={detailStateStyles.recordStateClose}
          type="button"
          aria-label="Close Petty Cash details"
          onClick={onClose}
        >
          ×
        </button>
      )}
      <div
        className={detailStateStyles.recordStateContent}
        role={title.startsWith("Loading") ? "status" : undefined}
      >
        {title.startsWith("Loading") && (
          <span
            className={detailStateStyles.recordSpinner}
            aria-hidden="true"
          />
        )}
        <h1>{title}</h1>
        <p>{copy}</p>
      </div>
      <Link href="/beta/payment-records">Back to Payment Records</Link>
    </main>
  );
}
