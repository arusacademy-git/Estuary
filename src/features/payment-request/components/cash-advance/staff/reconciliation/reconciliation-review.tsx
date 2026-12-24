import type { CashAdvanceDocument, CashAdvanceExpense } from '@/domain/payment-requests/cash-advance/types';
import { DocumentReferenceChip } from '@/shared/document-reference-chip';
import styles from '../../cash-advance.module.css';

type ReconciliationReviewProps = {
  requestNumber: string;
  advance: number;
  expenses: CashAdvanceExpense[];
  totalSpent: number;
  balance: number;
  outcome: 'EXACT' | 'UNDERSPEND' | 'OVERSPEND';
  includesParticipants: boolean;
  participantProof?: CashAdvanceDocument;
  participantProofLink?: string;
  balanceReturnDate?: string;
  balanceReturnReference?: string;
  balanceReturnProof?: CashAdvanceDocument;
  remarks: string;
  saving: boolean;
  onBack: () => void;
  onSubmit: () => void;
};

export function ReconciliationReview(props: ReconciliationReviewProps) {
  return <div className={`${styles.cashReviewPage} ${styles.reconciliationReviewPage}`}>
    <section className={styles.cashReviewCard}>
      <div className={styles.cashReviewMain}>
        <section className={styles.cashReviewSection}>
          <header className={styles.cashReviewTitle}>
            <p><span>CA</span>Cash Advance reconciliation</p>
            <h1>Review your reconciliation</h1>
            <small>Confirm the expenses, receipts and balance details before sending them to Finance.</small>
          </header>
          <dl className={styles.cashReviewGrid}><div><dt>Cash Advance</dt><dd>{props.requestNumber}</dd></div><div><dt>Advance received</dt><dd>RM {props.advance.toFixed(2)}</dd></div><div><dt>Total spent</dt><dd>RM {props.totalSpent.toFixed(2)}</dd></div><div><dt>Outcome</dt><dd>{props.outcome === 'EXACT' ? 'Fully spent' : props.outcome === 'UNDERSPEND' ? 'Balance returned' : 'Overspent'}</dd></div><div><dt>{props.outcome === 'OVERSPEND' ? 'Excess' : 'Balance'}</dt><dd>RM {Math.abs(props.balance).toFixed(2)}</dd></div><div><dt>Expense entries</dt><dd>{props.expenses.length}</dd></div></dl>
        </section>
        <section className={styles.cashReviewSection}>
          <div className={styles.receiptSectionTitle}><h2>Cash Spent Summary</h2><span>{props.expenses.length} entries</span></div>
          <div className={styles.tableShell}><table className={`${styles.lineTable} ${styles.reconciliationTable}`}><thead><tr><th>Date</th><th>Supplier</th><th>Description</th><th>Type of account</th><th>Project / sub-code</th><th>Receipt</th><th>Amount</th></tr></thead><tbody>{props.expenses.map((expense) => <tr key={expense.id}><td>{expense.expenseDate}</td><td>{expense.supplier}</td><td>{expense.description}</td><td>{expense.accountType}</td><td>{expense.division || '—'}{expense.projectSubCode && <small>Sub-project: {expense.projectSubCode}</small>}</td><td>{expense.receipt ? expense.receipt.fileName : expense.receiptLink ? <DocumentReferenceChip href={expense.receiptLink} value={expense.receiptLabel || expense.receiptLink} /> : '—'}</td><td className={styles.amount}>RM {expense.amount.toFixed(2)}</td></tr>)}</tbody></table></div>
        </section>
        {props.includesParticipants && <section className={styles.cashReviewSection}><div className={styles.receiptSectionTitle}><h2>Participant Allowance</h2><span>Evidence attached</span></div>{props.participantProofLink ? <a className={styles.secondary} href={props.participantProofLink} rel="noreferrer" target="_blank">Open Participant Allowance Google Sheet ↗</a> : <div className={styles.documentRow}><span className={styles.documentIcon}>↥</span><div className={styles.documentCopy}><strong>{props.participantProof?.fileName}</strong><small>Participant-signed form for Finance review</small></div></div>}</section>}
        {props.outcome === 'UNDERSPEND' && <section className={styles.cashReviewSection}><div className={styles.receiptSectionTitle}><h2>Balance Return</h2></div><dl className={styles.cashReviewGrid}><div><dt>Return date</dt><dd>{props.balanceReturnDate}</dd></div><div><dt>Bank reference</dt><dd>{props.balanceReturnReference}</dd></div><div><dt>Proof</dt><dd>{props.balanceReturnProof?.fileName}</dd></div></dl></section>}
        <section className={styles.cashReviewSection}><div className={styles.field}><label>Reconciliation remarks</label><p>{props.remarks || 'No additional remarks.'}</p></div></section>
      </div>
      <aside className={styles.cashReviewAside}>
        <div>
          <small>Total spent</small>
          <strong>RM {props.totalSpent.toFixed(2)}</strong>
          <p>{props.expenses.length} expense {props.expenses.length === 1 ? 'entry' : 'entries'}</p>
        </div>
        <section>
          <h2>Reconciliation summary</h2>
          <dl className={styles.reconciliationReviewSummary}>
            <div><dt>Advance received</dt><dd>RM {props.advance.toFixed(2)}</dd></div>
            <div><dt>{props.outcome === 'OVERSPEND' ? 'Amount overspent' : 'Balance to return'}</dt><dd>RM {Math.abs(props.balance).toFixed(2)}</dd></div>
            <div><dt>Outcome</dt><dd>{props.outcome === 'EXACT' ? 'Fully spent' : props.outcome === 'UNDERSPEND' ? 'Balance returned' : 'Overspent'}</dd></div>
            <div><dt>Participant allowance</dt><dd>{props.includesParticipants ? 'Included' : 'Not included'}</dd></div>
          </dl>
          <small>Submitting sends this reconciliation to Finance for verification. The original deadline remains unchanged.</small>
        </section>
        <div className={styles.cashReviewActions}>
          <button className={styles.primary} disabled={props.saving} onClick={props.onSubmit} type="button">{props.saving ? 'Submitting…' : 'Submit reconciliation to Finance →'}</button>
          <button className={styles.secondary} disabled={props.saving} onClick={props.onBack} type="button">Back to edit</button>
        </div>
      </aside>
    </section>
  </div>;
}
