import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  partition: vi.fn(),
  create: vi.fn(),
  send: vi.fn(),
  sent: vi.fn(),
  failed: vi.fn(),
}));
vi.mock(
  '@/features/payment-request/finance-slack/finance-payment-list',
  () => ({ sendFinancePaymentListToSlack: mocks.send })
);
vi.mock('@/features/payment-request/finance-slack/finance-slack-batch', () => ({
  partitionFinanceSlackItems: mocks.partition,
  createFinanceSlackBatch: mocks.create,
  markFinanceSlackBatchSent: mocks.sent,
  markFinanceSlackBatchFailed: mocks.failed,
}));

import { POST } from './route';

const items = [
  {
    key: 'PV:one',
    type: 'PV',
    reference: 'PV-1',
    requester: 'A',
    projectName: 'P',
    purpose: 'Travel',
    amount: 10,
  },
  {
    key: 'INV:two',
    type: 'INV',
    reference: 'INV-2',
    requester: 'B',
    projectName: 'Q',
    purpose: 'Supplies',
    amount: 20,
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.partition.mockResolvedValue(items.map((item) => [item]));
  mocks.create.mockImplementation(async () => ({
    id: String(mocks.create.mock.calls.length),
    created_at: new Date('2026-12-06T08:00:00Z'),
    requested_by: { name: 'Finance User' },
  }));
  mocks.send.mockImplementation(async (list: { batchId: string }) => ({
    mode: 'live',
    batchId: list.batchId,
  }));
});

describe('Finance Slack send route', () => {
  it('sends one stored PDF and action message per Director group', async () => {
    const response = await POST(
      new Request(
        'https://estuary.example/api/v1/finance/payment-lists/slack',
        {
          method: 'POST',
          body: JSON.stringify({ financeId: 'finance', items }),
        }
      )
    );
    expect(response.status).toBe(200);
    expect(mocks.create).toHaveBeenCalledTimes(2);
    expect(mocks.send).toHaveBeenCalledTimes(2);
    expect(mocks.sent).toHaveBeenCalledTimes(2);
    expect((await response.json()).data.batches).toHaveLength(2);
  });

  it('records a failed Slack delivery for the stored batch', async () => {
    mocks.partition.mockResolvedValue([items]);
    mocks.send.mockRejectedValueOnce(new Error('Slack unavailable'));
    const response = await POST(
      new Request(
        'https://estuary.example/api/v1/finance/payment-lists/slack',
        {
          method: 'POST',
          body: JSON.stringify({ financeId: 'finance', items }),
        }
      )
    );
    expect(response.status).toBe(502);
    expect(mocks.failed).toHaveBeenCalledWith('1', expect.any(Error));
    expect(mocks.sent).not.toHaveBeenCalled();
  });
});
