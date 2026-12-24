"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import type { CashAdvanceDocument } from "@/domain/payment-requests/cash-advance/types";
import { DocumentReferenceChip } from "@/shared/document-reference-chip";
import receiptStyles from "../cash-advance.module.css";

import { fetchSignatureImageDataUrl } from "@/data/signatures/signature-api";
import type { CashAdvanceRecord } from "@/domain/payment-requests/cash-advance/types";
import { betaAccounts } from "@/lib/auth/beta-accounts";

import styles from "@/features/payment-voucher/components/shared/payment-voucher-review-modal.module.css";

function date(value?: string) {
  if (!value) return "—";
  const parsed = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-MY", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
}

function money(value: number) {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(value);
}

function name(id?: string) {
  return betaAccounts.find((account) => account.id === id)?.name ?? id ?? "—";
}

async function loadSignature(documentId?: string, userId?: string) {
  if (!documentId || !userId) return undefined;
  return fetchSignatureImageDataUrl(documentId, userId).catch(() => undefined);
}

export function CashAdvanceReviewDetails({
  record,
  mode,
  signatureUrl,
}: {
  record: CashAdvanceRecord;
  mode: "manager" | "director" | "finance";
  signatureUrl?: string;
}) {
  const [receiptPreview, setReceiptPreview] = useState<CashAdvanceDocument | null>(null);
  const reconciliation = record.reconciliation && !record.reconciliation.isDraft ? record.reconciliation : undefined;
  const preview = receiptPreview && reconciliation && [
    ...reconciliation.expenses.map((expense) => expense.receipt),
    reconciliation.participantProof, reconciliation.balanceReturnProof,
  ].some((file) => file?.id === receiptPreview.id && file.dataUrl === receiptPreview.dataUrl) ? receiptPreview : null;
  const safeReceipt = (file?: CashAdvanceDocument): file is CashAdvanceDocument => Boolean(
    file && ["application/pdf", "image/png", "image/jpeg"].includes(file.mimeType) &&
    file.dataUrl.startsWith(`data:${file.mimeType};base64,`),
  );
  const receiptControl = (file?: CashAdvanceDocument, link?: string, label?: string) => safeReceipt(file)
    ? <div className={receiptStyles.financeReceiptActions}><span>{file.fileName}</span><button type="button" onClick={() => setReceiptPreview(file)}>View receipt</button><a href={file.dataUrl} download={file.fileName}>Download</a></div>
    : link ? <DocumentReferenceChip href={link} value={label || link} /> : <span>Receipt not available</span>;
  const managerName = name(record.managerApproverId);
  const directorName = name(record.directorApproverId);
  const [historicalSignatures, setHistoricalSignatures] = useState<{
    recordId?: string;
    requester?: string;
    manager?: string;
    director?: string;
  }>({});
  const visibleSignatures =
    historicalSignatures.recordId === record.id ? historicalSignatures : {};

  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      loadSignature(record.staffSignatureKey, record.requesterId),
      loadSignature(
        record.managerAcknowledgementSignatureKey ?? record.managerSignatureKey,
        record.managerApproverId,
      ),
      loadSignature(record.directorSignatureKey, record.directorApproverId),
    ]).then(([requester, manager, director]) => {
      if (!cancelled) {
        setHistoricalSignatures({
          recordId: record.id,
          requester,
          manager,
          director,
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [
    record.directorApproverId,
    record.directorSignatureKey,
    record.id,
    record.managerApproverId,
    record.managerSignatureKey,
    record.managerAcknowledgementSignatureKey,
    record.requesterId,
    record.staffSignatureKey,
  ]);

  return (
    <article className={`${styles.detailsCard} ${styles.myRequestTypography}`}>
      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <h3>Request overview</h3>
          <span>Reference {record.requestNumber}</span>
        </div>
        <dl className={styles.detailGrid}>
          <div>
            <dt>Request date</dt>
            <dd>{date(record.requestDate)}</dd>
          </div>
          <div>
            <dt>Submitted by</dt>
            <dd>{record.requesterName}</dd>
          </div>
          <div>
            <dt>Position</dt>
            <dd>{record.requesterPosition}</dd>
          </div>
          <div>
            <dt>Project</dt>
            <dd>{record.projectName}</dd>
            <dt>Sub-project code</dt>
            <dd>{record.projectSubCode || "—"}</dd>
          </div>
          <div>
            <dt>Manager (notified)</dt>
            <dd>{managerName} · for information</dd>
          </div>
          <div>
            <dt>Director</dt>
            <dd>{directorName} (signs)</dd>
          </div>
          <div>
            <dt>Contact</dt>
            <dd>{record.requesterContact}</dd>
          </div>
          <div>
            <dt>Reconcile by</dt>
            <dd>
              {record.reconciliationDueDate
                ? date(record.reconciliationDueDate)
                : "30 days after payment"}
            </dd>
          </div>
        </dl>
        <div className={`${styles.featureGrid} ${styles.singleFeature}`}>
          <div>
            <span>Purpose</span>
            <strong>{record.purpose}</strong>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <h3>Payment account</h3>
        </div>
        <dl className={styles.detailGrid}>
          <div>
            <dt>Account holder</dt>
            <dd>{record.accountHolderName || "—"}</dd>
          </div>
          <div>
            <dt>Bank</dt>
            <dd>{record.bankName || "—"}</dd>
          </div>
          <div>
            <dt>Account number</dt>
            <dd>{record.bankAccountNumber || "—"}</dd>
          </div>
        </dl>
      </section>

      {reconciliation && (
        <section className={styles.section}>
          <div className={styles.sectionHeading}>
            <h3>Submitted reconciliation and receipts</h3>
            <span>{reconciliation.expenses.length} expense {reconciliation.expenses.length === 1 ? "entry" : "entries"}</span>
          </div>
          <div className={receiptStyles.financeReceiptTableWrap}>
            <table className={receiptStyles.financeReceiptTable} aria-label="Submitted reconciliation expenses">
              <thead><tr><th>Date</th><th>Supplier / description</th><th>Account / project</th><th>Receipt / proof</th><th>Amount</th></tr></thead>
              <tbody>{reconciliation.expenses.map((expense) => (
                <tr key={expense.id}>
                  <td>{date(expense.expenseDate)}</td>
                  <td><strong>{expense.supplier || "Not recorded"}</strong><small>{expense.description}</small></td>
                  <td>{expense.accountType}<small>{expense.division || record.projectName}</small><small>Sub-project: {expense.projectSubCode || record.projectSubCode || "Not recorded"}</small></td>
                  <td>{receiptControl(expense.receipt, expense.receiptLink, expense.receiptLabel)}</td>
                  <td><strong>{money(expense.amount)}</strong></td>
                </tr>
              ))}</tbody>
              <tfoot><tr><td colSpan={4}>Actual total spent</td><td>{money(reconciliation.totalSpent)}</td></tr></tfoot>
            </table>
          </div>
          {reconciliation.includesParticipantAllowance && <div className={receiptStyles.financeReceiptEvidence}><h4>Participant Allowance evidence</h4>{receiptControl(reconciliation.participantProof, reconciliation.participantProofLink, "Open Participant Allowance Google Sheet")}</div>}
          {reconciliation.balanceReturnProof && <div className={receiptStyles.financeReceiptEvidence}><h4>Balance-return proof</h4><p>{date(reconciliation.balanceReturnDate)} · {reconciliation.balanceReturnReference || "Reference not recorded"}</p>{receiptControl(reconciliation.balanceReturnProof)}</div>}
          {reconciliation.remarks && <div className={receiptStyles.financeReceiptEvidence}><h4>Requester reconciliation remarks</h4><p>{reconciliation.remarks}</p></div>}
          {preview && safeReceipt(preview) && <section className={receiptStyles.financeReceiptPreview} aria-label="Receipt preview">
            <div><strong>{preview.fileName}</strong><button type="button" aria-label="Close receipt preview" onClick={() => setReceiptPreview(null)}>Close preview</button></div>
            {preview.mimeType === "application/pdf" ? <iframe src={preview.dataUrl} title={preview.fileName} /> : <Image src={preview.dataUrl} alt={preview.fileName} width={900} height={650} unoptimized />}
          </section>}
        </section>
      )}

      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <h3>Planned expenses</h3>
          <span>{record.lines.length} entries</span>
        </div>
        <div className={styles.tableWrap}>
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
                  <td>
                    <strong>{money(line.amount)}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3}>Advance requested</td>
                <td>{money(record.totalAmount)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <h3>Signatures on the Cash Advance form</h3>
          <span>
            {Number(Boolean(record.staffSignedAt)) +
              Number(Boolean(record.directorApprovedAt))}{" "}
            of 2 required signatures
          </span>
        </div>
        <div className={styles.signatureGrid}>
          <SignatureCard
            imageUrl={visibleSignatures.requester}
            label="Signature of requester"
            name={record.requesterName}
            signedAt={record.staffSignedAt}
          />
          <SignatureCard
            imageUrl={visibleSignatures.manager}
            label={
              record.managerAcknowledgedAt
                ? "Manager acknowledgement (optional)"
                : record.managerApprovedAt
                  ? "Historical Manager signature"
                  : "Manager acknowledgement (optional)"
            }
            name={managerName}
            signedAt={record.managerAcknowledgedAt ?? record.managerApprovedAt}
            optional
          />
          <SignatureCard
            active={mode === "director" && !record.directorApprovedAt}
            imageUrl={
              record.directorApprovedAt
                ? visibleSignatures.director
                : mode === "director"
                  ? signatureUrl
                  : undefined
            }
            label="Signature of director"
            name={directorName}
            signedAt={record.directorApprovedAt}
          />
        </div>
      </section>
    </article>
  );
}

function SignatureCard({
  label,
  name: signerName,
  signedAt,
  imageUrl,
  active = false,
  optional = false,
}: {
  label: string;
  name: string;
  signedAt?: string;
  imageUrl?: string;
  active?: boolean;
  optional?: boolean;
}) {
  return (
    <div className={styles.signatureCard} data-active={active}>
      <span>{label}</span>
      <div className={styles.signatureImage}>
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img alt={`${signerName} signature`} src={imageUrl} />
        ) : (
          <em>
            {signedAt
              ? "Signed"
              : optional
                ? "Optional · not signed"
                : active
                  ? "Signs when approved"
                  : "Next"}
          </em>
        )}
      </div>
      <strong>{signerName}</strong>
      <small>
        {signedAt
          ? `Signed ${date(signedAt)}`
          : active
            ? "Waiting for you"
            : optional
              ? "Not required to continue"
              : "Pending"}
      </small>
    </div>
  );
}
