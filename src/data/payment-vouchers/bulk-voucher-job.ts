import { isPaymentVoucherCalendarDate } from "@/domain/payment-vouchers/submission-schema";
import { resolveBulkAccountOptions, resolveBulkSubprojectOptions } from "@/domain/payment-vouchers/bulk-google-sheet";
import { createHash, randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import type { z } from "zod";

import { auth } from "@/auth";
import {
  createPaymentVoucherInDatabase,
  resolveSinglePaymentVoucherManager,
} from "@/data/payment-vouchers/prisma-payment-voucher-repository";
import {
  bulkVoucherSheetKey,
  type BulkVoucherResult,
} from "@/domain/payment-vouchers/bulk-voucher-job";
import type { createPaymentVoucherSchema } from "@/domain/payment-vouchers/submission-schema";
import { hiddenProjectCodes } from "@/lib/administration/subproject-directory";
import { prisma } from "@/lib/db/prisma";
import { deliverSlackRequestNotice } from "@/lib/slack/request-thread";
import { bulkSheetRowIdentity } from "@/domain/payment-vouchers/bulk-google-sheet";
import type { BulkPaymentVoucherRow } from "@/domain/payment-vouchers/bulk-upload";
import { normalizePaymentVoucherIdentity } from "@/shared/payment-identity-validation";

const jobType = "SUBMIT_BULK_PV";
const noticeType = "NOTIFY_BULK_PV_SUBMITTED";
const leaseMs = 110_000;
const workTimeMs = 95_000;
const groupSize = 15;

export type BulkVoucherActor = {
  userId: string;
  organizationId: string;
  developer?: unknown;
  primaryRole?: string;
};
type Voucher = z.output<typeof createPaymentVoucherSchema>;
type JobItem = BulkVoucherResult["items"][number] & {
  submissionId: string;
  sourceRowKey?: string;
  sheetRowIdentity?: string;
  voucher?: Voucher;
};
type JobPayload = {
  requesterRole?: string;
  developerManagerAuthorized?: boolean;
  actorId: string;
  sheetKey?: string;
  draftId?: string;
  items: JobItem[];
};

function digest(values: unknown[]) {
  return createHash("sha256").update(JSON.stringify(values)).digest("hex");
}

function payloadJson(payload: JobPayload): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(payload));
}

export async function signedInBulkVoucherActor() {
  const actor = (await auth())?.user;
  if (!actor) return null;
  return (await canSubmitBulkVouchers(actor)) ? actor : null;
}

export async function canSubmitBulkVouchers(actor: BulkVoucherActor) {
  return Boolean(
    await prisma.userOrgMembership.findFirst({
      where: {
        organization_id: actor.organizationId,
        user_id: actor.userId,
        is_active: true,
        membership_status: "ACTIVE",
        roles: { some: { role: { in: ["STAFF", "MANAGER", "DIRECTOR", "FINANCE_ADMIN"] } } },
      },
      select: { id: true },
    }),
  );
}

function ownedJobs(actor: BulkVoucherActor) {
  return {
    organization_id: actor.organizationId,
    job_type: jobType,
    payload_json: { path: ["actorId"], equals: actor.userId },
  } satisfies Prisma.JobQueueWhereInput;
}

function result(job: {
  id: string;
  status: string;
  locked_at: Date | null;
  payload_json: Prisma.JsonValue;
}): BulkVoucherResult {
  const payload = job.payload_json as unknown as JobPayload;
  const status = job.status as BulkVoucherResult["status"];
  return {
    id: job.id,
    status,
    canResume:
      status === "PENDING" ||
      status === "FAILED" ||
      (status === "RUNNING" && (!job.locked_at || Date.now() - job.locked_at.getTime() >= leaseMs)),
    items: payload.items.map(
      ({ number, recipientName, voucherId, voucherNumber, error, details }) => ({
        number,
        recipientName,
        voucherId,
        voucherNumber,
        error,
        details,
      }),
    ),
  };
}

export async function getBulkVoucherJob(actor: BulkVoucherActor, id?: string) {
  const job = await prisma.jobQueue.findFirst({
    where: { ...ownedJobs(actor), ...(id ? { id } : {}) },
    orderBy: { created_at: "desc" },
  });
  return job ? result(job) : null;
}

