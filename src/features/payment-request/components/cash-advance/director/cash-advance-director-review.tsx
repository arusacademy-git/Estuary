'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';

import {
  approveCashAdvanceByDirector,
  decideCashAdvanceInBank,
  fetchCashAdvance,
  returnCashAdvanceByDirector,
} from '@/data/payment-requests/cash-advance/cash-advance-api';
import type { CashAdvanceRecord } from '@/domain/payment-requests/cash-advance/types';
import {
  notifyCashAdvanceDirectorApproved,
  notifyCashAdvanceReturned,
} from '@/features/payment-request/notifications/cash-advance-notifications';
import { useUserSignature } from '@/features/signatures/hooks/use-user-signature';
import { readBetaSession } from '@/lib/auth/beta-accounts';

import { CashAdvanceDetail } from '../cash-advance-detail';
import styles from '../cash-advance.module.css';

export function CashAdvanceDirectorReview({ id }: { id: string }) {
  const [record, setRecord] = useState<CashAdvanceRecord | null>(null);
  const [account, setAccount] = useState<ReturnType<typeof readBetaSession>>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const { signature } = useUserSignature(account?.id);

  useEffect(() => {
    setAccount(readBetaSession());
    fetchCashAdvance(id)
      .then(setRecord)
      .catch((caught) =>
        setError(caught instanceof Error ? caught.message : 'Cash Advance could not be loaded.'),
      );
  }, [id]);

  async function act(kind: 'approve' | 'return') {
    if (!account || account.role !== 'director') {
      return setError('Sign in using a Director account.');
    }
    if (kind === 'approve' && !signature) {
      return setError('Upload your signature in Settings before approving.');
    }

    setSaving(true);
    setError('');
    try {
      const updated =
        kind === 'approve'
          ? await approveCashAdvanceByDirector(id, account.id, signature!.id)
          : await returnCashAdvanceByDirector(id, account.id, reason);

      if (kind === 'approve') {
        notifyCashAdvanceDirectorApproved(updated, account);
      } else {
        notifyCashAdvanceReturned(updated, account, 'Director');
      }
      setRecord(updated);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The Director action failed.');
    } finally {
      setSaving(false);
    }
  }

  async function bankDecision(decision: 'APPROVED_IN_BANK' | 'RETURN_TO_FINANCE') {
    if (!account) return;

    setSaving(true);
    setError('');
    try {
      setRecord(await decideCashAdvanceInBank(id, account.id, decision, reason));
      window.dispatchEvent(new Event('estuary:finance-queue-changed'));
      window.dispatchEvent(new Event('estuary:action-counts-changed'));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Bank decision failed.');
    } finally {
      setSaving(false);
    }
  }

  if (error && !record) return <div className={styles.error}>{error}</div>;
  if (!record) return <div className={styles.notice}>Loading Cash Advance…</div>;

  const actions =
    record.status === 'PENDING_DIRECTOR_APPROVAL' ? (
      <section className={styles.sideCard}>
        <h3>Director action</h3>
        {error && <div className={styles.error}>{error}</div>}
        {signature ? (
          <div className={styles.signature}>
            <strong>Saved signature</strong>
            <Image
              alt="Director signature"
              height={70}
              src={signature.imageUrl}
              style={{ display: 'block', height: 'auto', maxHeight: 70, maxWidth: 220 }}
              unoptimized
              width={220}
            />
          </div>
        ) : (
          <div className={styles.error}>
            Upload your signature in <a href="/beta/settings/signature">Settings</a>.
          </div>
        )}
        <div className={styles.actions}>
          <button
            className={styles.primary}
            disabled={saving || !signature}
            onClick={() => act('approve')}
            type="button"
          >
            Sign and approve
          </button>
        </div>
        <div className={styles.field}>
          <label>Return remarks</label>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        <button
          className={styles.danger}
          disabled={saving}
          onClick={() => act('return')}
          type="button"
        >
          Return to Staff
        </button>
      </section>
    ) : undefined;

  const bankActions =
    record.status === 'PAYMENT_PROCESSED' && record.directorApproverId === account?.id ? (
      <section className={styles.sideCard}>
        <h3>Confirm bank decision</h3>
        <p>Confirm only after checking the payment in the bank.</p>
        {error && <div className={styles.error}>{error}</div>}
        <button
          className={styles.primary}
          disabled={saving}
          onClick={() => bankDecision('APPROVED_IN_BANK')}
          type="button"
        >
          Approved in bank
        </button>
        <div className={styles.field}>
          <label>Reason for returning to Finance</label>
          <textarea value={reason} onChange={(event) => setReason(event.target.value)} />
        </div>
        <button
          className={styles.danger}
          disabled={saving || reason.trim().length < 5}
          onClick={() => bankDecision('RETURN_TO_FINANCE')}
          type="button"
        >
          Return to Finance
        </button>
      </section>
    ) : undefined;

  return (
    <CashAdvanceDetail
      actions={bankActions ?? actions}
      backHref="/beta/director/payment-requests/cash-advance"
      record={record}
    />
  );
}