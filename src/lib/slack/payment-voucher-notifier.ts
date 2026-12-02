import type { PaymentVoucherRecord } from '@/domain/payment-vouchers/types';

type VoucherForNotification = Pick<
  PaymentVoucherRecord,
  'id' | 'voucherNumber'
>;

type SlackResponse = {
  ok?: boolean;
  error?: string;
};

type SlackNotificationOptions = {
  token?: string;
  channelId?: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
};

export type SlackNotificationResult = 'sent' | 'skipped' | 'failed';

function voucherLink(baseUrl: string | undefined, id: string) {
  if (!baseUrl) return null;
  try {
    const base = new URL(baseUrl);
    if (base.protocol !== 'https:') return null;
    return new URL(
      `/beta/payment-vouchers/${encodeURIComponent(id)}`,
      base
    ).toString();
  } catch {
    return null;
  }
}

/** Slack is an optional internal notification; submission must remain successful if delivery fails. */
export async function notifyPaymentVoucherSubmittedToSlack(
  voucher: VoucherForNotification,
  options: SlackNotificationOptions = {}
): Promise<SlackNotificationResult> {
  const token = options.token ?? process.env.SLACK_BOT_TOKEN;
  const channelId = options.channelId ?? process.env.SLACK_TEST_CHANNEL_ID;
  if (!token?.trim() || !channelId?.trim()) return 'skipped';

  const link = voucherLink(
    options.baseUrl ?? process.env.ESTUARY_SLACK_BASE_URL,
    voucher.id
  );
  const text = `Payment Voucher ${voucher.voucherNumber} submitted for Director approval.${link ? ` Open in Estuary: ${link}` : ''}`;

  try {
    const response = await (options.fetchImpl ?? fetch)(
      'https://slack.com/api/chat.postMessage',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token.trim()}`,
          'Content-Type': 'application/json; charset=utf-8',
        },
        body: JSON.stringify({
          channel: channelId.trim(),
          text,
          unfurl_links: false,
          unfurl_media: false,
        }),
        signal: AbortSignal.timeout(5_000),
      }
    );
    const result = (await response.json()) as SlackResponse;
    if (!response.ok || !result.ok) {
      throw new Error(result.error ?? `HTTP ${response.status}`);
    }
    return 'sent';
  } catch (error) {
    console.error(
      `Slack notification failed for Payment Voucher ${voucher.voucherNumber}.`,
      error
    );
    return 'failed';
  }
}
