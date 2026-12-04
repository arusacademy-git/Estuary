import type { PettyCashRecord } from "@/domain/payment-requests/petty-cash/types";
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

function personName(id?: string) {
    return betaAccounts.find((account) => account.id === id)?.name ?? id ?? "—";
}

export function PettyCashReviewDetails({
    record,
}: {
    record: PettyCashRecord;
}) {
    const directorName = personName(record.directorApproverId);
    const managerName = personName(record.managerApproverId);
    const projectNames = [...new Set(record.lines.map((line) => line.division))];
    const purpose = record.notes?.trim() || record.lines[0]?.details || "—";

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
                        <dt>Office fund</dt>
                        <dd>
                            {record.location === "PENANG"
                                ? "Penang petty cash"
                                : "KL petty cash"}
                        </dd>
                    </div>
                    <div>
                        <dt>Project</dt>
                        <dd>{projectNames.join(", ") || "—"}</dd>
                    </div>
                    <div>
                        <dt>Contact</dt>
                        <dd>{record.requesterContact}</dd>
                    </div>
                    <div>
                        <dt>Manager (notified)</dt>
                        <dd>{managerName}</dd>
                    </div>
                    <div>
                        <dt>Director</dt>
                        <dd>{directorName}</dd>
                    </div>
                    <div>
                        <dt>Type</dt>
                        <dd>Reimbursement</dd>
                    </div>
                </dl>
                <div className={`${styles.featureGrid} ${styles.singleFeature}`}>
                    <div>
                        <span>Purpose</span>
                        <strong>{purpose}</strong>
                    </div>
                </div>
            </section>

            <section className={styles.section}>
                <div className={styles.sectionHeading}>
                    <h3>Expenses paid by staff</h3>
                    <span>
                        {record.lines.length}{" "}
                        {record.lines.length === 1 ? "receipt" : "receipts"}
                    </span>
                </div>
                <div className={styles.tableWrap}>
                    <table>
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
                            {record.lines.map((line) => (
                                <tr key={line.id}>
                                    <td>{date(line.expenseDate)}</td>
                                    <td>{line.supplier}</td>
                                    <td>{line.details}</td>
                                    <td>{line.accountType}</td>
                                    <td>
                                        <strong>{money(line.amount)}</strong>
                                    </td>
                                    <td>
                                        {line.proofLink ? (
                                            <a href={line.proofLink} target="_blank" rel="noreferrer">
                                                View receipt
                                            </a>
                                        ) : (
                                            "—"
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                        <tfoot>
                            <tr>
                                <td colSpan={5}>Amount to reimburse</td>
                                <td>{money(record.totalAmount)}</td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </section>
        </article>
    );
}
