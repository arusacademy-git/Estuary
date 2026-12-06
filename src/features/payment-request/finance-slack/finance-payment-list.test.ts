import { afterEach, describe, expect, it, vi } from 'vitest';
import { PDFDocument } from 'pdf-lib';

import {
  buildFinancePaymentListPdf,
  sendFinancePaymentListToSlack,
} from './finance-payment-list';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('Finance payment list PDF', () => {
  it('renders a real PDF containing payment rows with Unicode names', async () => {
    const bytes = await buildFinancePaymentListPdf({
      batchId: 'PL-test',
      generatedAt: '2026-12-06T08:00:00.000Z',
      preparedBy: 'Finance',
      items: [
        {
          key: 'PV:one',
          type: 'PV',
          reference: 'PV-1',
          requester: 'Nur Aisyah – Penang',
          projectName: 'Café',
          purpose: 'Travel · December',
          amount: 120.5,
        },
      ],
    });
    expect(bytes.byteLength).toBeGreaterThan(500);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(1);
  });

  it('continues a large payment list onto another page', async () => {
    const bytes = await buildFinancePaymentListPdf({
      batchId: 'PL-many',
      generatedAt: '2026-12-06T08:00:00.000Z',
      preparedBy: 'Finance',
      items: Array.from({ length: 60 }, (_, index) => ({
        key: `INV:${index}`,
        type: 'INV' as const,
        reference: `INV-${index}`,
        requester: 'Staff',
        projectName: 'Programme',
        purpose: 'Supplies',
        amount: 10,
      })),
    });
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBeGreaterThan(1);
  });

  it('uploads the PDF and posts both bank decision buttons in live mode', async () => {
    vi.stubEnv('ESTUARY_SLACK_MODE', 'live');
    vi.stubEnv('SLACK_BOT_TOKEN', 'test-token');
    vi.stubEnv('SLACK_FINANCE_APPROVAL_CHANNEL_ID', 'C123');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        json: async () => ({
          ok: true,
          upload_url: 'https://files.slack.test/upload',
          file_id: 'F123',
        }),
      })
      .mockResolvedValueOnce({ ok: true })
      .mockResolvedValueOnce({ json: async () => ({ ok: true }) })
      .mockResolvedValueOnce({ json: async () => ({ ok: true }) });
    vi.stubGlobal('fetch', fetchMock);
    const result = await sendFinancePaymentListToSlack({
      batchId: 'PL-test',
      generatedAt: '2026-12-06T08:00:00Z',
      preparedBy: 'Finance',
      items: [
        {
          key: 'PV:one',
          type: 'PV',
          reference: 'PV-1',
          requester: 'Staff',
          projectName: 'Project',
          purpose: 'Travel',
          amount: 100,
        },
      ],
    });
    expect(result.mode).toBe('live');
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://slack.com/api/files.getUploadURLExternal'
    );
    expect(fetchMock.mock.calls[1][0]).toBe('https://files.slack.test/upload');
    expect(fetchMock.mock.calls[2][0]).toBe(
      'https://slack.com/api/files.completeUploadExternal'
    );
    const [url, init] = fetchMock.mock.calls[3] as [string, RequestInit];
    expect(url).toBe('https://slack.com/api/chat.postMessage');
    const blocks = JSON.parse(
      (init.body as URLSearchParams).get('blocks') ?? '[]'
    ) as Array<{ elements?: Array<{ action_id: string; value: string }> }>;
    expect(blocks[1].elements?.map((element) => element.action_id)).toEqual([
      'finance_approved_in_bank',
      'finance_return_to_finance',
    ]);
    expect(JSON.parse(blocks[1].elements![0].value)).toEqual({
      batchId: 'PL-test',
    });
  });
});
