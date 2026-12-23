import { createHash, randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import type { z } from "zod";

import { auth } from "@/auth";
import { createPaymentVoucherInDatabase } from "@/data/payment-vouchers/prisma-payment-voucher-repository";
import { bulkVoucherSheetKey, type BulkVoucherResult } from "@/domain/payment-vouchers/bulk-voucher-job";
import type { createPaymentVoucherSchema } from "@/domain/payment-vouchers/submission-schema";
import { hiddenProjectCodes } from "@/lib/administration/subproject-directory";
import { prisma } from "@/lib/db/prisma";
import { deliverSlackRequestNotice } from "@/lib/slack/request-thread";
import { normalizeNumericIdentifier } from "@/shared/payment-identity-validation";

const jobType = "SUBMIT_BULK_PV";
const noticeType = "NOTIFY_BULK_PV_SUBMITTED";
const leaseMs = 110_000;
const workTimeMs = 95_000;
const groupSize = 15;

export type BulkVoucherActor = { userId: string; organizationId: string };
type Voucher = z.output<typeof createPaymentVoucherSchema>;
type JobItem = BulkVoucherResult["items"][number] & {
  submissionId: string;
  sourceRowKey?: string;
  voucher?: Voucher;
};
type JobPayload = { actorId: string; sheetKey?: string; draftId?: string; items: JobItem[] };

function digest(values: unknown[]) {
  return createHash("sha256").update(JSON.stringify(values)).digest("hex");
}

function payloadJson(payload: JobPayload): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(payload));
}

export async function signedInBulkVoucherActor() {
  const actor = (await auth())?.user;
  if (!actor) return null;
  return await canSubmitBulkVouchers(actor) ? actor : null;
}

export async function canSubmitBulkVouchers(actor: BulkVoucherActor) {
  return Boolean(await prisma.userOrgMembership.findFirst({
    where: {
      organization_id: actor.organizationId,
      user_id: actor.userId,
      is_active: true,
      membership_status: "ACTIVE",
      roles: { some: { role: { in: ["STAFF", "MANAGER", "FINANCE_ADMIN"] } } },
    },
    select: { id: true },
  }));
}

function ownedJobs(actor: BulkVoucherActor) {
  return {
    organization_id: actor.organizationId,
    job_type: jobType,
    payload_json: { path: ["actorId"], equals: actor.userId },
  } satisfies Prisma.JobQueueWhereInput;
}

function result(job: { id: string; status: string; locked_at: Date | null; payload_json: Prisma.JsonValue }): BulkVoucherResult {
  const payload = job.payload_json as unknown as JobPayload;
  const status = job.status as BulkVoucherResult["status"];
  return {
    id: job.id, status,
    canResume: status === "PENDING" || status === "FAILED" ||
      (status === "RUNNING" && (!job.locked_at || Date.now() - job.locked_at.getTime() >= leaseMs)),
    items: payload.items.map(({ number, recipientName, voucherId, voucherNumber, error }) =>
      ({ number, recipientName, voucherId, voucherNumber, error })),
  };
}

export async function getBulkVoucherJob(actor: BulkVoucherActor, id?: string) {
  const job = await prisma.jobQueue.findFirst({
    where: { ...ownedJobs(actor), ...(id ? { id } : {}) },
    orderBy: { created_at: "desc" },
  });
  return job ? result(job) : null;
}

async function preflight(actor: BulkVoucherActor, vouchers: Voucher[], fromGoogleSheet: boolean) {
  const [projects, directors, accounts] = await Promise.all([
    prisma.project.findMany({
      where: { organization_id: actor.organizationId, is_active: true, is_archived: false, code: { notIn: hiddenProjectCodes, in: [...new Set(vouchers.map((voucher) => voucher.division.trim().toUpperCase()))] } },
      select: { code: true, subprojects: { where: { is_active: true }, select: { suffix: true } } },
    }),
    prisma.userOrgMembership.findMany({
      where: {
        organization_id: actor.organizationId, is_active: true, membership_status: "ACTIVE",
        user_id: { in: [...new Set(vouchers.map((voucher) => voucher.directorId))] },
        roles: { some: { role: "DIRECTOR" } },
      },
      select: { user_id: true },
    }),
    fromGoogleSheet ? prisma.glAccount.findMany({
      where: {
        organization_id: actor.organizationId,
        is_active: true,
        code: { in: [...new Set(vouchers.flatMap((voucher) => voucher.lines.map(({ accountCode }) => accountCode)))] },
      },
      select: { code: true },
    }) : [],
  ]);
  const byProject = new Map(projects.map((project) => [project.code, project]));
  const activeDirectors = new Set(directors.map(({ user_id }) => user_id));
  const activeAccounts = new Set(accounts.map(({ code }) => code));
  const errors: string[] = [];
  for (const [index, voucher] of vouchers.entries()) {
    const project = byProject.get(voucher.division.trim().toUpperCase());
    if (!project) errors.push(`Voucher ${index + 1}: choose an active project.`);
    if (!activeDirectors.has(voucher.directorId)) errors.push(`Voucher ${index + 1}: choose an active Director.`);
    if (fromGoogleSheet && voucher.projectSubCode && project && !project.subprojects.some(({ suffix }) => suffix === voucher.projectSubCode))
      errors.push(`Voucher ${index + 1}: choose an active subproject for this project.`);
    if (fromGoogleSheet && voucher.lines.some(({ accountCode }) => !activeAccounts.has(accountCode)))
      errors.push(`Voucher ${index + 1}: choose an active accounting code.`);
    if (voucher.lines.reduce((total, line) => total + line.quantity * line.unitAmount + line.taxAmount, 0) <= 0)
      errors.push(`Voucher ${index + 1}: the total must be greater than RM 0.00.`);
  }
  if (errors.length) throw new Error(errors.join(" "));
}