const requesterRoles = new Set(["staff", "manager", "director", "finance"]);

async function preflight(actor: BulkVoucherActor, vouchers: Voucher[], fromGoogleSheet: boolean) {
  const [projects, directors, accounts] = await Promise.all([
    prisma.project.findMany({
      where: {
        organization_id: actor.organizationId,
        is_active: true,
        is_archived: false,
        code: {
          notIn: hiddenProjectCodes,
          in: [...new Set(vouchers.map((voucher) => voucher.division.trim().toUpperCase()))],
        },
      },
      select: { code: true, subprojects: { select: { suffix: true, is_active: true } } },
    }),
    prisma.userOrgMembership.findMany({
      where: {
        organization_id: actor.organizationId,
        is_active: true,
        membership_status: "ACTIVE",
        user_id: { in: [...new Set(vouchers.map((voucher) => voucher.directorId))] },
        roles: { some: { role: "DIRECTOR" } },
      },
      select: { user_id: true },
    }),
    prisma.glAccount.findMany({
      where: { organization_id: actor.organizationId },
      select: { code: true, name: true, is_active: true },
    }),
  ]);
  const byProject = new Map(projects.map((project) => [project.code, project]));
  const activeDirectors = new Set(directors.map(({ user_id }) => user_id));
  const activeAccounts = new Set(
    resolveBulkAccountOptions(accounts).options.map(({ value }) => value),
  );
  const errors: string[] = [];
  const routed: Voucher[] = [];
  const managerChecks = new Map<string, Promise<string | undefined>>();
  for (const [index, voucher] of vouchers.entries()) {
    if (voucher.submitForApproval && !isPaymentVoucherCalendarDate(voucher.pvDate))
      errors.push(`Voucher ${index + 1}: enter a valid calendar date for the Payment Voucher.`);
    if (voucher.directorId === actor.userId)
      errors.push(`Voucher ${index + 1}: choose another Director; you cannot approve your own PV.`);
    const managerKey = JSON.stringify([
      voucher.division.trim().toUpperCase(),
      voucher.projectManagerId || "",
    ]);
    if (!managerChecks.has(managerKey))
      managerChecks.set(
        managerKey,
        resolveSinglePaymentVoucherManager(
          prisma,
          { ...voucher, organizationId: actor.organizationId, submitterId: actor.userId },
          actor,
        ),
      );
    const projectManagerId = await managerChecks.get(managerKey);
    routed.push({ ...voucher, projectManagerId });
    const project = byProject.get(voucher.division.trim().toUpperCase());
    if (!project) errors.push(`Voucher ${index + 1}: choose an active project.`);
    if (!activeDirectors.has(voucher.directorId))
      errors.push(`Voucher ${index + 1}: choose an active Director.`);
    if (
      fromGoogleSheet &&
      voucher.projectSubCode &&
      project &&
      !resolveBulkSubprojectOptions(project.subprojects).subprojects.includes(voucher.projectSubCode)
    )
      errors.push(`Voucher ${index + 1}: choose an active subproject for this project.`);
    if (voucher.lines.some(({ accountCode }) => !activeAccounts.has(accountCode)))
      errors.push(`Voucher ${index + 1}: choose an available accounting code.`);
    if (
      voucher.lines.reduce(
        (total, line) => total + line.quantity * line.unitAmount + line.taxAmount,
        0,
      ) <= 0
    )
      errors.push(`Voucher ${index + 1}: the total must be greater than RM 0.00.`);
  }
  if (errors.length) throw new Error(errors.join(" "));
  return routed;
}

