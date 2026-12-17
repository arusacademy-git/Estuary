"use client";

import Link from "next/link";
import Image from "next/image";
import c from "../invoice-payment/invoice-payment-records.module.css";
import local from "./claim-records.module.css";
import loading from "../shared/my-request-action.module.css";
import {
  claimLineAmount,
  mileageRate,
} from "@/domain/payment-requests/claims/policy";
import { claimTypeDetails } from "@/domain/payment-requests/claims/types";
import { useEffect, useState } from "react";
import { fetchClaimRequest } from "@/data/payment-requests/claims/api";
import type { ClaimRecord } from "@/domain/payment-requests/claims/types";
import {
  getBetaAccount,
  readBetaSession,
  type BetaAccount,
} from "@/lib/auth/beta-accounts";
import {
  claimDate,
  ClaimReviewDetails,
  ClaimWorkflow,
} from "@/features/payment-request/components/claims/claim-review-shared";
import styles from "@/features/payment-request/components/claims/claims.module.css";
import { standardPaymentStatusLabel } from "@/domain/payment-requests/standard-payment-status";
import { PaymentRecordActionCard } from "../shared/payment-record-action-card";

function visible(record: ClaimRecord, account: BetaAccount) {
  if (account.role === "staff") return record.requesterId === account.id;
  if (account.role === "manager")
    return (
      record.requesterId === account.id ||
      record.managerApproverId === account.id
    );
  if (account.role === "director")
    return (
      record.requesterId === account.id ||
      record.directorApproverId === account.id
    );
  return true;
}
export function ClaimRecordDetail({
  requestId,
  embedded = false,
  onClose,
}: {
  requestId: string;
  embedded?: boolean;
  onClose?: () => void;
}) {
  const [account] = useState<BetaAccount | null>(() => readBetaSession());
  const [record, setRecord] = useState<ClaimRecord | null>(null);
  const [checked, setChecked] = useState(() => !account);
  const [error, setError] = useState(() =>
    account ? "" : "Sign in to view this Claim.",
  );
  useEffect(() => {
    if (!account) return;
    let cancelled = false;
    fetchClaimRequest(requestId)
      .then((value) => {
        if (!visible(value, account))
          throw new Error("You do not have access to this Claim.");
        if (!cancelled) setRecord(value);
      })
      .catch((caught) => {
        if (!cancelled)
          setError(
            caught instanceof Error
              ? caught.message
              : "The Claim could not be loaded.",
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
        title="Loading Claim"
        copy="Reading the Claim record…"
      />
    );
  if (!account || !record)
    return (
      <State
        onClose={onClose}
        title="Claim unavailable"
        copy={error || "The Claim could not be found."}
      />
    );
  if (record.status === "COMPLETED")
    return (
      <CompletedClaimRecordDetails
        record={record}
        userId={account.id}
        embedded={embedded}
        onClose={onClose}
      />
    );
  return (
    <ActiveClaimRecordDetails
      record={record}
      account={account}
      embedded={embedded}
      onClose={onClose}
    />
  );
}
export function ActiveClaimRecordDetails({
  record,
  account,
  embedded = false,
  onClose,
}: {
  record: ClaimRecord;
  account: BetaAccount;
  embedded?: boolean;
  onClose?: () => void;
}) {
  const returnedBy = record.returnedById
    ? (getBetaAccount(record.returnedById)?.name ?? record.returnedById)
    : "Approver";
  const returnedRole =
    record.returnedFromStage === "FINANCE"
      ? "Finance"
      : record.returnedFromStage === "DIRECTOR"
        ? "Director"
        : "Manager";
  return (
    <main
      className={`${c.completedPage} ${embedded ? c.completedEmbedded : ""} ${local.activeRecord}`}
    >
      <ClaimRecordHeader record={record} onClose={onClose} />
      <div className={c.completedBody}>
        <div className={local.activeLayout}>
          <div className={styles.reviewMain}>
            <ClaimReviewDetails record={record} userId={account.id} />
          </div>
          <div className={styles.reviewRail}>
            <PaymentRecordActionCard
              account={account}
              directorApproverId={record.directorApproverId}
              managerApproverId={record.managerApproverId}
              paymentType="CL"
              reference={record.claimNumber}
              requestId={record.id}
              status={record.status}
            />
            {record.status === "RETURNED_TO_CLAIMANT" &&
              record.returnRemarks && (
                <aside className={styles.returnedRecordCard}>
                  <div>
                    <strong>Action required</strong>
                    <span>
                      Returned by {returnedBy}
                      {record.returnedAt
                        ? ` · ${claimDate(record.returnedAt)}`
                        : ""}
                    </span>
                  </div>
                  <small>Changes requested by {returnedRole}</small>
                  <blockquote>{record.returnRemarks}</blockquote>
                  <p>
                    Update the requested Claim information and resubmit it to
                    resume the approval workflow.
                  </p>
                  {record.requesterId === account.id && (
                    <Link
                      href={`/beta/payment-requests/claims/${encodeURIComponent(record.claimNumber)}/edit`}
                    >
                      Start Corrections →
                    </Link>
                  )}
                </aside>
              )}
            {record.status === "DRAFT" && record.requesterId === account.id && (
              <aside className={styles.decisionCard}>
                <p>Draft Claim</p>
                <h2>Continue this form</h2>
                <span>This Draft has not entered the approval workflow.</span>
                <Link
                  className={styles.approveButton}
                  href={`/beta/payment-requests/claims/${encodeURIComponent(record.claimNumber)}/edit`}
                >
                  Continue Draft →
                </Link>
              </aside>
            )}
            <ClaimWorkflow record={record} />
          </div>
        </div>
      </div>
    </main>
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
    <main className={loading.recordState}>
      {onClose && (
        <button
          className={loading.recordStateClose}
          type="button"
          onClick={onClose}
          aria-label="Close Claim details"
        >
          ×
        </button>
      )}
      <div className={loading.recordStateContent} role="status">
        {title.startsWith("Loading") && (
          <span className={loading.recordSpinner} aria-hidden="true" />
        )}
        <h1>{title}</h1>
        <p>{copy}</p>
        {!onClose && (
          <Link href="/beta/payment-records/claims">Back to Claim records</Link>
        )}
      </div>
    </main>
  );
}
const contentByType = {
  EXPENSE: ["Supplier", "Purpose"],
  INTERNET_COMMUTE: ["Provider / operator", "Service / commute purpose"],
  MEDICAL: ["Medical provider", "Medical expense"],
  MILEAGE: ["Route", "Travel purpose"],
  PD: ["Training provider", "Activity / purpose"],
  TECH: ["Vendor", "Equipment / purpose"],
};
function safeUrl(value?: string) {
  if (!value) return undefined;
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}
function DocumentCard({
  name,
  url,
  icon = "document-tile.png",
}: {
  name: string;
  url: string;
  icon?: string;
}) {
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function download() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error();
      const objectUrl = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = name;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      setError("Download unavailable. Use View to open the original document.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={local.documentGroup}>
      <div className={c.completedDocument}>
        <Image src={`/assets/icons/${icon}`} width={36} height={36} alt="" />
        <div>
          <strong>{name}</strong>
          <small>Claim document</small>
        </div>
        <button type="button" onClick={() => setOpen(!open)}>
          {open ? "Hide" : "View"}
        </button>
        <button type="button" disabled={busy} onClick={download}>
          {busy ? "Downloading…" : "Download"}
        </button>
      </div>
      {error && <p role="status">{error}</p>}
      {open && (
        <div className={local.preview}>
          <a href={url} target="_blank" rel="noreferrer">
            Open original document
          </a>
          {/\.(png|jpe?g|gif|webp)$/i.test(name) ? (
            <Image src={url} alt={name} width={900} height={650} unoptimized />
          ) : (
            <iframe src={url} title={name} />
          )}
        </div>
      )}
    </div>
  );
}
export function CompletedClaimRecordDetails({
  record,
  userId,
  embedded = false,
  onClose,
}: {
  record: ClaimRecord;
  userId: string;
  embedded?: boolean;
  onClose?: () => void;
}) {
  const label = claimTypeDetails(record.claimType).label;
  const [supplierLabel, detailsLabel] = contentByType[record.claimType];
  const money = (amount: number) =>
    `RM ${amount.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const name = (id?: string) =>
    id ? (getBetaAccount(id)?.name ?? id) : "Not recorded";
  const value = (label: string, text?: string) => (
    <div key={label}>
      <dt>{label}</dt>
      <dd>{text || "Not recorded"}</dd>
    </div>
  );
  const docUrl = (id: string) =>
    `/api/v1/payment-requests/claims/documents/${encodeURIComponent(id)}?userId=${encodeURIComponent(userId)}`;
  const proof = record as ClaimRecord & {
    financeProofDocumentId?: string;
    financeProofFileName?: string;
  };
  const formUrl = `/api/v1/payment-requests/claims/${encodeURIComponent(record.claimNumber)}?form=1`;
  const receipts = record.lines.filter(
    (line, index, all) =>
      (line.receiptDocumentId || safeUrl(line.receiptLink)) &&
      all.findIndex(
        (other) =>
          (other.receiptDocumentId || other.receiptLink) ===
          (line.receiptDocumentId || line.receiptLink),
      ) === index,
  );
  return (
    <main
      className={`${c.completedPage} ${embedded ? c.completedEmbedded : ""}`}
    >
      {!embedded && (
        <p className={c.completedBack}>
          <Link href="/beta/payment-records/claims">
            ← Back to Claim records
          </Link>
        </p>
      )}
      <ClaimRecordHeader record={record} onClose={onClose} />
      <div className={c.completedBody}>
        <section className={`${c.completedBanner} ${local.completionBanner}`}>
          <span className={`${c.completedCheck} ${local.completionIcon}`}>
            <Image
              src="/assets/icons/completed-check-white.png"
              width={24}
              height={24}
              alt=""
            />
          </span>
          <div>
            <span>CURRENT NEXT ACTION</span>
            <h2>{label} paid and completed</h2>
            <p>
              {record.paymentDate
                ? `Paid on ${claimDate(record.paymentDate)}. `
                : ""}
              Claims are paid on the 15th and 30th of each month (February:
              month-end). The record is closed.
            </p>
          </div>
          <a className={local.downloadForm} href={`${formUrl}&download=1`}>
            <span>Download claim form</span>
          </a>
        </section>
        <div className={c.completedLayout}>
          <article className={c.completedCard}>
            <section className={c.detailSection}>
              <h2>
                Request overview{" "}
                <small className={c.completedReference}>
                  Reference {record.claimNumber}
                </small>
              </h2>
              <dl className={c.detailGrid}>
                {value("Claim date", claimDate(record.claimDate))}
                {value("Submitted by", record.requesterName)}
                {value("Claim type", label)}
                {value("Position", record.requesterPosition)}
                {value("Contact", record.requesterContact)}
                {value("Manager", name(record.managerApproverId))}
                {value("Director (notified)", name(record.directorApproverId))}
                {value(
                  "Project",
                  [
                    ...new Set(
                      record.lines.map((line) => line.division).filter(Boolean),
                    ),
                  ].join(", "),
                )}
                {value(
                  "Completed on",
                  claimDate(record.financeProofUploadedAt ?? record.updatedAt),
                )}
                {["MEDICAL", "PD"].includes(record.claimType) &&
                  value("Claim year", record.claimDate.slice(0, 4))}
                {record.claimType === "TECH" &&
                  value(
                    "Tech option",
                    record.techExtended ? "Extended" : "Standard",
                  )}
              </dl>
              {record.notes && (
                <div className={c.completedPurpose}>
                  <small>REMARKS</small>
                  <p>{record.notes}</p>
                </div>
              )}
            </section>
            <section className={c.detailSection}>
              <h2>{label} breakdown</h2>
              <div className={local.tableWrap}>
                <table className={local.completedTable}>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Date</th>
                      <th>{supplierLabel}</th>
                      <th>{detailsLabel}</th>
                      {record.claimType === "MILEAGE" && (
                        <>
                          <th>KM</th>
                          <th>Rate / KM</th>
                        </>
                      )}
                      <th>Account</th>
                      <th>Project</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {record.lines.map((line, index) => (
                      <tr key={line.id || index}>
                        <td>{index + 1}</td>
                        <td>{claimDate(line.expenseDate)}</td>
                        <td>
                          {record.claimType === "MILEAGE"
                            ? `${line.from || "Not recorded"} → ${line.to || "Not recorded"}`
                            : line.supplier || "Not recorded"}
                        </td>
                        <td>{line.details || "Not recorded"}</td>
                        {record.claimType === "MILEAGE" && (
                          <>
                            <td>{line.kilometers}</td>
                            <td>{money(mileageRate(line.kilometers))}</td>
                          </>
                        )}
                        <td>{line.accountType || "Not recorded"}</td>
                        <td>
                          {line.division || "Not recorded"}
                          <small>
                            Sub-project: {line.projectSubCode || "—"}
                          </small>
                          {record.claimType === "INTERNET_COMMUTE" &&
                            line.internetCommuteKind && (
                              <small>
                                {line.internetCommuteKind === "COMMUTE"
                                  ? "Commute"
                                  : "Internet"}
                              </small>
                            )}
                        </td>
                        <td>
                          <strong>
                            {money(claimLineAmount(record.claimType, line))}
                          </strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className={c.completedTotal}>
                <strong>Total reimbursed</strong>
                <strong>{money(record.totalAmount)}</strong>
              </div>
            </section>
            <section className={c.detailSection}>
              <h2>
                Finance and document record{" "}
                <span className={c.completedPaidBadge}>Paid and closed</span>
              </h2>
              <dl className={c.detailGrid}>
                {value(
                  "Finance processed",
                  record.financeProcessedAt
                    ? claimDate(record.financeProcessedAt)
                    : undefined,
                )}
                {value(
                  "Payment date",
                  record.paymentDate
                    ? claimDate(record.paymentDate)
                    : undefined,
                )}
                {value("Payment reference", record.paymentReference)}
                {value("Processed by", name(record.financeProcessedById))}
                {value(
                  "Bank approved",
                  record.bankApprovedAt
                    ? claimDate(record.bankApprovedAt)
                    : undefined,
                )}
                {value(
                  "Proof uploaded",
                  record.financeProofUploadedAt
                    ? claimDate(record.financeProofUploadedAt)
                    : undefined,
                )}
              </dl>
              {record.paymentNotes && <p>{record.paymentNotes}</p>}
              <div className={c.completedDocuments}>
                <p className={c.completedLabel}>
                  PAYMENT PROOF · UPLOADED BY FINANCE
                </p>
                {proof.financeProofDocumentId ? (
                  <DocumentCard
                    name={
                      proof.financeProofFileName ||
                      `${record.claimNumber}-payment-proof.pdf`
                    }
                    url={docUrl(proof.financeProofDocumentId)}
                    icon="money-tile.png"
                  />
                ) : (
                  <p>Payment proof file is not available in this record.</p>
                )}
              </div>
              <div className={c.completedDocuments}>
                <p className={c.completedLabel}>CLAIM FORM</p>
                <DocumentCard
                  name={`${record.claimNumber}.pdf`}
                  url={formUrl}
                />
              </div>
              <div className={c.completedDocuments}>
                <p className={c.completedLabel}>RECEIPTS FROM THE REQUESTER</p>
                {receipts.length ? (
                  receipts.map((line, index) => (
                    <DocumentCard
                      key={line.receiptDocumentId || index}
                      name={line.receiptFileName || `Receipt ${index + 1}`}
                      url={
                        line.receiptDocumentId
                          ? docUrl(line.receiptDocumentId)
                          : safeUrl(line.receiptLink)!
                      }
                      icon="receipt-tile.png"
                    />
                  ))
                ) : (
                  <p>
                    {record.claimType === "MILEAGE"
                      ? "No receipts attached to this mileage claim."
                      : "No receipt files available in this record."}
                  </p>
                )}
              </div>
            </section>
          </article>
          <aside>
            <ClaimWorkflow record={record} />
          </aside>
        </div>
      </div>
    </main>
  );
}

function ClaimRecordHeader({
  record,
  onClose,
}: {
  record: ClaimRecord;
  onClose?: () => void;
}) {
  const completed = record.status === "COMPLETED";
  return (
    <header className={c.completedHeader}>
      <span className={`${c.completedType} ${local.claimType}`}>CL</span>
      <div>
        <div className={c.completedTitle}>
          <h1>{record.claimNumber}</h1>
          <span
            className={`${c.statusBadge} ${local.headerStatus}`}
            data-completed={completed}
          >
            {completed
              ? "Completed"
              : standardPaymentStatusLabel(record.status)}
          </span>
        </div>
        <p>
          Claims · {claimTypeDetails(record.claimType).label} · RM{" "}
          {record.totalAmount.toLocaleString("en-MY", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}{" "}
          · Request details and progress
        </p>
      </div>
      {onClose && (
        <button
          className={c.completedClose}
          type="button"
          onClick={onClose}
          aria-label="Close Claim details"
        >
          ×
        </button>
      )}
    </header>
  );
}
