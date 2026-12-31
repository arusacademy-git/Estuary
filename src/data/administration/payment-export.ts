import { once } from 'node:events';
import path from 'node:path';
import { Readable } from 'node:stream';

import type { PaymentType, Prisma } from '@prisma/client';
import archiver from 'archiver';

import type { PaymentExportType } from '@/features/administration/payment-export-options';
import { prisma } from '@/lib/db/prisma';

import {
  archivePathSegment,
  collectEmbeddedFiles,
  decodeExportDataUrl,
  exportCsv,
  exportFileHash,
  readExportDocument,
} from './payment-export-files';
import { renderPaymentExportForm } from './payment-export-forms';

const claimTypes: PaymentType[] = [
  'EXPENSE_CLAIM',
  'INTERNET_COMMUTE_CLAIM',
  'MEDICAL_CLAIM',
  'MILEAGE_CLAIM',
  'PD_CLAIM',
  'TECH_CLAIM',
];
const completedCodes = ['COMPLETED', 'RECONCILED', 'CLOSED'];

export function paymentExportDateBounds(from: string, to: string) {
  return {
    gte: new Date(`${from}T00:00:00+08:00`),
    lt: new Date(Date.parse(`${to}T00:00:00+08:00`) + 86_400_000),
  };
}

function exportWhere(
  organizationId: string,
  categories: PaymentExportType[],
  bounds: ReturnType<typeof paymentExportDateBounds>
): Prisma.SubmissionWhereInput {
  return {
    organization_id: organizationId,
    payment_type: {
      in: categories.flatMap((type) =>
        type === 'CLAIM' ? claimTypes : [type]
      ),
    },
    AND: [
      {
        OR: [
          { current_state_group: 'COMPLETE' },
          { current_state_code: { in: completedCodes } },
        ],
      },
      {
        OR: [
          { closed_at: bounds },
          {
            closed_at: null,
            transitions: {
              some: {
                to_state_code: { in: completedCodes },
                created_at: bounds,
              },
            },
          },
          {
            closed_at: null,
            updated_at: bounds,
            transitions: {
              none: {
                to_state_code: { in: completedCodes },
              },
            },
          },
        ],
      },
    ],
  };
}

const recordInclude = {
  submitted_by: { select: { name: true } },
  transitions: { orderBy: [{ created_at: 'asc' }, { id: 'asc' }] },
  evidence: {
    orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
    include: { document: true },
  },
  lines: {
    orderBy: { line_number: 'asc' },
    include: {
      project: { select: { code: true } },
      gl_account: { select: { code: true } },
    },
  },
  pv_detail: {
    select: {
      signed_document_id: true,
      payment_proof_document_id: true,
      issued_document_id: true,
    },
  },
  invoice_detail: { select: { payment_proof_document_id: true } },
} satisfies Prisma.SubmissionInclude;

function uniqueName(preferred: string, names: Set<string>) {
  const cleaned = archivePathSegment(preferred);
  const extension = path.extname(cleaned);
  const base = cleaned.slice(0, cleaned.length - extension.length);
  let candidate = cleaned;
  for (let suffix = 2; names.has(candidate.toLowerCase()); suffix++)
    candidate = `${base}-${suffix}${extension}`;
  names.add(candidate.toLowerCase());
  return candidate;
}

