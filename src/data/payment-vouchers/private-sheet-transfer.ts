import { createHash } from "node:crypto";

import type { BulkVoucherActor } from "./bulk-voucher-job";
import { prisma } from "@/lib/db/prisma";

const jobType = "PV_PRIVATE_SHEET";
const transferId = (actor: BulkVoucherActor, sheetKey: string) =>
  `pv-transfer-${createHash("sha256").update(JSON.stringify([actor.organizationId, actor.userId, sheetKey])).digest("hex")}`;

export async function stagePrivatePvSheet(actor: BulkVoucherActor, sheetKey: string, csv: string) {
  const id = transferId(actor, sheetKey);
  const now = new Date();
  const payload = { csv };
  const expiresAt = new Date(now.getTime() + 30 * 60_000);
  await prisma.$transaction([
    prisma.jobQueue.deleteMany({ where: { job_type: jobType, available_at: { lt: now } } }),
    prisma.jobQueue.upsert({
      where: { id },
      update: { payload_json: payload, available_at: expiresAt },
      create: {
        id, organization_id: actor.organizationId, job_type: jobType,
        payload_json: payload, available_at: expiresAt,
      },
    }),
  ]);
}

export async function readPrivatePvSheet(actor: BulkVoucherActor, sheetKey: string) {
  const id = transferId(actor, sheetKey);
  const now = new Date();
  const job = await prisma.jobQueue.findFirst({
    where: { id, organization_id: actor.organizationId, job_type: jobType, available_at: { gt: now } },
    select: { payload_json: true },
  });
  return (job?.payload_json as { csv?: string } | undefined)?.csv ?? null;
}
