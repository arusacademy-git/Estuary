import { mkdtemp, rmdir, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  list: vi.fn(),
  record: vi.fn(),
  render: vi.fn(),
}));

vi.mock('@/auth', () => ({ auth: mocks.auth }));
vi.mock('@/lib/db/prisma', () => ({
  prisma: { submission: { findMany: mocks.list, findFirst: mocks.record } },
}));
vi.mock('@/data/administration/payment-export-forms', () => ({
  renderPaymentExportForm: mocks.render,
}));

import { GET } from './route';

function request(params = 'from=2026-12-10&to=2026-12-12&type=CASH_ADVANCE') {
  return new Request(
    `https://estuary.example/api/v1/administration/payment-export?${params}`
  );
}

function readZip(bytes: Buffer) {
  const entries = new Map<string, Buffer>();
  const header = Buffer.from([0x50, 0x4b, 0x01, 0x02]);
  let offset = bytes.indexOf(header);
  while (offset >= 0 && bytes.subarray(offset, offset + 4).equals(header)) {
    const nameLength = bytes.readUInt16LE(offset + 28);
    const extraLength = bytes.readUInt16LE(offset + 30);
    const commentLength = bytes.readUInt16LE(offset + 32);
    const name = bytes.toString('utf-8', offset + 46, offset + 46 + nameLength);
    const local = bytes.readUInt32LE(offset + 42);
    const start =
      local +
      30 +
      bytes.readUInt16LE(local + 26) +
      bytes.readUInt16LE(local + 28);
    const compressed = bytes.subarray(
      start,
      start + bytes.readUInt32LE(offset + 20)
    );
    entries.set(
      name,
      bytes.readUInt16LE(offset + 10) === 8
        ? inflateRawSync(compressed)
        : compressed
    );
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

function base64File(fileName: string, contents: string) {
  return {
    fileName,
    dataUrl: `data:application/pdf;base64,${Buffer.from(contents).toString('base64')}`,
  };
}

describe('Admin completed payment export', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.auth.mockResolvedValue({
      user: { isAdministrator: true, organizationId: 'arus-org' },
    });
  });

  it('requires an administrator before querying any payment records', async () => {
    mocks.auth.mockResolvedValueOnce(null);
    expect((await GET(request())).status).toBe(401);
    mocks.auth.mockResolvedValueOnce({
      user: { isAdministrator: false, organizationId: 'arus-org' },
    });
    expect((await GET(request())).status).toBe(403);
    expect(mocks.list).not.toHaveBeenCalled();
  });

  it('rejects invalid dates, reversed dates and unsupported payment types', async () => {
    for (const params of [
      'from=2026-02-30&to=2026-12-12&type=CASH_ADVANCE',
      'from=2026-12-12&to=2026-12-11&type=CASH_ADVANCE',
      'from=2026-12-10&to=2026-12-12&type=invalid',
    ]) {
      expect((await GET(request(params))).status).toBe(400);
    }
    expect(mocks.list).not.toHaveBeenCalled();
  });

  it('streams a folder with the forms, payment proof and reconciliation attachments', async () => {
    const closed = new Date('2026-12-12T15:59:00Z');
    mocks.list
      .mockResolvedValueOnce([{ id: 'ca-id' }])
      .mockResolvedValueOnce([]);
    mocks.record.mockResolvedValueOnce({
      payment_type: 'CASH_ADVANCE',
      submission_number: 'CA26-12-10',
      submitted_by: { name: 'Requester' },
      current_state_code: 'COMPLETED',
      closed_at: closed,
      total_amount: '353.00',
      currency: 'MYR',
      evidence: [],
      lines: [],
      transitions: [
        {
          created_at: closed,
          action_code: 'COMPLETE',
          actor_type: 'INTERNAL_USER',
          from_state_code: 'PENDING_FINANCE_RECONCILIATION',
          to_state_code: 'COMPLETED',
          metadata_json: {
            transactionProof: base64File('Bank proof.pdf', 'bank proof'),
            reconciliation: {
              balanceReturnProof: base64File(
                'Balance return.pdf',
                'return proof'
              ),
              participantProof: base64File(
                'Participant proof.pdf',
                'participant proof'
              ),
              expenses: [
                { receipt: base64File('../Receipt.pdf', 'uploaded receipt') },
                { receiptLink: 'https://drive.google.com/file/d/fixture' },
              ],
            },
          },
        },
      ],
    });
    mocks.render.mockResolvedValue({
      name: 'cash-advance-forms.pdf',
      bytes: Buffer.from('signed forms'),
    });

    const response = await GET(request());
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('application/zip');
    const archive = readZip(Buffer.from(await response.arrayBuffer()));
    for (const [name, contents] of [
      ['cash-advance-forms.pdf', 'signed forms'],
      ['Bank proof.pdf', 'bank proof'],
      ['Balance return.pdf', 'return proof'],
      ['Participant proof.pdf', 'participant proof'],
      ['_Receipt.pdf', 'uploaded receipt'],
    ])
      expect(archive.get(`CA26-12-10/${name}`)?.toString()).toBe(contents);
    expect(archive.has('CA26-12-10/approval-history.csv')).toBe(true);
    expect(archive.get('index.csv')?.toString()).toContain(
      '"CA26-12-10","5","1"'
    );
    expect(archive.get('files.csv')?.toString()).toContain(
      '"External link","https://drive.google.com/file/d/fixture"'
    );
    expect(mocks.list).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organization_id: 'arus-org',
          payment_type: { in: ['CASH_ADVANCE'] },
          AND: expect.arrayContaining([
            expect.objectContaining({
              OR: expect.arrayContaining([
                {
                  closed_at: {
                    gte: new Date('2026-12-09T16:00:00Z'),
                    lt: new Date('2026-12-12T16:00:00Z'),
                  },
                },
              ]),
            }),
          ]),
        }),
      })
    );
  });

  it('includes a stored signed PV and reports inaccessible evidence without reading another organization’s files', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'estuary-export-test-'));
    const file = path.join(root, 'signed.pdf');
    await writeFile(file, 'original signed PDF');
    vi.stubEnv('ESTUARY_PRIVATE_STORAGE_ROOT', root);
    try {
      mocks.list
        .mockResolvedValueOnce([{ id: 'pv-id' }])
        .mockResolvedValueOnce([]);
      mocks.record.mockResolvedValueOnce({
        payment_type: 'PAYMENT_VOUCHER',
        submission_number: 'PV-2026-0016',
        submitted_by: { name: 'Requester' },
        current_state_code: 'COMPLETED',
        closed_at: new Date('2026-12-10T01:00:00Z'),
        total_amount: '5.00',
        currency: 'MYR',
        lines: [],
        transitions: [],
        evidence: [
          {
            document_id: 'signed',
            evidence_type_code: 'SIGNED_DOCUMENT',
            document: {
              organization_id: 'arus-org',
              storage_bucket: 'local-private',
              storage_key: 'signed.pdf',
              original_file_name: 'signed.pdf',
            },
          },
          {
            document_id: 'wrong-org',
            evidence_type_code: 'PAYMENT_PROOF',
            document: {
              organization_id: 'another-org',
              storage_bucket: 'local-private',
              storage_key: 'signed.pdf',
              original_file_name: 'proof.pdf',
            },
          },
        ],
      });

      const response = await GET(
        request(
          'from=2026-12-10&to=2026-12-10&type=PAYMENT_VOUCHER&type=CASH_ADVANCE'
        )
      );
      const archive = readZip(Buffer.from(await response.arrayBuffer()));
      expect(archive.get('PV-2026-0016/signed.pdf')?.toString()).toBe(
        'original signed PDF'
      );
      expect(archive.has('PV-2026-0016/proof.pdf')).toBe(false);
      expect(archive.get('files.csv')?.toString()).toContain(
        '"proof.pdf","PAYMENT_PROOF","Unavailable"'
      );
      expect(mocks.render).not.toHaveBeenCalled();
      expect(mocks.list.mock.calls[0][0].where.payment_type.in).toEqual([
        'PAYMENT_VOUCHER',
        'CASH_ADVANCE',
      ]);
    } finally {
      vi.unstubAllEnvs();
      await unlink(file);
      await rmdir(root);
    }
  });
});
