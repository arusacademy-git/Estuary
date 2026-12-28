import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  submission: vi.fn(),
  membership: vi.fn(),
  thread: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  transition: vi.fn(),
  transitions: vi.fn(),
  statusDelivery: vi.fn(),
  statusCreate: vi.fn(),
}));

vi.mock('next/server', () => ({ after: vi.fn() }));
vi.mock('@/lib/db/prisma', () => ({
  prisma: {
    submission: { findUnique: mocks.submission },
    userOrgMembership: { findFirst: mocks.membership },
    slackRequestThread: {
      findUnique: mocks.thread,
      create: mocks.create,
      update: mocks.update,
    },
    submissionTransition: {
      findFirst: mocks.transition,
      findMany: mocks.transitions,
    },
    slackRequestStatusDelivery: {
      findUnique: mocks.statusDelivery,
      create: mocks.statusCreate,
    },
  },
}));

import { deliverSlackRequestNotice } from './request-thread';

describe('Slack request thread', () => {
  const oldToken = process.env.SLACK_BOT_TOKEN;
  const oldChannel = process.env.SLACK_TEST_CHANNEL_ID;
  const oldBase = process.env.ESTUARY_SLACK_BASE_URL;
  let stored: {
    submission_id: string;
    channel_id: string;
    message_ts?: string;
    payment_notified_at?: Date;
  } | null;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.SLACK_BOT_TOKEN = 'test-token';
    process.env.SLACK_TEST_CHANNEL_ID = 'C0CLK9839N0';
    process.env.ESTUARY_SLACK_BASE_URL = 'https://estuary.arus.cc';
    stored = null;
    mocks.submission.mockResolvedValue({
      id: 'request-1',
      organization_id: 'org-1',
      payment_type: 'CASH_ADVANCE',
      submission_number: 'CA26-12-05',
      submitted_at: new Date('2026-12-11T07:00:00Z'),
      submitted_by_id: 'user-1',
      submitted_by: { name: 'Aisyah Angullia' },
    });
    mocks.membership.mockResolvedValue({ slack_user_id: 'U123ABC' });
    mocks.thread.mockImplementation(async () => stored);
    mocks.create.mockImplementation(
      async ({ data }: { data: typeof stored }) => {
        stored = data;
        return stored;
      }
    );
    mocks.update.mockImplementation(
      async ({
        data,
      }: {
        data: { payment_notified_at?: Date; message_ts?: string };
      }) => {
        stored = { ...stored!, ...data };
        return stored;
      }
    );
    mocks.transition.mockResolvedValue({
      created_at: new Date('2026-12-11T08:30:00Z'),
    });
    mocks.transitions.mockResolvedValue([]);
    mocks.statusDelivery.mockResolvedValue(null);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ ok: true, ts: '1765440000.000001' }),
      })
    );
  });

  afterEach(() => {
    if (oldToken === undefined) delete process.env.SLACK_BOT_TOKEN;
    else process.env.SLACK_BOT_TOKEN = oldToken;
    if (oldChannel === undefined) delete process.env.SLACK_TEST_CHANNEL_ID;
    else process.env.SLACK_TEST_CHANNEL_ID = oldChannel;
    if (oldBase === undefined) delete process.env.ESTUARY_SLACK_BASE_URL;
    else process.env.ESTUARY_SLACK_BASE_URL = oldBase;
    vi.unstubAllGlobals();
  });

  it('posts one root message and one payment reply with correct elapsed time', async () => {
    await deliverSlackRequestNotice('request-1', 'submitted');
    await deliverSlackRequestNotice('request-1', 'payment');
    await deliverSlackRequestNotice('request-1', 'payment');

    const fetchMock = vi.mocked(fetch);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const root = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    const reply = JSON.parse(String(fetchMock.mock.calls[1][1]?.body));
    expect(root.text).toContain('<@U123ABC>');
    expect(root.text).toContain('CA26-12-05');
    expect(reply.thread_ts).toBe('1765440000.000001');
    expect(reply.text).toContain('1 hour 30 minutes');
    expect(reply.text).toContain('Reconciliation is still required.');
  });

  it('does not send a message for a draft', async () => {
    mocks.submission.mockResolvedValueOnce({
      id: 'draft-1',
      submitted_at: null,
    });
    await deliverSlackRequestNotice('request-1', 'submitted');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('does not start a thread for an older request when its status changes', async () => {
    await deliverSlackRequestNotice('request-1', 'status');
    expect(fetch).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('mentions the assigned Manager after Director approval even when they submitted the PV', async () => {
    mocks.submission.mockResolvedValue({
      id: 'request-1',
      organization_id: 'org-1',
      payment_type: 'PAYMENT_VOUCHER',
      submission_number: 'PV26-12-01',
      submitted_at: new Date('2026-12-11T07:00:00Z'),
      submitted_by_id: 'user-1',
      submitted_by: { name: 'Project Manager' },
    });
    await deliverSlackRequestNotice('request-1', 'submitted');
    mocks.membership.mockClear();
    mocks.transitions.mockResolvedValue([{ id: 'director-approval', action_code: 'APPROVE' }]);
    mocks.transition.mockResolvedValue({
      metadata_json: { snapshot: { requesterRole: 'manager', projectManagerId: 'user-1' } },
    });

    await deliverSlackRequestNotice('request-1', 'status');

    expect(mocks.membership).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ user_id: 'user-1', organization_id: 'org-1' }),
    }));
    const [, reply] = vi.mocked(fetch).mock.calls;
    expect(JSON.parse(String(reply[1]?.body)).text)
      .toContain('Manager notified for information only <@U123ABC>');
  });

  it('skips Director approvals while still replying once for other status changes', async () => {
    const delivered = new Set<string>();
    mocks.transitions.mockResolvedValue([
      { id: 'transition-1', action_code: 'APPROVE_BY_DIRECTOR' },
      { id: 'transition-2', action_code: 'APPROVE' },
      { id: 'transition-3', action_code: 'REVIEW_BY_DIRECTOR' },
      { id: 'transition-4', action_code: 'RETURN_BY_FINANCE' },
    ]);
    mocks.statusDelivery.mockImplementation(
      async ({ where }: { where: { transition_id: string } }) =>
        delivered.has(where.transition_id)
          ? { transition_id: where.transition_id }
          : null
    );
    mocks.statusCreate.mockImplementation(
      async ({ data }: { data: { transition_id: string } }) => {
        delivered.add(data.transition_id);
      }
    );

    await deliverSlackRequestNotice('request-1', 'submitted');
    await deliverSlackRequestNotice('request-1', 'status');
    await deliverSlackRequestNotice('request-1', 'status');

    const fetchMock = vi.mocked(fetch);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1][1]?.body)).toContain(
      'returned by Finance'
    );
    expect(delivered).toEqual(new Set(['transition-4']));
  });
});
