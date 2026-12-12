import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  after: vi.fn(),
  verify: vi.fn(),
  modal: vi.fn(),
  report: vi.fn(),
  director: vi.fn(),
  decide: vi.fn(),
}));
vi.mock('next/server', () => ({ after: mocks.after }));
vi.mock(
  '@/features/payment-request/finance-slack/finance-payment-list',
  () => ({
    verifySlackSignature: mocks.verify,
    openFinanceReturnModal: mocks.modal,
    reportFinanceSlackDecision: mocks.report,
  })
);
vi.mock('@/features/payment-request/finance-slack/finance-slack-batch', () => ({
  directorForSlackUser: mocks.director,
  decideFinanceSlackBatch: mocks.decide,
}));

import { POST } from './route';

function request(payload: object) {
  return new Request(
    'https://estuary.example/api/v1/finance/payment-lists/slack/actions',
    {
      method: 'POST',
      body: new URLSearchParams({ payload: JSON.stringify(payload) }),
    }
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.verify.mockReturnValue(true);
  mocks.director.mockReturnValue('director');
  mocks.decide.mockResolvedValue({ count: 2, alreadyApplied: false });
});

describe('Slack payment-list actions', () => {
  it('acknowledges an approval before processing and then applies the stored batch', async () => {
    const response = await POST(
      request({
        type: 'block_actions',
        user: { id: 'U123' },
        response_url: 'https://hooks.slack.com/response',
        actions: [
          {
            action_id: 'finance_approved_in_bank',
            value: JSON.stringify({ batchId: 'PL-one' }),
          },
        ],
      })
    );
    expect(response.status).toBe(200);
    expect(mocks.director).toHaveBeenCalledWith('U123', 'PL-one');
    expect(mocks.decide).not.toHaveBeenCalled();
    expect(mocks.after).toHaveBeenCalledTimes(1);
    await mocks.after.mock.calls[0][0]();
    expect(mocks.decide).toHaveBeenCalledWith(
      'PL-one',
      'director',
      'APPROVED_IN_BANK',
      'U123',
      undefined
    );
    expect(mocks.report).toHaveBeenCalledWith(
      expect.stringContaining('2 payments approved'),
      'U123',
      'https://hooks.slack.com/response'
    );
  });

  it('opens a reason modal and applies its return to the whole batch', async () => {
    const open = await POST(
      request({
        type: 'block_actions',
        user: { id: 'U123' },
        trigger_id: 'trigger',
        actions: [
          {
            action_id: 'finance_return_to_finance',
            value: JSON.stringify({ batchId: 'PL-one' }),
          },
        ],
      })
    );
    expect(open.status).toBe(200);
    expect(mocks.modal).toHaveBeenCalledWith('trigger', 'PL-one');
    const submit = await POST(
      request({
        type: 'view_submission',
        user: { id: 'U123' },
        view: {
          callback_id: 'finance_return_payment_list',
          private_metadata: 'PL-one',
          state: {
            values: { return_reason: { reason: { value: 'Wrong amount' } } },
          },
        },
      })
    );
    expect(submit.status).toBe(200);
    await mocks.after.mock.calls[0][0]();
    expect(mocks.decide).toHaveBeenCalledWith(
      'PL-one',
      'director',
      'RETURN_TO_FINANCE',
      'U123',
      'Wrong amount'
    );
  });

  it('rejects a request with an invalid Slack signature', async () => {
    mocks.verify.mockReturnValue(false);
    const response = await POST(request({ user: { id: 'U123' } }));
    expect(response.status).toBe(401);
    expect(mocks.after).not.toHaveBeenCalled();
  });
});
