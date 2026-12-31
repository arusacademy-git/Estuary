import { createHash } from 'node:crypto';
import { readFile, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import type { Document } from '@prisma/client';

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

const types: Record<string, string> = {
  'application/pdf': '.pdf',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'text/csv': '.csv',
};

const linkedFields =
  /(?:proof|receipt|attachment)(?:Link|Links|Url|Urls)$|^supportingDocumentLinks$/i;
const fileFields = /^(?:dataUrl|signedPvDataUrl)$/i;

export type EmbeddedFile = {
  name: string;
  source: string;
  location: string;
};

export function collectEmbeddedFiles(
  metadata: unknown,
  source: string
): EmbeddedFile[] {
  const files: EmbeddedFile[] = [];
  function visit(value: unknown, field: string, parent: JsonObject = {}) {
    if (/signature|bankAccount/i.test(field)) return;
    if (Array.isArray(value)) {
      value.forEach((item) => visit(item, field, parent));
      return;
    }
    if (isObject(value)) {
      for (const [key, item] of Object.entries(value)) visit(item, key, value);
      return;
    }
    if (typeof value !== 'string' || !value.trim()) return;
    const fileName = [
      parent.fileName,
      parent.name,
      parent.receiptFileName,
      parent.proofFileName,
      parent.signedPvFileName,
    ].find(
      (name): name is string => typeof name === 'string' && Boolean(name.trim())
    );
    if (
      fileFields.test(field) ||
      linkedFields.test(field) ||
      (fileName && /^(url|href)$/i.test(field))
    ) {
      files.push({ name: fileName ?? field, source, location: value.trim() });
    }
  }
  visit(metadata, '');
  return files;
}

export function decodeExportDataUrl(location: string) {
  const match = /^data:([\w.+/-]+)(;base64)?,([\s\S]*)$/i.exec(location);
  if (!match) throw new Error('Invalid embedded file');
  const [, mime, encoding, data] = match;
  if (encoding && !/^[A-Za-z0-9+/]+={0,2}$/.test(data))
    throw new Error('Invalid embedded file encoding');
  const bytes = encoding
    ? Buffer.from(data, 'base64')
    : Buffer.from(decodeURIComponent(data));
  if (!bytes.length) throw new Error('Empty embedded file');
  return { bytes, extension: types[mime.toLowerCase()] ?? '' };
}

export function exportFileHash(bytes: Uint8Array) {
  return createHash('sha256').update(bytes).digest('hex');
}

export async function readExportDocument(
  document: Pick<
    Document,
    'organization_id' | 'storage_bucket' | 'storage_key' | 'sha256_hash'
  >,
  organizationId: string
) {
  if (
    document.organization_id !== organizationId ||
    document.storage_bucket !== 'local-private'
  )
    throw new Error('Unsupported document storage');
  const root = await realpath(
    process.env.ESTUARY_PRIVATE_STORAGE_ROOT ??
      (process.env.NODE_ENV === 'production'
        ? path.join(tmpdir(), 'estuary-private')
        : path.join(process.cwd(), 'runtime', 'private'))
  );
  const relative = path.relative(
    root,
    path.resolve(root, document.storage_key)
  );
  if (
    !relative ||
    relative === '..' ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative)
  )
    throw new Error('Invalid document path');
  const resolved = await realpath(path.join(root, relative));
  if (!resolved.startsWith(`${root}${path.sep}`))
    throw new Error('Invalid document path');
  const bytes = await readFile(resolved);
  if (
    !bytes.length ||
    (document.sha256_hash && document.sha256_hash !== exportFileHash(bytes))
  )
    throw new Error('Document content could not be verified');
  return bytes;
}

export function archivePathSegment(name: string) {
  const segment = name
    .normalize('NFC')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
    .trim()
    .replace(/^[.]+|[. ]+$/g, '')
    .slice(0, 150)
    .replace(/[. ]+$/g, '');
  if (!segment) return 'unnamed';
  return /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(segment)
    ? `_${segment}`
    : segment;
}

export function exportCsv(rows: ReadonlyArray<ReadonlyArray<string | number>>) {
  return (
    rows
      .map((row) =>
        row
          .map((cell) => {
            const value = String(cell);
            const safe =
              /^[\s]*[=+\-@]/.test(value) && typeof cell === 'string'
                ? `'${value}`
                : value;
            return `"${safe.replaceAll('"', '""')}"`;
          })
          .join(',')
      )
      .join('\r\n') + '\r\n'
  );
}