export async function startBulkVoucherJob(actor: BulkVoucherActor, input: {
  requestId: string; sourceUrl?: string; draftId?: string;
  rows: { voucher: Voucher; sourceRowKey?: string }[];
}) {
  const id = `pv-bulk-${digest([actor.organizationId, actor.userId, input.requestId])}`;
  const existing = await getBulkVoucherJob(actor, id);
  if (existing) return existing;
  const sheetKey = input.sourceUrl ? bulkVoucherSheetKey(input.sourceUrl) : undefined;
  await preflight(actor, input.rows.map(({ voucher }) => voucher), Boolean(sheetKey));
  const occurrences = new Map<string, number>();
  const rowKeys = new Set<string>();
  const items = input.rows.map(({ voucher, sourceRowKey }, index) => {
    if (sourceRowKey && rowKeys.has(sourceRowKey)) throw new Error("Two vouchers have the same Estuary row key.");
    if (sourceRowKey) rowKeys.add(sourceRowKey);
    const normalized = { ...voucher, recipientIc: normalizeNumericIdentifier(voucher.recipientIc ?? "") };
    const fingerprint = digest([normalized]);
    const occurrence = (occurrences.get(fingerprint) ?? 0) + 1;
    occurrences.set(fingerprint, occurrence);
    const key = sheetKey
      ? [actor.organizationId, sheetKey, sourceRowKey ?? [actor.userId, fingerprint, occurrence]]
      : [id, index];
    return {
      number: index + 1, recipientName: voucher.recipientName, sourceRowKey,
      submissionId: `pv-row-${digest(key)}`, voucher: normalized,
    };
  });
  const job = await prisma.jobQueue.upsert({
    where: { id }, update: {},
    create: {
      id, job_type: jobType, organization_id: actor.organizationId,
      payload_json: payloadJson({ actorId: actor.userId, sheetKey, draftId: input.draftId, items }),
    },
  });
  return result(job);
}

async function existingVoucher(actor: BulkVoucherActor, submissionId: string) {
  const match = await prisma.submission.findUnique({
    where: { id: submissionId },
    select: { id: true, organization_id: true, submitted_by_id: true, payment_type: true, submission_number: true },
  });
  if (!match) return null;
  if (match.organization_id !== actor.organizationId || match.submitted_by_id !== actor.userId ||
      match.payment_type !== "PAYMENT_VOUCHER" || !match.submission_number)
    throw new Error("This sheet row has already been submitted. Check it with Finance.");
  return { id: match.id, voucherNumber: match.submission_number };
}