export async function startBulkVoucherJob(
  actor: BulkVoucherActor,
  input: {
    requestId: string;
    sourceUrl?: string;
    draftId?: string;
    rows: { voucher: Voucher; sourceRowKey?: string }[];
  },
) {
  if (!actor.primaryRole || !requesterRoles.has(actor.primaryRole))
    throw new Error("Sign in again to confirm your requester role before submitting this batch.");
  const id = `pv-bulk-${digest([actor.organizationId, actor.userId, input.requestId])}`;
  const existing = await getBulkVoucherJob(actor, id);
  if (existing) return existing;
  const sheetKey = input.sourceUrl ? bulkVoucherSheetKey(input.sourceUrl) : undefined;
  const routedVouchers = await preflight(
    actor,
    input.rows.map(({ voucher }) => voucher),
    Boolean(sheetKey),
  );
  const occurrences = new Map<string, number>();
  const rowKeys = new Set<string>();
  const items = input.rows.map(({ voucher: originalVoucher, sourceRowKey }, index) => {
    const voucher = routedVouchers[index] ?? originalVoucher;
    if (sourceRowKey && rowKeys.has(sourceRowKey))
      throw new Error("Two vouchers have the same Estuary row key.");
    if (sourceRowKey) rowKeys.add(sourceRowKey);
    const normalized = {
      ...voucher,
      recipientIc: normalizePaymentVoucherIdentity(voucher.recipientIc ?? "", voucher.recipientIsMalaysian),
    };
    const fingerprint = digest([normalized]);
    const occurrence = (occurrences.get(fingerprint) ?? 0) + 1;
    occurrences.set(fingerprint, occurrence);
    const key = sheetKey
      ? [actor.organizationId, sheetKey, sourceRowKey ?? [actor.userId, fingerprint, occurrence]]
      : [id, index];
    return {
      number: index + 1,
      recipientName: voucher.recipientName,
      sourceRowKey,
      sheetRowIdentity: sheetKey ? bulkSheetVoucherIdentity(normalized) : undefined,
      details: {
        pvDate: normalized.pvDate,
        purpose: normalized.purpose,
        division: normalized.division,
        projectSubCode: normalized.projectSubCode,
        directorId: normalized.directorId,
        amount: Number(
          normalized.lines
            .reduce((sum, line) => sum + line.quantity * line.unitAmount + line.taxAmount, 0)
            .toFixed(2),
        ),
      },
      submissionId: `pv-row-${digest(key)}`,
      voucher: normalized,
    };
  });
  const job = await prisma.jobQueue.upsert({
    where: { id },
    update: {},
    create: {
      id,
      job_type: jobType,
      organization_id: actor.organizationId,
      payload_json: payloadJson({
        actorId: actor.userId,
        requesterRole: actor.primaryRole,
        sheetKey,
        draftId: input.draftId,
        items,
        developerManagerAuthorized: Boolean(
          actor.developer &&
          input.rows.some(
            ({ voucher }) => voucher.projectManagerId === "estuary-developer-manager",
          ),
        ),
      }),
    },
  });
  return result(job);
}

async function existingVoucher(actor: BulkVoucherActor, submissionId: string) {
  const match = await prisma.submission.findUnique({
    where: { id: submissionId },
    select: {
      id: true,
      organization_id: true,
      submitted_by_id: true,
      payment_type: true,
      submission_number: true,
    },
  });
  if (!match) return null;
  if (
    match.organization_id !== actor.organizationId ||
    match.submitted_by_id !== actor.userId ||
    match.payment_type !== "PAYMENT_VOUCHER" ||
    !match.submission_number
  )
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
      where: {
        organization_id: actor.organizationId,
        job_type: jobType,
        status: "RUNNING",
        locked_at: { gt: cutoff },
      },
    });
    if (active >= 2) return { count: 0 };
    return transaction.jobQueue.updateMany({
      where: {
        ...ownedJobs(actor),
        id,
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
  const write = (status: string) =>
    prisma.jobQueue.updateMany({
      where: { id, locked_by: lease },
      data: {
        status,
        payload_json: payloadJson(payload),
        ...(status === "RUNNING" ? {} : { locked_at: null, locked_by: null }),
      },
    });
  if (!payload.requesterRole || !requesterRoles.has(payload.requesterRole)) {
    if (!actor.primaryRole || !requesterRoles.has(actor.primaryRole)) {
      for (const item of payload.items)
        if (item.voucher && !item.voucherId)
          item.error = "Sign in and retry this batch to confirm the original requester role.";
      await write("FAILED");
      return;
    }
    payload.requesterRole = actor.primaryRole;
    if (!(await write("RUNNING")).count) return;
  }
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
              true,
              Boolean(payload.sheetKey),
              item.submissionId,
              {
                ...actor,
                primaryRole: payload.requesterRole,
                developer: payload.developerManagerAuthorized,
              },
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
        item.error =
          message && !message.includes("\n") && message.length <= 240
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
      where: {
        id: payload.draftId,
        organization_id: actor.organizationId,
        requester_id: actor.userId,
        payment_type: "PAYMENT_VOUCHER",
      },
    });
  }
}

