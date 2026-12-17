"use client";

import { useEffect, useState } from "react";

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