export function createPaymentExport(
  organizationId: string,
  from: string,
  to: string,
  categories: PaymentExportType[],
  signal: AbortSignal
) {
  const archive = archiver('zip', { forceZip64: true, zlib: { level: 1 } });
  const cancellation = new AbortController();
  archive.once('close', () => cancellation.abort());
  const cancel = () => {
    cancellation.abort();
    archive.destroy();
  };
  signal.addEventListener('abort', cancel, { once: true });
  archive.once('close', () => signal.removeEventListener('abort', cancel));
  if (signal.aborted) cancel();

  async function append(name: string, data: string | Uint8Array) {
    cancellation.signal.throwIfAborted();
    const written = once(archive, 'entry', { signal: cancellation.signal });
    archive.append(typeof data === 'string' ? data : Buffer.from(data), {
      name,
    });
    await written;
  }

  async function writeArchive() {
    const bounds = paymentExportDateBounds(from, to);
    const where = exportWhere(organizationId, categories, bounds);
    const folders = new Set<string>();
    const index: Array<Array<string | number>> = [
      [
        'Reference',
        'Payment type',
        'Requester',
        'Completed at (UTC)',
        'Date source',
        'Status',
        'Amount',
        'Currency',
        'Folder',
        'Documents included',
        'Needs review',
      ],
    ];
    const files: string[][] = [
      ['Reference', 'Name', 'Source', 'Result', 'Notes or external link'],
    ];
    let after: string | undefined;

    for (;;) {
      cancellation.signal.throwIfAborted();
      const page = await prisma.submission.findMany({
        where: { ...where, ...(after ? { id: { gt: after } } : {}) },
        orderBy: { id: 'asc' },
        take: 50,
        select: { id: true },
      });
      if (!page.length) break;
      for (const { id } of page) {
        cancellation.signal.throwIfAborted();
        const record = await prisma.submission.findFirst({
          where: { ...where, id },
          include: recordInclude,
        });
        if (!record) continue;
        const completed = record.transitions.findLast((transition) =>
          completedCodes.includes(transition.to_state_code)
        );
        const effectiveDate =
          record.closed_at ?? completed?.created_at ?? record.updated_at;
        if (effectiveDate < bounds.gte || effectiveDate >= bounds.lt) continue;
        const reference = record.submission_number ?? record.id;
        const folder = uniqueName(reference, folders);
        const names = new Set(['record.csv', 'approval-history.csv']);
        const exportedFiles = new Set<string>();
        const knownLinks = new Set<string>();
        let included = 0;
        let issues = 0;
        let hasSignedVoucher = false;

        function report(
          name: string,
          source: string,
          result: string,
          notes: string
        ) {
          files.push([reference, name, source, result, notes]);
          if (result !== 'Included') issues++;
        }

        async function attach(
          preferred: string,
          bytes: Uint8Array,
          source: string,
          note?: string
        ) {
          const key = `${archivePathSegment(preferred).toLowerCase()}/${exportFileHash(bytes)}`;
          if (exportedFiles.has(key)) return;
          const name = `${folder}/${uniqueName(preferred, names)}`;
          await append(name, bytes);
          exportedFiles.add(key);
          included++;
          report(
            name,
            source,
            note ? 'Included with a warning' : 'Included',
            note ?? ''
          );
        }

        await append(
          `${folder}/record.csv`,
          exportCsv([
            [
              'Reference',
              'Payment type',
              'Requester',
              'Status',
              'Total',
              'Currency',
              'Description',
            ],
            [
              reference,
              record.payment_type,
              record.submitted_by.name,
              record.current_state_code,
              Number(record.total_amount),
              record.currency,
              record.description ?? '',
            ],
            [],
            ['Line', 'Description', 'Amount', 'Project', 'Account'],
            ...record.lines.map((line) => [
              line.line_number,
              line.description ?? '',
              Number(line.amount),
              line.project?.code ?? '',
              line.gl_account?.code ?? '',
            ]),
          ])
        );
        await append(
          `${folder}/approval-history.csv`,
          exportCsv([
            [
              'Date (UTC)',
              'Action',
              'From',
              'To',
              'Actor type',
              'Actor ID',
              'Reason',
            ],
            ...record.transitions.map((transition) => [
              transition.created_at.toISOString(),
              transition.action_code,
              transition.from_state_code,
              transition.to_state_code,
              transition.actor_type,
              transition.actor_user_id ?? '',
              transition.reason_text ?? '',
            ]),
          ])
        );

        const documents = new Map(
          record.evidence.map((entry) => [
            entry.document_id,
            { document: entry.document, kind: entry.evidence_type_code },
          ])
        );
        const references = [
          [record.pv_detail?.signed_document_id, 'SIGNED_DOCUMENT'],
          [record.pv_detail?.issued_document_id, 'GENERATED_PDF'],
          [record.pv_detail?.payment_proof_document_id, 'PAYMENT_PROOF'],
          [record.invoice_detail?.payment_proof_document_id, 'PAYMENT_PROOF'],
        ] as const;
        for (const [documentId, kind] of references) {
          if (!documentId || documents.has(documentId)) continue;
          const document = await prisma.document.findFirst({
            where: { id: documentId, organization_id: organizationId },
          });
          if (document) documents.set(documentId, { document, kind });
          else
            report(
              kind,
              'Stored evidence',
              'Unavailable',
              'Document record is missing.'
            );
        }
        for (const { document, kind } of documents.values()) {
          if (
            document.document_type === 'SIGNATURE_IMAGE' ||
            kind === 'SIGNATURE_IMAGE'
          )
            continue;
          const bytes = await readExportDocument(
            document,
            organizationId
          ).catch(() => null);
          if (!bytes) {
            report(
              document.original_file_name,
              kind,
              'Unavailable',
              'Stored file is missing or failed verification.'
            );
            continue;
          }
          await attach(document.original_file_name, bytes, kind);
          if (
            kind === 'SIGNED_DOCUMENT' ||
            document.id === record.pv_detail?.signed_document_id
          )
            hasSignedVoucher = true;
        }

        if (!hasSignedVoucher) {
          const form = await renderPaymentExportForm({
            id,
            organizationId,
            paymentType: record.payment_type,
          }).catch(() => {
            report(
              'Payment form',
              'Generated form',
              'Unavailable',
              'The saved form could not be rendered.'
            );
          });
          if (form)
            await attach(form.name, form.bytes, 'Generated form', form.note);
        }

        async function addEmbedded(metadata: unknown, source: string) {
          for (const entry of collectEmbeddedFiles(metadata, source)) {
            if (/^https?:\/\//i.test(entry.location)) {
              if (!knownLinks.has(entry.location)) {
                knownLinks.add(entry.location);
                report(
                  entry.name,
                  entry.source,
                  'External link',
                  entry.location
                );
              }
              continue;
            }
            let decoded: ReturnType<typeof decodeExportDataUrl>;
            try {
              decoded = decodeExportDataUrl(entry.location);
            } catch {
              report(
                entry.name,
                entry.source,
                'Unavailable',
                'Attachment content could not be read.'
              );
              continue;
            }
            const name = path.extname(entry.name)
              ? entry.name
              : entry.name + decoded.extension;
            await attach(name, decoded.bytes, entry.source);
          }
        }
        for (const transition of record.transitions)
          await addEmbedded(transition.metadata_json, transition.action_code);
        if (record.payment_type === 'PETTY_CASH_TOPUP') {
          const ledger = await prisma.pettyCashEntry.findMany({
            where: {
              topup_submission_id: id,
              float: { organization_id: organizationId },
            },
            select: { receipt_url: true, entry_type: true },
          });
          for (const entry of ledger)
            await addEmbedded(
              {
                proofLink: entry.receipt_url,
                fileName: `ledger-${entry.entry_type.toLowerCase()}`,
              },
              'Petty Cash ledger'
            );
        }

        index.push([
          reference,
          record.payment_type,
          record.submitted_by.name,
          effectiveDate.toISOString(),
          record.closed_at
            ? 'Closed date'
            : completed
              ? 'Completion transition'
              : 'Last update (legacy)',
          record.current_state_code,
          Number(record.total_amount),
          record.currency,
          folder,
          included,
          issues,
        ]);
      }
      after = page.at(-1)?.id;
    }

    await append('index.csv', exportCsv(index));
    await append('files.csv', exportCsv(files));
    await append(
      'README.txt',
      [
        `Completed payments from ${from} through ${to} (Malaysia time).`,
        'Index.csv lists the exported requests. Files.csv lists available files, unavailable files, and external links that require separate access.',
        index.length === 1
          ? 'No completed payments matched this selection.'
          : '',
        'Payment records are unchanged by this download.',
      ]
        .filter(Boolean)
        .join('\r\n')
    );
    await archive.finalize();
  }

  const body = Readable.toWeb(archive) as ReadableStream<Uint8Array>;
  void writeArchive().catch((error: unknown) => {
    if (!cancellation.signal.aborted) {
      console.error('Payment archive export failed.', error);
      archive.destroy(new Error('The payment export could not be completed.'));
    }
  });
  return body;
}