export async function runNextBulkVoucherJob() {
  const job = await prisma.jobQueue.findFirst({
    where: {
      job_type: jobType,
      OR: [
        { status: "PENDING" },
        { status: "RUNNING", locked_at: { lte: new Date(Date.now() - leaseMs) } },
      ],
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
      data: {
        status: "FAILED",
        payload_json: payloadJson(payload),
        locked_by: null,
        locked_at: null,
      },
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
    OR: [
      { status: "PENDING" },
      { status: "RUNNING", locked_at: { lte: new Date(now.getTime() - leaseMs) } },
    ],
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
    await deliverSlackRequestNotice(
      (job.payload_json as { submissionId: string }).submissionId,
      "submitted",
    );
    await prisma.jobQueue.updateMany({
      where: { id: job.id, locked_by: lease },
      data: { status: "COMPLETE", locked_by: null, locked_at: null },
    });
  } catch {
    await prisma.jobQueue.updateMany({
      where: { id: job.id, locked_by: lease },
      data: {
        status: job.attempt_count + 1 >= job.max_attempts ? "FAILED" : "PENDING",
        locked_by: null,
        locked_at: null,
        available_at: new Date(Date.now() + 30_000),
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

function bulkSheetVoucherIdentity(voucher: Voucher) {
  const total = voucher.lines.reduce(
    (sum, line) => sum + line.quantity * line.unitAmount + line.taxAmount,
    0,
  );
  return bulkSheetRowIdentity({
    ...voucher,
    recipientIc: voucher.recipientIc ?? "",
    bankName: voucher.bankName ?? "",
    bankAccountNumber: voucher.bankAccountNumber ?? "",
    recipientIsMalaysian: voucher.recipientIsMalaysian ? "yes" : "no",
    quantity: "1",
    unitAmount: String(total),
    taxAmount: "0",
  });
}

function sheetRowUuid(sheetKey: string, identity: string) {
  const value = digest(["pv-sheet-row-v1", sheetKey, identity]);
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-5${value.slice(13, 16)}-a${value.slice(17, 20)}-${value.slice(20, 32)}`;
}

/** Read-only filtering requires active requester access and stays inside the organization and exact Sheet tab. */
export async function pendingBulkVoucherSheetRows(
  actor: BulkVoucherActor,
  sheetKey: string,
  rows: BulkPaymentVoucherRow[],
) {
  if (!(await canSubmitBulkVouchers(actor)))
    throw new Error("Active Payment Voucher requester access is required.");
  const identities = rows.map(bulkSheetRowIdentity);
  const seen = new Set<string>();
  const rowKeys = rows.map((row, index) => {
    const supplied = row.sourceRowKey?.trim();
    const rawKey = supplied ? `key:${supplied}` : `content:${identities[index]}`;
    if (seen.has(rawKey))
      throw new Error(
        "Identical payments need different values in the Estuary Row Key column before loading. Keep those keys unchanged when sorting or editing the Sheet.",
      );
    seen.add(rawKey);
    return supplied &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(supplied)
      ? supplied.toLowerCase()
      : sheetRowUuid(sheetKey, rawKey);
  });
  if (new Set(rowKeys).size !== rowKeys.length)
    throw new Error("Estuary Row Key values must be unique for every payment.");
  const jobs = await prisma.jobQueue.findMany({
    where: {
      organization_id: actor.organizationId,
      job_type: jobType,
      AND: [{ payload_json: { path: ["sheetKey"], equals: sheetKey } }],
    },
    select: { payload_json: true },
  });
  const items = jobs.flatMap((job) => (job.payload_json as unknown as JobPayload).items ?? []);
  // Query actual submitted PVs, not the job's status or a cached voucher number.
  const candidateIds = rowKeys.map(
    (key) => `pv-row-${digest([actor.organizationId, sheetKey, key])}`,
  );
  const ids = [
    ...new Set([
      ...candidateIds,
      ...items.map((item) => item.voucherId ?? item.submissionId).filter(Boolean),
    ]),
  ];
  const records = ids.length
    ? await prisma.submission.findMany({
      where: {
        id: { in: ids },
        organization_id: actor.organizationId,
        payment_type: "PAYMENT_VOUCHER",
        submitted_at: { not: null },
        submission_number: { not: null },
      },
      select: {
        id: true,
        submission_number: true,
        total_amount: true,
        pv_detail: true,
        transitions: {
          where: { action_code: "CREATE" },
          orderBy: { created_at: "asc" },
          take: 1,
          select: { metadata_json: true },
        },
      },
    })
    : [];
  const byId = new Map(
    records
      .filter((record) => Boolean(record.submission_number))
      .map((record) => [record.id, record]),
  );
  const submittedKeys = new Set(rowKeys.filter((_, index) => byId.has(candidateIds[index])));
  const legacyIdentities = new Map<string, Set<string>>(),
    savedIdentities = new Map<string, Set<string>>();
  for (const item of items) {
    const record = byId.get(item.voucherId ?? item.submissionId);
    if (!record?.submission_number) continue;
    if (item.sourceRowKey) submittedKeys.add(item.sourceRowKey.toLowerCase());
    if (item.sheetRowIdentity) {
      // An inline correction may later be copied back to the Sheet. Match that saved content as an alias for keyless rows.
      const matches = savedIdentities.get(item.sheetRowIdentity) ?? new Set<string>();
      matches.add(record.id);
      savedIdentities.set(item.sheetRowIdentity, matches);
      continue;
    }
    if (item.sourceRowKey) continue; // Explicit historical keys are authoritative.
    const metadata = record.transitions[0]?.metadata_json;
    const snapshot =
      metadata && typeof metadata === "object" && !Array.isArray(metadata)
        ? metadata.snapshot
        : null;
    const detail = record.pv_detail;
    if (
      !snapshot ||
      typeof snapshot !== "object" ||
      Array.isArray(snapshot) ||
      !detail ||
      typeof snapshot.pvDate !== "string" ||
      typeof snapshot.division !== "string" ||
      typeof snapshot.recipientIsMalaysian !== "boolean"
    )
      continue;
    const identity = bulkSheetRowIdentity({
      pvDate: snapshot.pvDate,
      division: snapshot.division,
      projectSubCode:
        typeof snapshot.projectSubCode === "string" ? snapshot.projectSubCode : undefined,
      recipientName: detail.recipient_name,
      recipientEmail: detail.recipient_email ?? "",
      recipientIc: detail.recipient_ic ?? "",
      recipientIsMalaysian: snapshot.recipientIsMalaysian ? "yes" : "no",
      paymentMethod: detail.payment_mode,
      bankName: detail.recipient_bank_name ?? "",
      bankAccountNumber: detail.recipient_bank_account ?? "",
      purpose: detail.being_text ?? "",
      quantity: "1",
      unitAmount: String(record.total_amount),
      taxAmount: "0",
    });
    const matches = legacyIdentities.get(identity) ?? new Set<string>();
    matches.add(record.id);
    legacyIdentities.set(identity, matches);
  }
  const counts = new Map<string, number>();
  identities.forEach((identity) => counts.set(identity, (counts.get(identity) ?? 0) + 1));
  const submittedRowKeys = rowKeys.filter((key, index) => {
    if (submittedKeys.has(key)) return true;
    const saved = savedIdentities.get(identities[index]);
    if (!rows[index].sourceRowKey && saved?.size === 1 && counts.get(identities[index]) === 1)
      return true;
    const legacy = legacyIdentities.get(identities[index]);
    // Historical keyless rows are matched only when a single payment can be proved.
    if (
      legacy?.size &&
      (counts.get(identities[index]) !== 1 || legacy.size !== 1 || rows[index].sourceRowKey)
    ) {
      throw new Error(
        "Identical historical payments cannot be matched safely. Ask Finance to verify the earlier PVs and retain their original Estuary Row Key before submitting again.",
      );
    }
    return counts.get(identities[index]) === 1 && legacy?.size === 1;
  });
  return {
    rowKeys,
    submittedRowKeys,
    submittedCount: submittedRowKeys.length,
    pendingCount: rows.length - submittedRowKeys.length,
  };
}