export async function processBulkVoucherJob(actor: BulkVoucherActor, id: string, retry = false) {
  if (!(await canSubmitBulkVouchers(actor))) return;
  const lease = randomUUID();
  const now = new Date();
  const claimed = await prisma.$transaction(async (transaction) => {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`pv-bulk:${actor.organizationId}`}))`;
    const cutoff = new Date(now.getTime() - leaseMs);
    const active = await transaction.jobQueue.count({
      where: { organization_id: actor.organizationId, job_type: jobType, status: "RUNNING", locked_at: { gt: cutoff } },
    });
    if (active >= 2) return { count: 0 };
    return transaction.jobQueue.updateMany({
      where: {
        ...ownedJobs(actor), id,
        OR: [
          { status: { in: retry ? ["PENDING", "FAILED"] : ["PENDING"] } },
          { status: "RUNNING", locked_at: { lte: cutoff } },
        ],
      },
      data: { status: "RUNNING", locked_at: now, locked_by: lease },
    });
  });
  if (!claimed.count) return;
  const job = await prisma.jobQueue.findUniqueOrThrow({ where: { id } });
  const payload = job.payload_json as unknown as JobPayload;
  const write = (status: string) => prisma.jobQueue.updateMany({
    where: { id, locked_by: lease },
    data: {
      status, payload_json: payloadJson(payload),
      ...(status === "RUNNING" ? {} : { locked_at: null, locked_by: null }),
    },
  });
  if (retry) for (const item of payload.items) delete item.error;
  const pending = payload.items.filter((item) => item.voucher && !item.error);
  for (let offset = 0; offset < pending.length; offset += groupSize) {
    if (Date.now() - now.getTime() >= workTimeMs) break;
    if (!(await canSubmitBulkVouchers(actor))) break;
    for (const item of pending.slice(offset, offset + groupSize)) {
      if (Date.now() - now.getTime() >= workTimeMs) break;
      try {
        let voucher = await existingVoucher(actor, item.submissionId);
        if (!voucher && item.voucher) {
          try {
            const saved = await createPaymentVoucherInDatabase(
              { ...item.voucher, organizationId: actor.organizationId, submitterId: actor.userId },
              true, Boolean(payload.sheetKey), item.submissionId,
            );
            voucher = { id: saved.id, voucherNumber: saved.voucherNumber };
          } catch (error) {
            voucher = await existingVoucher(actor, item.submissionId);
            if (!voucher) throw error;
          }
        }
        if (!voucher) throw new Error("The voucher did not save.");
        item.voucherId = voucher.id;
        item.voucherNumber = voucher.voucherNumber;
        delete item.voucher;
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        item.error = message && !message.includes("\n") && message.length <= 240
          ? message
          : "Estuary could not save this voucher. Retry or check with Finance.";
      }
      if (!(await write("RUNNING")).count) return;
    }
  }
  const complete = payload.items.every((item) => item.voucherId);
  const remaining = payload.items.some((item) => item.voucher && !item.error);
  if (!(await write(complete ? "COMPLETE" : remaining ? "PENDING" : "FAILED")).count) return;
  if (complete && payload.draftId) {
    await prisma.paymentRequestDraft.deleteMany({
      where: { id: payload.draftId, organization_id: actor.organizationId, requester_id: actor.userId, payment_type: "PAYMENT_VOUCHER" },
    });
  }
}

export async function runNextBulkVoucherJob() {
  const job = await prisma.jobQueue.findFirst({
    where: {
      job_type: jobType,
      OR: [{ status: "PENDING" }, { status: "RUNNING", locked_at: { lte: new Date(Date.now() - leaseMs) } }],
    },
    orderBy: { created_at: "asc" },
  });
  if (!job?.organization_id) return;
  const { actorId } = job.payload_json as unknown as JobPayload;
  const actor = { organizationId: job.organization_id, userId: actorId };
  if (!(await canSubmitBulkVouchers(actor))) {
    const payload = job.payload_json as unknown as JobPayload;
    for (const item of payload.items) {
      if (item.voucher) {
        item.error = "The submitter no longer has an active Payment Voucher role.";
        delete item.voucher;
      }
    }
    await prisma.jobQueue.updateMany({
      where: { id: job.id, status: job.status, locked_by: job.locked_by },
      data: { status: "FAILED", payload_json: payloadJson(payload), locked_by: null, locked_at: null },
    });
    return;
  }
  await processBulkVoucherJob(actor, job.id);
}

export async function deliverNextBulkVoucherNotice() {
  const now = new Date();
  const available = {
    job_type: noticeType,
    available_at: { lte: now },
    OR: [{ status: "PENDING" }, { status: "RUNNING", locked_at: { lte: new Date(now.getTime() - leaseMs) } }],
  } satisfies Prisma.JobQueueWhereInput;
  const job = await prisma.jobQueue.findFirst({ where: available, orderBy: { created_at: "asc" } });
  if (!job) return;
  const lease = randomUUID();
  const claimed = await prisma.jobQueue.updateMany({
    where: { ...available, id: job.id },
    data: { status: "RUNNING", locked_by: lease, locked_at: now, attempt_count: { increment: 1 } },
  });
  if (!claimed.count) return;
  try {
    await deliverSlackRequestNotice((job.payload_json as { submissionId: string }).submissionId, "submitted");
    await prisma.jobQueue.updateMany({
      where: { id: job.id, locked_by: lease },
      data: { status: "COMPLETE", locked_by: null, locked_at: null },
    });
  } catch {
    await prisma.jobQueue.updateMany({
      where: { id: job.id, locked_by: lease },
      data: {
        status: job.attempt_count + 1 >= job.max_attempts ? "FAILED" : "PENDING",
        locked_by: null, locked_at: null, available_at: new Date(Date.now() + 30_000),
      },
    });
  }
}

export async function bulkVoucherSheetStatuses(actor: BulkVoucherActor, sheetKey: string) {
  const jobs = await prisma.jobQueue.findMany({
    where: {
      ...ownedJobs(actor),
      AND: [{ payload_json: { path: ["sheetKey"], equals: sheetKey } }],
    },
    orderBy: { created_at: "asc" },
    select: { payload_json: true },
  });
  const statuses = new Map<string, string>();
  for (const { payload_json } of jobs) {
    const payload = payload_json as unknown as JobPayload;
    for (const { sourceRowKey, voucherNumber } of payload.items) {
      if (sourceRowKey && voucherNumber) statuses.set(sourceRowKey, voucherNumber);
    }
  }
  return Array.from(statuses, ([rowKey, voucherNumber]) => ({ rowKey, voucherNumber }));
}
