import { afterEach, describe, expect, it, vi } from 'vitest';

import { notifyPaymentVoucherSubmittedToSlack } from './payment-voucher-notifier';

const voucher = { id: 'voucher-1', voucherNumber: 'PV-001' };

afterEach(() => vi.restoreAllMocks());

describe('Payment Voucher Slack pilot', () => {
  it('skips delivery when the Slack connection is not configured', async () => {
    const fetchImpl = vi.fn();
    expect(
      await notifyPaymentVoucherSubmittedToSlack(voucher, {
        token: '',
        channelId: 'C0CLK9839N0',
        fetchImpl,
      })
    ).toBe('skipped');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('posts only the reference and approval status to the configured channel', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(Response.json({ ok: true }));
    expect(
      await notifyPaymentVoucherSubmittedToSlack(voucher, {
        token: 'test-bot-token',
        channelId: 'C0CLK9839N0',
        baseUrl: 'https://estuary.example.org',
        fetchImpl,
      })
    ).toBe('sent');

    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://slack.com/api/chat.postMessage');
    expect(init.headers.Authorization).toBe('Bearer test-bot-token');
    expect(JSON.parse(init.body)).toMatchObject({
      channel: 'C0CLK9839N0',
      text: 'Payment Voucher PV-001 submitted for Director approval. Open in Estuary: https://estuary.example.org/beta/payment-vouchers/voucher-1',
      unfurl_links: false,
    });
  });

  it('does not send an unstable or non-HTTPS link', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(Response.json({ ok: true }));
    await notifyPaymentVoucherSubmittedToSlack(voucher, {
      token: 'test-bot-token',
      channelId: 'C0CLK9839N0',
      baseUrl: 'http://localhost:3000',
      fetchImpl,
    });
    expect(JSON.parse(fetchImpl.mock.calls[0][1].body).text).toBe(
      'Payment Voucher PV-001 submitted for Director approval.'
    );
  });

  it('returns failure without throwing when Slack rejects the message', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(Response.json({ ok: false, error: 'not_in_channel' }));
    expect(
      await notifyPaymentVoucherSubmittedToSlack(voucher, {
        token: 'test-bot-token',
        channelId: 'C0CLK9839N0',
        fetchImpl,
      })
    ).toBe('failed');
    expect(errorSpy).toHaveBeenCalledOnce();
  });
});
