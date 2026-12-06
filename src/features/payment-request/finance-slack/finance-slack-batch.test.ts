import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  exportBatchFindUnique: vi.fn(),
  exportBatchUpdateMany: vi.fn(),
  exportBatchUpdate: vi.fn(),
  itemUpdate: vi.fn(),
  submissionFindMany: vi.fn(),
  submissionFindUnique: vi.fn(),
  membershipFindFirst: vi.fn(),
  voucherApprove: vi.fn(),
  invoiceDecision: vi.fn(),
}));
vi.mock('@/lib/db/prisma', () => ({
  prisma: {
    exportBatch: {
      findUnique: mocks.exportBatchFindUnique,
      updateMany: mocks.exportBatchUpdateMany,
      update: mocks.exportBatchUpdate,
    },
    exportBatchItem: { update: mocks.itemUpdate },
    submission: {
      findMany: mocks.submissionFindMany,
      findUnique: mocks.submissionFindUnique,
    },
    userOrgMembership: { findFirst: mocks.membershipFindFirst },
  },
}));
vi.mock('@/data/payment-vouchers/prisma-payment-voucher-repository', () => ({
  approvePaymentVoucherInBankInDatabase: mocks.voucherApprove,
  returnPaymentVoucherFromBankToFinanceInDatabase: vi.fn(),
}));
vi.mock('@/data/payment-requests/invoice-payment/prisma-repository', () => ({
  decideInvoicePaymentInBankInDatabase: mocks.invoiceDecision,
}));
vi.mock('@/data/payment-requests/travel-allowance/prisma-repository', () => ({
  decideTravelAllowanceInBankInDatabase: vi.fn(),
}));
vi.mock(
  '@/data/payment-requests/cash-advance/prisma-cash-advance-repository',
  () => ({ decideCashAdvanceInBankInDatabase: vi.fn() })
);
vi.mock('@/data/payment-requests/petty-cash/prisma-repository', () => ({
  decidePettyCashInBankInDatabase: vi.fn(),
}));
vi.mock('@/data/payment-requests/claims/prisma-repository', () => ({
  decideClaimInBankInDatabase: vi.fn(),
}));

import { decideFinanceSlackBatch } from './finance-slack-batch';

const batch = {
  id: 'one',
  export_type: 'SLACK_PAYMENT_LIST',
  organization_id: 'org',
  status: 'COMPLETE',
  reason_text: null,
  items: [
    {
      id: 'row-pv',
      submission_id: 'pv',
      snapshot_json: { type: 'PV', reference: 'PV-1' },
    },
    {
      id: 'row-inv',
      submission_id: 'inv',
      snapshot_json: { type: 'INV', reference: 'INV-1' },
    },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.exportBatchFindUnique.mockResolvedValue(batch);
  mocks.exportBatchUpdateMany.mockResolvedValue({ count: 1 });
  mocks.exportBatchUpdate.mockResolvedValue({});
  mocks.itemUpdate.mockResolvedValue({});
  mocks.membershipFindFirst.mockResolvedValue({ id: 'member' });
  mocks.submissionFindMany.mockResolvedValue(
    batch.items.map((item) => ({
      id: item.submission_id,
      organization_id: 'org',
      approval_steps: [{ assigned_user_id: 'director' }],
    }))
  );
  mocks.submissionFindUnique.mockImplementation(
    async ({ where }: { where: { id: string } }) => ({
      organization_id: 'org',
      payment_type: where.id === 'pv' ? 'PAYMENT_VOUCHER' : 'INVOICE_PAYMENT',
      current_state_code: 'PAYMENT_PROCESSED',
      transitions: [],
    })
  );
});

describe('Slack batch decision', () => {
  it('applies the existing bank transitions to every item and records each result', async () => {
    await expect(
      decideFinanceSlackBatch('PL-one', 'director', 'APPROVED_IN_BANK', 'U123')
    ).resolves.toEqual({ alreadyApplied: false, count: 2 });
    expect(mocks.voucherApprove).toHaveBeenCalledWith('pv', 'director');
    expect(mocks.invoiceDecision).toHaveBeenCalledWith(
      'inv',
      'director',
      'APPROVED_IN_BANK',
      undefined
    );
    expect(mocks.itemUpdate).toHaveBeenCalledTimes(2);
    expect(mocks.itemUpdate).toHaveBeenCalledWith(expect.objectContaining({ data: { snapshot_json: expect.objectContaining({ slackUserId: 'U123', decision: 'APPROVED_IN_BANK' }) } }));
    expect(mocks.exportBatchUpdate).toHaveBeenLastCalledWith({
      where: { id: 'one' },
      data: { status: 'APPROVED_IN_BANK', reason_text: null },
    });
  });

  it('records failure after a partial decision so the batch can be retried', async () => {
    mocks.invoiceDecision.mockRejectedValueOnce(
      new Error('bank decision rejected')
    );
    await expect(
      decideFinanceSlackBatch('PL-one', 'director', 'APPROVED_IN_BANK', 'U123')
    ).rejects.toThrow('bank decision rejected');
    expect(mocks.itemUpdate).toHaveBeenCalledTimes(1);
    expect(mocks.exportBatchUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'DECISION_FAILED' }),
      })
    );
  });
});
