import type { CashAdvanceRecord } from '@/domain/payment-requests/cash-advance/types';

import styles from '../cash-advance.module.css';

type CashAdvanceReconciliationReviewProps = {
  record: CashAdvanceRecord;
  error: string;
  reason: string;
  saving: boolean;
  onReasonChange: (value: string) => void;
  onComplete: () => void;
  onReturn: () => void;
};

function formatDueDate(value: string) {
  return new Date(value).toLocaleString('en-MY', { timeZone: 'Asia/Kuala_Lumpur' });
}

export function CashAdvanceReconciliationReview({
  record,
  error,
  reason,
  saving,
  onReasonChange,
  onComplete,
  onReturn,
}: CashAdvanceReconciliationReviewProps) {
  const { reconciliation } = record;
  if (!reconciliation) {
    return (
      <section className={styles.sideCard}>
        <h3>Verify reconciliation</h3>
        <div className={styles.error}>The reconciliation information is unavailable.</div>
      </section>
    );
  }

  const balanceLabel = reconciliation.outcome === 'OVERSPEND' ? 'Excess' : 'Balance';
  const formattedBalance = `RM ${Math.abs(reconciliation.balance).toFixed(2)}`;
  const formattedTotalSpent = `RM ${reconciliation.totalSpent.toFixed(2)}`;

  return (
    <section className={styles.sideCard}>
      <h3>Verify reconciliation</h3>
      {record.reconciliationDueAt && (
        <p>
          Complete Finance verification by {formatDueDate(record.reconciliationDueAt)}. The 30-day
          clock continues after requester submission and is not reset by corrections.
        </p>
      )}
      {error && <div className={styles.error}>{error}</div>}
      <dl className={styles.detailGrid}>
        <div>
          <dt>Total spent</dt>
          <dd>{formattedTotalSpent}</dd>
        </div>
        <div>
          <dt>{balanceLabel}</dt>
          <dd>{formattedBalance}</dd>
        </div>
        <div>
          <dt>Outcome</dt>
          <dd>{reconciliation.outcome}</dd>
        </div>
      </dl>
      <button className={styles.primary} disabled={saving} onClick={onComplete} type="button">
        Verify and complete
      </button>
      <div className={styles.field}>
        <label>Correction remarks</label>
        <textarea
          onChange={(event) => onReasonChange(event.target.value)}
          placeholder="Explain what Staff must correct"
          value={reason}
        />
      </div>
      <button
        className={styles.danger}
        disabled={saving || reason.trim().length < 5}
        onClick={onReturn}
        type="button"
      >
        Return reconciliation
      </button>
    </section>
  );
}