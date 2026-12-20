import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Prisma } from "@prisma/client";

import {
  PETTY_CASH_SUPPORTING_MAX_BYTES,
  type PettyCashSupportingUpload,
} from "@/domain/payment-requests/petty-cash/types";

const root = path.resolve(process.env.ESTUARY_PRIVATE_STORAGE_ROOT ??
  (process.env.NODE_ENV === "production" ? path.join(tmpdir(), "estuary-private") : path.join(process.cwd(), "runtime", "private")));
const directory = path.join(root, "petty-cash-support");

export function decodePettyCashSupportingUpload(upload: PettyCashSupportingUpload) {
  const match = /^data:(application\/pdf|image\/png|image\/jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(upload.dataUrl);
  if (!match || match[1] !== upload.mimeType || match[2].length > 4 * Math.ceil(PETTY_CASH_SUPPORTING_MAX_BYTES / 3)) {
    throw new Error("Upload a PDF, JPG or PNG no larger than 2.5 MB.");
  }
  const bytes = Buffer.from(match[2], "base64");
  const signature = {
    "application/pdf": Buffer.from("%PDF-"),
    "image/png": Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    "image/jpeg": Buffer.from([255, 216, 255]),
  }[upload.mimeType];
  if (bytes.length > PETTY_CASH_SUPPORTING_MAX_BYTES || !bytes.subarray(0, signature.length).equals(signature)) {
    throw new Error("The supporting document content does not match its file type or size limit.");
  }
  return bytes;
}

export async function withPettyCashSupportingUpload<T>(
  upload: PettyCashSupportingUpload | null | undefined,
  organizationId: string,
  requesterId: string,
  run: (document?: Prisma.DocumentUncheckedCreateInput) => Promise<T>,
) {
  if (!upload) return run();
  const bytes = decodePettyCashSupportingUpload(upload);
  const key = randomUUID();
  const filePath = path.join(directory, key);
  await mkdir(directory, { recursive: true });
  try {
    await writeFile(filePath, bytes, { flag: "wx" });
    return await run({
      organization_id: organizationId,
      uploaded_by_id: requesterId,
      storage_bucket: "local-private",
      storage_key: "petty-cash-support/" + key,
      document_type: "SUPPORTING_DOC",
      original_file_name: upload.fileName,
      mime_type: upload.mimeType,
      file_size_bytes: bytes.length,
    });
  } catch (error) {
    await unlink(filePath).catch(() => undefined);
    throw error;
  }
}

export function readPettyCashSupportingFile(key: string) {
  if (!/^petty-cash-support\/[0-9a-f-]{36}$/.test(key)) {
    throw new Error("Invalid Petty Cash supporting document path.");
  }
  return readFile(path.join(root, key));
}
