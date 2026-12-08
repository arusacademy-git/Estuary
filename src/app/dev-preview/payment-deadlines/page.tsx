import { notFound } from 'next/navigation';

import {
  calendarHoursAfter,
  nextBusinessDayEnd,
} from '@/features/payment-records/components/shared/payment-deadlines';
import {
  businessMinutesBetween,
  formatBusinessDuration,
} from '@/features/payment-records/components/shared/payment-progress-duration';
import { PaymentProgressTimeline } from '@/features/payment-records/components/shared/payment-progress-timeline';
import type { PaymentProgressStage } from '@/features/payment-records/components/shared/payment-progress-types';

import styles from './preview.module.css';

const submittedAt = '2026-11-20T09:33:00.000Z';
const previewNow = '2026-11-24T02:00:00.000Z';

export default function PaymentDeadlinePreviewPage() {
  if (process.env.NODE_ENV !== 'development') notFound();

  const stages: PaymentProgressStage[] = [
    {
      id: 'submitted',
      title: 'Payment Voucher submitted',
      kind: 'submission',
      state: 'complete',
      completedAt: submittedAt,
      actorName: 'Afiq Abdullah',
      actorRole: 'Staff',
    },
    {
      id: 'director',
      title: 'Director approval',
      kind: 'approval',
      state: 'current',
      receivedAt: submittedAt,
      description: 'Awaiting Director approval',
    },
    {
      id: 'finance',
      title: 'Finance payment and proof upload',
      kind: 'payment',
      state: 'pending',
    },
  ];

  return (
    <main className={styles.page}>
      <div className={styles.content}>
        <p className={styles.kicker}>LOCAL DEVELOPMENT PREVIEW</p>
        <h1>Payment deadline calculator</h1>
        <p className={styles.intro}>
          This sample uses the real Payment Progress component and deadline
          functions. It does not read or change the database. The sample was
          submitted on 20 Nov 2026 at 17:33 MYT and is viewed as of 24 Nov 2026
          at 10:00 MYT.
        </p>
        <PaymentProgressTimeline
          stages={stages}
          summaries={[
            {
              label: 'Current update',
              value: 'Waiting for Director approval',
              tone: 'active',
            },
            {
              label: 'Elapsed processing time',
              value: formatBusinessDuration(
                businessMinutesBetween(submittedAt, previewNow)
              ),
            },
          ]}
          deadlines={[
            {
              label: 'Payment and transaction proof · within 24 hours',
              dueAt: calendarHoursAfter(submittedAt, 24)!,
            },
            {
              label: 'Payment Voucher completed · next business day',
              dueAt: nextBusinessDayEnd(submittedAt),
            },
          ]}
          now={previewNow}
        />
        <p className={styles.note}>
          Live requests use their own submission, proof upload, and completion
          timestamps. This preview stays available only while running the app in
          development mode.
        </p>
      </div>
    </main>
  );
}
