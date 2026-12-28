import { auth } from "@/auth";
import {
  bankTransaction,
  assertBankReservation,
} from "@/features/payment-request/finance-slack/finance-bank-reservation";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import {
  ActorType,
  OrgRole,
  PaymentType,
  Prisma,
  StateGroup,
} from "@prisma/client";

import {
  claimPolicyContext,
  ENTITLEMENT_CLAIM_DIRECTOR_EMAIL,
  claimTotal,
  claimUsesProject,
  isClaimManager,
  normalizeClaimInput,
  validateClaimInput,
  validateClaimDates,
} from "@/domain/payment-requests/claims/policy";
import type {
  ClaimPolicyContext,
  ClaimReceipt,
  ClaimFinanceInput,
  ClaimReceiptUpload,
  ClaimRecord,
  ClaimStatus,
  ClaimType,
  CreateClaimInput,
} from "@/domain/payment-requests/claims/types";
import { programmeManagersByCode } from "@/data/payment-requests/shared/programme-managers";
import {
  claimReceiptFileKey,
  claimReceipts,
  emptyClaimReceipt,
} from "@/domain/payment-requests/claims/receipts";
import { validHttpUrl } from "@/domain/validation/common-validation";
import { prisma } from "@/lib/db/prisma";
import {
  parseClaimPolicy,
  parseClaimPolicyOverride,
} from "@/features/administration/claim-policy-settings";
import {
  nextClaimPaymentRun,
  isClaimPaymentRunDate,
} from "@/domain/payment-requests/claims/payment-calendar";

/*
 * Production containers commonly mount the application directory read-only.
 * Allow a persistent private volume to be supplied explicitly; otherwise use
 * the platform's writable temporary directory in production. Local development
 * keeps the existing project-relative runtime directory.
 */
const PRIVATE_ROOT = path.resolve(
  process.env.ESTUARY_PRIVATE_STORAGE_ROOT ??
  (process.env.NODE_ENV === "production"
    ? path.join(tmpdir(), "estuary-private")
    : path.join(process.cwd(), "runtime", "private")),
);
const RECEIPT_MAX_SIZE = 10 * 1024 * 1024;
const receiptExtensions: Record<ClaimReceiptUpload["mimeType"], string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
};

const CLAIM_PAYMENT_TYPE = {
  EXPENSE: "EXPENSE_CLAIM",
  INTERNET_COMMUTE: "INTERNET_COMMUTE_CLAIM",
  MEDICAL: "MEDICAL_CLAIM",
  MILEAGE: "MILEAGE_CLAIM",
  PD: "PD_CLAIM",
  TECH: "TECH_CLAIM",
} as const satisfies Record<ClaimType, string>;

const CLAIM_PAYMENT_TYPES = Object.values(CLAIM_PAYMENT_TYPE) as PaymentType[];

function paymentTypeForClaim(claimType: ClaimType) {
  return CLAIM_PAYMENT_TYPE[claimType] as PaymentType;
}

const include = {
  submitted_by: true,
  claim_detail: true,
  lines: { orderBy: { line_number: "asc" as const } },
  transitions: { orderBy: { created_at: "asc" as const } },
  approval_steps: {
    include: { decision: true },
    orderBy: { step_number: "asc" as const },
  },
} satisfies Prisma.SubmissionInclude;

type StoredClaim = Prisma.SubmissionGetPayload<{ include: typeof include }>;

/** Check the representation before accepting a claimed document type. */
function assertClaimFile(upload: ClaimReceiptUpload | Omit<ClaimReceiptUpload, "lineId">) {
  const bytes = Buffer.from(upload.bytes);
  const mime = upload.mimeType;
  const extension = upload.fileName.toLowerCase().split(".").pop();
  const valid = mime === "application/pdf"
    ? extension === "pdf" && bytes.subarray(0, 5).toString("ascii") === "%PDF-" && /%%EOF\s*$/.test(bytes.subarray(-1024).toString("ascii"))
    : mime === "image/png"
      ? extension === "png" && bytes.length >= 33 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) && bytes.subarray(12, 16).toString("ascii") === "IHDR" && bytes.subarray(-8, -4).toString("ascii") === "IEND"
      : mime === "image/jpeg" && ["jpg", "jpeg"].includes(extension ?? "") && bytes.length >= 4 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 && bytes.at(-2) === 255 && bytes.at(-1) === 217;
  if (!valid || !bytes.length || bytes.length > RECEIPT_MAX_SIZE)
    throw new Error("Upload a valid PDF, JPG or PNG file no larger than 10 MB; file content and filename must match its type.");
}

async function assertStoredClaimPaymentProof(tx: Prisma.TransactionClient, record: StoredClaim) {
  const document = await tx.document.findFirst({
    where: {
      organization_id: record.organization_id,
      document_type: "PAYMENT_PROOF",
      evidence: { some: { submission_id: record.id, evidence_type_code: "PAYMENT_PROOF" } },
    },
    orderBy: { created_at: "desc" },
  });
  if (!document || document.storage_bucket !== "local-private")
    throw new Error("Stored payment transaction proof is required before completing this Claim.");
  const bytes = await readFile(resolvePrivateFile(document.storage_key));
  assertClaimFile({ fileName: document.original_file_name, mimeType: document.mime_type as ClaimReceiptUpload["mimeType"], bytes });
  if (Number(document.file_size_bytes) !== bytes.length ||
    (document.sha256_hash && document.sha256_hash !== createHash("sha256").update(bytes).digest("hex")))
    throw new Error("Stored payment transaction proof does not match its saved evidence.");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safeSegment(value: string) {
  return value.replaceAll(/[^a-zA-Z0-9_-]/g, "_");
}

function resolvePrivateFile(storageKey: string) {
  const filePath = path.resolve(PRIVATE_ROOT, ...storageKey.split("/"));
  if (!filePath.startsWith(`${PRIVATE_ROOT}${path.sep}`))
    throw new Error("Invalid private claim document path.");
  return filePath;
}

function readSnapshot(record: StoredClaim): CreateClaimInput {
  const transition = [...record.transitions].reverse().find((item) => {
    if (!["CREATE", "SAVE_DRAFT", "SUBMIT_DRAFT"].includes(item.action_code))
      return false;
    return (
      isRecord(item.metadata_json) && isRecord(item.metadata_json.snapshot)
    );
  });
  const metadata = transition?.metadata_json;
  if (!isRecord(metadata) || !isRecord(metadata.snapshot)) {
    throw new Error(
      `Claim ${record.submission_number ?? record.id} has no request snapshot.`,
    );
  }
  return metadata.snapshot as unknown as CreateClaimInput;
}

function normalizedClaimStatus(status: string): ClaimStatus {
  if (
    ["PENDING_MANAGER_APPROVAL", "PENDING_DIRECTOR_APPROVAL"].includes(status)
  )
    return "PENDING_FINANCE_VERIFICATION";
  if (status === "PENDING_FINANCE_PROCESSING")
    return "PENDING_FINANCE_VERIFICATION";
  if (["RETURNED_TO_CLAIMANT", "PAYMENT_REJECTED"].includes(status)) return "REJECTED";
  if (status === "PAID") return "PAYMENT_PROCESSED";
  return status as ClaimStatus;
}

async function mapClaim(record: StoredClaim): Promise<
  ClaimRecord & {
    financeProofDocumentId?: string;
    financeProofFileName?: string;
  }
> {
  const proofMetadata = [...record.transitions]
    .reverse()
    .find(
      (item) => item.action_code === "UPLOAD_TRANSACTION_PROOF",
    )?.metadata_json;
  const snapshot = readSnapshot(record);
  const managerApproval = [...record.transitions]
    .reverse()
    .find((item) => item.action_code === "APPROVE_BY_MANAGER");
  const directorReview = [...record.transitions]
    .reverse()
    .find((item) => item.action_code === "FORWARD_BY_DIRECTOR");
  const financeProcessing = [...record.transitions]
    .reverse()
    .find((item) => item.action_code === "PROCESS_BY_FINANCE");
  const returned = [...record.transitions]
    .reverse()
    .find((item) =>
      ["RETURN_BY_MANAGER", "RETURN_BY_DIRECTOR", "RETURN_BY_FINANCE"].includes(
        item.action_code,
      ),
    );
  const financeMetadata = financeProcessing?.metadata_json;
  const runReference =
    financeProcessing &&
      isRecord(financeMetadata) &&
      typeof financeMetadata.paymentDate === "string"
      ? financeMetadata.paymentDate
      : (record.submitted_at ?? record.created_at);
  let paymentRunCalendarWarning: string | undefined;
  let calculatedRun: string | undefined;
  try {
    calculatedRun = nextClaimPaymentRun(runReference);
  } catch (error) {
    paymentRunCalendarWarning =
      error instanceof Error ? error.message : "Payment run unavailable.";
  }
  const paymentRunAt =
    financeProcessing &&
      isRecord(financeMetadata) &&
      typeof financeMetadata.paymentDate === "string"
      ? `${financeMetadata.paymentDate}T17:00:00+08:00`
      : calculatedRun;
  return {
    ...snapshot,
    financeProofDocumentId:
      isRecord(proofMetadata) && typeof proofMetadata.documentId === "string"
        ? proofMetadata.documentId
        : undefined,
    financeProofFileName:
      isRecord(proofMetadata) && typeof proofMetadata.fileName === "string"
        ? proofMetadata.fileName
        : undefined,
    id: record.id,
    claimNumber: record.submission_number ?? `CL-DRAFT-${record.id.slice(-6)}`,
    requestType: "CLAIM_REQUEST",
    status: normalizedClaimStatus(record.current_state_code),
    totalAmount: Number(record.total_amount),
    managerApprovedAt: managerApproval?.created_at.toISOString(),
    managerApprovedById: managerApproval?.actor_user_id ?? undefined,
    directorReviewedAt: directorReview?.created_at.toISOString(),
    directorReviewedById: directorReview?.actor_user_id ?? undefined,
    financeProcessedAt: financeProcessing?.created_at.toISOString(),
    paymentRunAt,
    paymentRunCalendarWarning,

    bankApprovedAt: [...record.transitions]
      .reverse()
      .find((item) => item.action_code === "APPROVED_IN_BANK")
      ?.created_at.toISOString(),
    bankApprovedById:
      [...record.transitions]
        .reverse()
        .find((item) => item.action_code === "APPROVED_IN_BANK")
        ?.actor_user_id ?? undefined,
    financeProofUploadedAt: [...record.transitions]
      .reverse()
      .find((item) => item.action_code === "UPLOAD_TRANSACTION_PROOF")
      ?.created_at.toISOString(),
    financeProcessedById: financeProcessing?.actor_user_id ?? undefined,
    paymentDate:
      isRecord(financeMetadata) &&
        typeof financeMetadata.paymentDate === "string"
        ? financeMetadata.paymentDate
        : undefined,
    paymentReference:
      isRecord(financeMetadata) &&
        typeof financeMetadata.paymentReference === "string"
        ? financeMetadata.paymentReference
        : undefined,
    paymentNotes:
      isRecord(financeMetadata) && typeof financeMetadata.notes === "string"
        ? financeMetadata.notes
        : undefined,
    returnedAt: returned?.created_at.toISOString(),
    returnedById: returned?.actor_user_id ?? undefined,
    returnRemarks: returned?.reason_text ?? undefined,
    returnedFromStage:
      returned?.action_code === "RETURN_BY_DIRECTOR"
        ? "DIRECTOR"
        : returned?.action_code === "RETURN_BY_FINANCE"
          ? "FINANCE"
          : returned
            ? "MANAGER"
            : undefined,
    createdAt: record.created_at.toISOString(),
    updatedAt: record.updated_at.toISOString(),
  };
}

async function requireRole(
  tx: Prisma.TransactionClient,
  organizationId: string,
  userId: string,
  role: OrgRole,
) {
  const membership = await tx.userOrgMembership.findFirst({
    where: {
      organization_id: organizationId,
      user_id: userId,
      is_active: true,
      membership_status: "ACTIVE",
      roles: { some: { role } },
    },
    select: { id: true },
  });
  if (!membership)
    throw new Error(
      `The selected user is not an active ${role.replaceAll("_", " ")}.`,
    );
  return membership;
}

async function requireActiveMembership(
  tx: Prisma.TransactionClient,
  organizationId: string,
  userId: string,
  memberLabel = "The claimant",
) {
  const membership = await tx.userOrgMembership.findFirst({
    where: {
      organization_id: organizationId,
      user_id: userId,
      is_active: true,
      membership_status: "ACTIVE",
    },
    select: { id: true },
  });
  if (!membership)
    throw new Error(
      `${memberLabel} is not an active member of this organization.`,
    );
  return membership;
}

async function activeFinanceUser(
  tx: Prisma.TransactionClient,
  organizationId: string,
  requesterId?: string,
) {
  const membership = await tx.userOrgMembership.findFirst({
    where: {
      organization_id: organizationId,
      user_id: { not: requesterId },
      is_active: true,
      membership_status: "ACTIVE",
      roles: { some: { role: OrgRole.FINANCE_ADMIN } },
    },
    select: { user_id: true },
  });
  if (!membership)
    throw new Error(
      "No active Finance user is available to process this Claim.",
    );
  return membership.user_id;
}

async function nextClaimNumber(
  tx: Prisma.TransactionClient,
  organizationId: string,
  claimDate: string,
) {
  const year = Number(claimDate.slice(0, 4));
  const month = Number(claimDate.slice(5, 7));
  const shortYear = String(year).slice(-2);
  const sequence = await tx.documentSequence.upsert({
    where: {
      organization_id_payment_type_year_month: {
        organization_id: organizationId,
        // All Claim subtypes intentionally share one CL number sequence.
        payment_type: PaymentType.EXPENSE_CLAIM,
        year,
        month,
      },
    },
    create: {
      organization_id: organizationId,
      // All Claim subtypes share one CL reference sequence.
      payment_type: PaymentType.EXPENSE_CLAIM,
      year,
      month,
      prefix: "CL",
      last_sequence: 1,
    },
    update: { last_sequence: { increment: 1 } },
  });
  return `${sequence.prefix}${shortYear}-${String(month).padStart(2, "0")}-${String(sequence.last_sequence).padStart(2, "0")}`;
}

async function policyContextInTransaction(
  tx: Prisma.TransactionClient,
  organizationId: string,
  requesterId: string,
  claimDate: string,
): Promise<ClaimPolicyContext> {
  const records = await tx.submission.findMany({
    where: {
      organization_id: organizationId,
      payment_type: { in: CLAIM_PAYMENT_TYPES },
      submitted_by_id: requesterId,
      current_state_group: {
        notIn: [StateGroup.DRAFT, StateGroup.REJECTED, StateGroup.VOIDED],
      },
    },
    include,
    orderBy: { created_at: "asc" },
  });
  const compatibleRecords = (
    await Promise.all(
      records.map(async (record) => {
        try {
          return await mapClaim(record);
        } catch {
          return null;
        }
      }),
    )
  ).filter((record): record is ClaimRecord => record !== null);
  const organization = await tx.organization.findUniqueOrThrow({
    where: { id: organizationId },
    select: { claim_policy: true },
  });
  const membership = await tx.userOrgMembership.findUnique({
    where: {
      user_id_organization_id: {
        user_id: requesterId,
        organization_id: organizationId,
      },
    },
    select: { employment_start_date: true, claim_policy_override: true },
  });
  return claimPolicyContext(
    compatibleRecords,
    requesterId,
    claimDate,
    membership?.employment_start_date?.toISOString().slice(0, 10),
    parseClaimPolicy({
      ...parseClaimPolicy(organization.claim_policy),
      ...parseClaimPolicyOverride(membership?.claim_policy_override),
    }),
  );
}

export async function getClaimPolicyContextFromDatabase(input: {
  organizationId: string;
  requesterId: string;
  claimDate: string;
}) {
  return prisma.$transaction((tx) =>
    policyContextInTransaction(
      tx,
      input.organizationId,
      input.requesterId,
      input.claimDate,
    ),
  );
}

async function claimProjectRouting(
  tx: Prisma.TransactionClient,
  input: CreateClaimInput,
  mode: "draft" | "submit",
) {
  const itemsByManager = new Map<string, string[]>();
  const testingManager = input.lines.some((line) => line.developerManagerId);
  if (testingManager) {
    const user = (await auth())?.user;
    if (!claimUsesProject(input.claimType) || !user?.developer ||
      user.userId !== input.requesterId || user.organizationId !== input.organizationId ||
      input.lines.some((line) => line.developerManagerId && line.developerManagerId !== "estuary-developer-manager"))
      throw new Error("Developer Manager testing requires an authenticated developer account and a project claim.");
    const now = new Date();
    const manager = await tx.projectManagerAssignment.findFirst({
      where: {
        is_active: true, effective_from: { lte: now },
        OR: [{ effective_until: null }, { effective_until: { gt: now } }],
        membership: {
          user_id: "estuary-developer-manager", organization_id: input.organizationId,
          is_active: true, membership_status: "ACTIVE"
        },
        project: { organization_id: input.organizationId, is_active: true, is_archived: false }
      },
      select: { id: true },
    });
    if (!manager) throw new Error("Developer Test Manager needs an active project Manager assignment.");
  }
  if (mode === "draft") return { input, itemsByManager };
  if (input.directorApproverId === "estuary-developer-director") {
    const developerUser = (await auth())?.user;
    if (!developerUser?.developer || developerUser.userId !== input.requesterId ||
      developerUser.organizationId !== input.organizationId)
      throw new Error("Developer Director testing requires an authenticated developer account.");
  }
  if (!claimUsesProject(input.claimType)) {
    // Never trust a client flag/persona name to bypass the fixed Director policy.
    const user = (await auth())?.user;
    if (input.directorApproverId && user?.developer &&
      user.userId === input.requesterId && user.organizationId === input.organizationId) {
      if (input.directorApproverId !== "estuary-developer-director") {
        const selected = await tx.user.findFirst({
          where: { id: input.directorApproverId, email: { equals: ENTITLEMENT_CLAIM_DIRECTOR_EMAIL, mode: "insensitive" } },
          select: { id: true },
        });
        if (!selected) throw new Error("Choose Felicia or Developer Test Director for this claim type.");
      }
      await requireRole(tx, input.organizationId, input.directorApproverId, OrgRole.DIRECTOR);
      return { input, itemsByManager };
    }
    if (input.directorApproverId === "estuary-developer-director") {
      throw new Error("Developer Director testing requires an authenticated developer account.");
    }
    const director = await tx.user.findFirst({
      where: {
        email: {
          equals: ENTITLEMENT_CLAIM_DIRECTOR_EMAIL,
          mode: "insensitive",
        },
        memberships: {
          some: {
            organization_id: input.organizationId,
            is_active: true,
            membership_status: "ACTIVE",
            roles: { some: { role: OrgRole.DIRECTOR } },
          },
        },
      },
      select: { id: true },
    });
    if (!director)
      throw new Error(
        "Felicia must have an active Director role in Administration.",
      );
    return {
      input: { ...input, directorApproverId: director.id },
      itemsByManager,
    };
  }
  const codes = input.lines.map((line) => line.division.trim().toUpperCase());
  const managersByCode = await programmeManagersByCode(
    tx,
    input.organizationId,
    codes,
  );
  codes.forEach((code, index) => {
    const managerId = input.lines[index].developerManagerId ?? managersByCode.get(code);
    if (!managerId) return;
    const item = index + 1 + " (" + code + ")";
    const items = itemsByManager.get(managerId);
    if (items) items.push(item);
    else itemsByManager.set(managerId, [item]);
  });
  const managerApproverIds = [...itemsByManager.keys()];
  return {
    input: {
      ...input,
      managerApproverId: managerApproverIds[0],
      managerApproverIds,
    },
    itemsByManager,
  };
}

type PreparedClaimReceipt = ClaimReceiptUpload & { storageKey: string };

async function storeClaimReceipts(
  tx: Prisma.TransactionClient,
  input: CreateClaimInput,
  uploads: PreparedClaimReceipt[],
  previous?: CreateClaimInput,
) {
  const savedIds = new Set(
    previous?.lines
      .flatMap(claimReceipts)
      .map((receipt) => receipt.receiptDocumentId) ?? [],
  );
  const documents = new Map<string, ClaimReceipt>();
  for (const upload of uploads) {
    const key = claimReceiptFileKey(upload.lineId, upload.slot ?? 1);
    if (documents.has(key))
      throw new Error(
        "Only one file can be uploaded for each supporting document.",
      );
    const document = await tx.document.create({
      data: {
        organization_id: input.organizationId,
        document_type: "SUPPORTING_DOC",
        storage_bucket: "local-private",
        storage_key: upload.storageKey,
        original_file_name: upload.fileName,
        mime_type: upload.mimeType,
        file_size_bytes: upload.bytes.length,
        sha256_hash: createHash("sha256").update(upload.bytes).digest("hex"),
        uploaded_by_id: input.requesterId,
      },
    });
    documents.set(key, {
      receiptDocumentId: document.id,
      receiptFileName: upload.fileName,
      receiptMimeType: upload.mimeType,
      receiptFileSize: upload.bytes.length,
    });
  }
  function receiptFor(
    lineId: string,
    slot: 1 | 2,
    source?: ClaimReceipt,
  ): ClaimReceipt {
    const uploaded = documents.get(claimReceiptFileKey(lineId, slot));
    if (uploaded) {
      if (source?.receiptLink?.trim())
        throw new Error("Use a file or a link for each supporting document.");
      return uploaded;
    }
    if (source?.receiptDocumentId) {
      if (!savedIds.has(source.receiptDocumentId))
        throw new Error("The supporting document is not part of this claim.");
      if (source.receiptLink?.trim())
        throw new Error("Use a file or a link for each supporting document.");
      return {
        receiptDocumentId: source.receiptDocumentId,
        receiptFileName: source.receiptFileName,
        receiptMimeType: source.receiptMimeType,
        receiptFileSize: source.receiptFileSize,
      };
    }
    const link = source?.receiptLink?.trim();
    if (link) {
      const error = validHttpUrl(link, "Supporting document link");
      if (error) throw new Error(error);
    }
    return { ...emptyClaimReceipt(), receiptLink: link || undefined };
  }
  const lines = input.lines.map((line) => {
    const primary = receiptFor(line.id, 1, line);
    const secondary = receiptFor(line.id, 2, line.additionalReceipt);
    return {
      ...line,
      receiptDocumentId: primary.receiptDocumentId,
      receiptLink: primary.receiptLink,
      receiptFileName: primary.receiptFileName,
      receiptMimeType: primary.receiptMimeType,
      receiptFileSize: primary.receiptFileSize,
      additionalReceipt:
        secondary.receiptDocumentId || secondary.receiptLink
          ? secondary
          : undefined,
    };
  });
  return {
    lines,
    documentIds: [...documents.values()].flatMap((receipt) =>
      receipt.receiptDocumentId ? [receipt.receiptDocumentId] : [],
    ),
  };
}

async function notifyClaimProjectManagers(
  tx: Prisma.TransactionClient,
  record: StoredClaim,
  requesterId: string,
  itemsByManager: Map<string, string[]>,
) {
  const snapshot = readSnapshot(record);
  const recipients = new Map<string, string>();
  for (const [managerId, items] of itemsByManager) {
    if (managerId !== requesterId) recipients.set(managerId,
      "For information only. Project items: " + items.join(", ") + ". No approval is required.");
  }
  if (snapshot.directorApproverId && snapshot.directorApproverId !== requesterId)
    recipients.set(snapshot.directorApproverId,
      "For information only. Finance verifies and processes first; bank approval is requested later through Slack.");
  const finance = await tx.userOrgMembership.findMany({
    where: {
      organization_id: record.organization_id, is_active: true,
      membership_status: "ACTIVE", user_id: { not: requesterId },
      roles: { some: { role: OrgRole.FINANCE_ADMIN } }
    },
    select: { user_id: true },
  });
  for (const member of finance) recipients.set(member.user_id, "Ready for Finance verification and processing.");
  if (!recipients.size) return;
  const reference = record.submission_number ?? record.id;
  await tx.inAppNotification.createMany({
    data: [...recipients].map(([recipientId, message]) => ({
      id: randomUUID(), recipient_id: recipientId, actor_id: requesterId,
      type: "CLAIM_SUBMITTED", entity_type: "EXPENSE_CLAIM", entity_id: record.id,
      reference_number: reference, title: "Claim submitted", message: reference + ": " + message,
      href: "/beta/payment-records/claims/" + encodeURIComponent(reference),
    }))
  });
}

export async function createClaimInDatabase(
  rawInput: CreateClaimInput,
  receiptUploads: ClaimReceiptUpload[],
  mode: "draft" | "submit" = "submit",
) {
  if (mode === "submit") {
    const dateError = validateClaimDates(rawInput);
    if (dateError) throw new Error(dateError);
  }
  const draftInput = normalizeClaimInput(rawInput);
  for (const upload of receiptUploads) {
    assertClaimFile(upload);
  }

  const prepared = receiptUploads.map((upload) => {
    const storageKey = `claims/${safeSegment(draftInput.organizationId)}/${safeSegment(draftInput.requesterId)}/${randomUUID()}.${receiptExtensions[upload.mimeType]}`;
    return { ...upload, storageKey, filePath: resolvePrivateFile(storageKey) };
  });
  try {
    for (const upload of prepared) {
      await mkdir(path.dirname(upload.filePath), { recursive: true });
      await writeFile(upload.filePath, upload.bytes, { flag: "wx" });
    }
  } catch (error) {
    await Promise.all(
      prepared.map((upload) => unlink(upload.filePath).catch(() => undefined)),
    );
    throw error;
  }

  try {
    return await prisma.$transaction(async (tx) => {
      await requireActiveMembership(
        tx,
        draftInput.organizationId,
        draftInput.requesterId,
      );
      const { input, itemsByManager } = await claimProjectRouting(
        tx,
        draftInput,
        mode,
      );
      if (mode === "submit") {
        await requireRole(
          tx,
          input.organizationId,
          input.directorApproverId ?? "",
          OrgRole.DIRECTOR,
        );
        if (input.directorApproverId === input.requesterId)
          throw new Error(
            "Choose another Director to approve the bank payment.",
          );
      }
      const receipts = await storeClaimReceipts(tx, input, prepared);
      const storedInput = { ...input, lines: receipts.lines };
      const context = await policyContextInTransaction(
        tx,
        input.organizationId,
        input.requesterId,
        input.claimDate,
      );
      const validation =
        mode === "submit" ? validateClaimInput(storedInput, context) : "";
      if (validation) throw new Error(validation);

      const total = claimTotal(storedInput.claimType, storedInput.lines);
      const claimNumber = await nextClaimNumber(
        tx,
        input.organizationId,
        input.claimDate,
      );
      const lineDates = input.lines.map(
        (line) => new Date(`${line.expenseDate || input.claimDate}T12:00:00`),
      );
      const claimPeriodStart = new Date(
        Math.min(...lineDates.map((value) => value.getTime())),
      );
      const claimPeriodEnd = new Date(
        Math.max(...lineDates.map((value) => value.getTime())),
      );

      if (mode === "submit" && !input.directorApproverId)
        throw new Error(
          "Select the Director who will approve the bank payment.",
        );
      const firstState =
        mode === "draft" ? "DRAFT" : "PENDING_FINANCE_VERIFICATION";
      const firstAssignee =
        mode === "draft"
          ? undefined
          : await activeFinanceUser(tx, input.organizationId, input.requesterId);
      const submission = await tx.submission.create({
        data: {
          organization_id: input.organizationId,
          payment_type: paymentTypeForClaim(storedInput.claimType),
          current_state_code: firstState,
          current_state_group:
            mode === "draft"
              ? StateGroup.DRAFT
              : StateGroup.PENDING_VERIFICATION,
          current_assignee_id: firstAssignee,
          submission_number: claimNumber,
          submitted_by_id: input.requesterId,
          submitted_at: mode === "submit" ? new Date() : null,
          total_amount: new Prisma.Decimal(total.toFixed(2)),
          currency: "MYR",
          description: storedInput.notes || storedInput.lines[0]?.details,
          claim_detail: {
            create: {
              claim_period_start: claimPeriodStart,
              claim_period_end: claimPeriodEnd,
              claim_notes: storedInput.notes,
            },
          },
          lines: {
            create: storedInput.lines.map((line, index) => ({
              line_number: index + 1,
              description: line.details,
              amount: new Prisma.Decimal(
                (storedInput.claimType === "MILEAGE"
                  ? Number(line.kilometers) *
                  (Number(line.kilometers) <= 500 ? 0.5 : 0.3)
                  : Number(line.amount)
                ).toFixed(2),
              ),
            })),
          },
          transitions: {
            create: {
              from_state_code: "DRAFT",
              to_state_code: firstState,
              action_code: "CREATE",
              actor_type: ActorType.INTERNAL_USER,
              actor_user_id: input.requesterId,
              metadata_json: {
                snapshot: storedInput,
              } as unknown as Prisma.InputJsonValue,
            },
          },
          approval_steps: undefined,
          evidence: {
            create: receipts.documentIds.map((documentId) => ({
              document_id: documentId,
              evidence_type_code: "SUPPORTING_DOC",
            })),
          },
        },
        include,
      });

      await tx.auditEvent.create({
        data: {
          organization_id: input.organizationId,
          submission_id: submission.id,
          event_type: mode === "draft" ? "claim.draft_saved" : "claim.created",
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: input.requesterId,
          payload_json: {
            claimType: storedInput.claimType,
            techExtended: storedInput.techExtended,
            totalAmount: total,
            receiptCount: storedInput.lines.flatMap(claimReceipts).length,
          } as Prisma.InputJsonValue,
        },
      });
      if (mode === "submit") await notifyClaimProjectManagers(
        tx,
        submission,
        storedInput.requesterId,
        itemsByManager,
      );
      return mapClaim(submission);
    });
  } catch (error) {
    await Promise.all(
      prepared.map((upload) => unlink(upload.filePath).catch(() => undefined)),
    );
    throw error;
  }
}

export async function updateClaimDraftInDatabase(
  id: string,
  rawInput: CreateClaimInput,
  receiptUploads: ClaimReceiptUpload[],
  mode: "draft" | "submit",
) {
  if (mode === "submit") {
    const dateError = validateClaimDates(rawInput);
    if (dateError) throw new Error(dateError);
  }
  const draftInput = normalizeClaimInput(rawInput);
  for (const upload of receiptUploads) {
    assertClaimFile(upload);
  }
  const prepared = receiptUploads.map((upload) => {
    const storageKey = `claims/${safeSegment(draftInput.organizationId)}/${safeSegment(draftInput.requesterId)}/${randomUUID()}.${receiptExtensions[upload.mimeType]}`;
    return { ...upload, storageKey, filePath: resolvePrivateFile(storageKey) };
  });
  try {
    for (const upload of prepared) {
      await mkdir(path.dirname(upload.filePath), { recursive: true });
      await writeFile(upload.filePath, upload.bytes, { flag: "wx" });
    }
  } catch (error) {
    await Promise.all(
      prepared.map((upload) => unlink(upload.filePath).catch(() => undefined)),
    );
    throw error;
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await getStoredClaim(tx, id);
      if (existing.organization_id !== draftInput.organizationId)
        throw new Error("The Claim request could not be found.");
      if (
        existing.current_state_code !== "DRAFT"
      )
        throw new Error(
          "Only an unsubmitted Draft can be edited. Rejected Claims are closed; submit a new Claim.",
        );
      if (existing.submitted_by_id !== draftInput.requesterId)
        throw new Error(
          "Only the claimant who created this Draft can update it.",
        );
      await requireActiveMembership(
        tx,
        existing.organization_id,
        draftInput.requesterId,
      );
      const { input, itemsByManager } = await claimProjectRouting(
        tx,
        draftInput,
        mode,
      );
      if (mode === "submit") {
        await requireRole(
          tx,
          input.organizationId,
          input.directorApproverId ?? "",
          OrgRole.DIRECTOR,
        );
        if (input.directorApproverId === input.requesterId)
          throw new Error(
            "Choose another Director to approve the bank payment.",
          );
      }

      const receipts = await storeClaimReceipts(
        tx,
        input,
        prepared,
        readSnapshot(existing),
      );
      const storedInput = { ...input, lines: receipts.lines };
      const context = await policyContextInTransaction(
        tx,
        input.organizationId,
        input.requesterId,
        input.claimDate,
      );
      const validation =
        mode === "submit" ? validateClaimInput(storedInput, context) : "";
      if (validation) throw new Error(validation);

      if (mode === "submit" && !input.directorApproverId)
        throw new Error(
          "Select the Director who will approve the bank payment.",
        );
      const nextState =
        mode === "draft" ? "DRAFT" : "PENDING_FINANCE_VERIFICATION";
      const assignee =
        mode === "draft"
          ? undefined
          : await activeFinanceUser(tx, input.organizationId, input.requesterId);
      const total = claimTotal(storedInput.claimType, storedInput.lines);
      const lineDates = storedInput.lines.map(
        (line) => new Date(`${line.expenseDate || input.claimDate}T12:00:00`),
      );
      const claimPeriodStart = new Date(
        Math.min(...lineDates.map((value) => value.getTime())),
      );
      const claimPeriodEnd = new Date(
        Math.max(...lineDates.map((value) => value.getTime())),
      );

      await tx.submissionLine.deleteMany({
        where: { submission_id: existing.id },
      });
      await tx.approvalDecision.deleteMany({
        where: { approval_step: { submission_id: existing.id } },
      });
      await tx.approvalStep.deleteMany({
        where: { submission_id: existing.id },
      });
      const submission = await tx.submission.update({
        where: { id: existing.id },
        data: {
          payment_type: paymentTypeForClaim(storedInput.claimType),
          current_state_code: nextState,
          current_state_group:
            mode === "draft"
              ? StateGroup.DRAFT
              : StateGroup.PENDING_VERIFICATION,
          current_assignee_id: assignee,
          submitted_at: mode === "submit" ? new Date() : null,
          total_amount: new Prisma.Decimal(total.toFixed(2)),
          description: storedInput.notes || storedInput.lines[0]?.details,
          claim_detail: {
            update: {
              claim_period_start: claimPeriodStart,
              claim_period_end: claimPeriodEnd,
              claim_notes: storedInput.notes,
            },
          },
          lines: {
            create: storedInput.lines.map((line, index) => ({
              line_number: index + 1,
              description: line.details,
              amount: new Prisma.Decimal(
                (storedInput.claimType === "MILEAGE"
                  ? Number(line.kilometers) *
                  (Number(line.kilometers) <= 500 ? 0.5 : 0.3)
                  : Number(line.amount)
                ).toFixed(2),
              ),
            })),
          },
          approval_steps: undefined,
          transitions: {
            create: {
              from_state_code: existing.current_state_code,
              to_state_code: nextState,
              action_code: mode === "draft" ? "SAVE_DRAFT" : "SUBMIT_DRAFT",
              actor_type: ActorType.INTERNAL_USER,
              actor_user_id: input.requesterId,
              metadata_json: {
                snapshot: storedInput,
              } as unknown as Prisma.InputJsonValue,
            },
          },
          evidence: receipts.documentIds.length
            ? {
              create: receipts.documentIds.map((documentId) => ({
                document_id: documentId,
                evidence_type_code: "SUPPORTING_DOC",
              })),
            }
            : undefined,
        },
        include,
      });
      if (mode === "submit") await notifyClaimProjectManagers(
        tx,
        submission,
        storedInput.requesterId,
        itemsByManager,
      );
      return mapClaim(submission);
    });
  } catch (error) {
    await Promise.all(
      prepared.map((upload) => unlink(upload.filePath).catch(() => undefined)),
    );
    throw error;
  }
}

export async function listClaimsFromDatabase(scope: {
  role: string;
  userId: string;
}) {
  const records = await prisma.submission.findMany({
    where: {
      payment_type: { in: CLAIM_PAYMENT_TYPES },
      ...(scope.role === "manager"
        ? {
          OR: [
            {
              transitions: {
                some: {
                  metadata_json: {
                    path: ["snapshot", "managerApproverId"],
                    equals: scope.userId,
                  },
                },
              },
            },
            {
              transitions: {
                some: {
                  metadata_json: {
                    path: ["snapshot", "managerApproverIds"],
                    array_contains: [scope.userId],
                  },
                },
              },
            },
            { current_assignee_id: scope.userId },
            { approval_steps: { some: { assigned_user_id: scope.userId } } },
            { submitted_by_id: scope.userId },
          ],
        }
        : scope.role === "director"
          ? {
            OR: [
              {
                transitions: {
                  some: {
                    metadata_json: {
                      path: ["snapshot", "directorApproverId"],
                      equals: scope.userId,
                    },
                  },
                },
              },
              { current_assignee_id: scope.userId },
              {
                approval_steps: { some: { assigned_user_id: scope.userId } },
              },
              { submitted_by_id: scope.userId },
            ],
          }
          : scope.role === "finance"
            ? {
              OR: [
                { current_assignee_id: scope.userId },
                {
                  current_state_code: {
                    in: [
                      "PENDING_MANAGER_APPROVAL",
                      "PENDING_DIRECTOR_APPROVAL",
                      "PENDING_FINANCE_PROCESSING",
                      "PENDING_FINANCE_VERIFICATION",
                      "APPROVED_FOR_PAYMENT",
                      "PAYMENT_PROCESSED",
                      "APPROVED_IN_BANK",
                    ],
                  },
                },
                { submitted_by_id: scope.userId },
                {
                  transitions: {
                    some: {
                      actor_user_id: scope.userId,
                      action_code: {
                        in: ["VERIFY_BY_FINANCE", "PROCESS_BY_FINANCE"],
                      },
                    },
                  },
                },
              ],
            }
            : scope.role === "staff"
              ? { submitted_by_id: scope.userId }
              : {}),
    },
    include,
    orderBy: { updated_at: "desc" },
    take: 1000,
  });
  return (
    await Promise.all(
      records.map(async (record) => {
        try {
          if (
            scope.role === "manager" &&
            record.submitted_by_id !== scope.userId
          ) {
            const snapshot = readSnapshot(record);
            if (
              !isClaimManager(snapshot, scope.userId) &&
              record.current_assignee_id !== scope.userId &&
              !record.approval_steps.some(
                (step) =>
                  step.assigned_user_id === scope.userId &&
                  step.required_role === OrgRole.MANAGER,
              )
            ) {
              return null;
            }
          }
          return await mapClaim(record);
        } catch {
          return null;
        }
      }),
    )
  ).filter((record): record is ClaimRecord => record !== null);
}

export async function getClaimFromDatabase(id: string) {
  const record = await prisma.submission.findFirst({
    where: {
      payment_type: { in: CLAIM_PAYMENT_TYPES },
      OR: [{ id }, { submission_number: id }],
    },
    include,
  });
  return record ? mapClaim(record) : null;
}

export async function deleteClaimDraftFromDatabase(
  id: string,
  organizationId: string,
  requesterId: string,
) {
  const deletedFiles = await prisma.$transaction(
    async (tx) => {
      const where = {
        id,
        organization_id: organizationId,
        submitted_by_id: requesterId,
        payment_type: { in: CLAIM_PAYMENT_TYPES },
        current_state_code: "DRAFT",
        submitted_at: null,
        transitions: { none: { to_state_code: { not: "DRAFT" } } },
      } satisfies Prisma.SubmissionWhereInput;
      const draft = await tx.submission.findFirst({
        where,
        select: { evidence: { select: { document_id: true } } },
      });
      if (!draft) return null;
      const deleted = await tx.submission.deleteMany({ where });
      if (!deleted.count) return null;
      if (!draft.evidence.length) return [];

      const documents = await tx.document.findMany({
        where: {
          id: { in: draft.evidence.map((item) => item.document_id) },
          organization_id: organizationId,
          uploaded_by_id: requesterId,
          document_type: "SUPPORTING_DOC",
          storage_bucket: "local-private",
          evidence: { none: {} },
          signature_events: { none: {} },
          export_files: { none: {} },
        },
        select: { id: true, storage_key: true },
      });
      const removedDocuments = await tx.document.deleteMany({
        where: {
          id: { in: documents.map((document) => document.id) },
          evidence: { none: {} },
          signature_events: { none: {} },
          export_files: { none: {} },
        },
      });
      if (removedDocuments.count !== documents.length) {
        throw new Error(
          "The draft attachments changed. Try deleting the draft again.",
        );
      }
      return documents;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  if (!deletedFiles) return false;

  for (const document of deletedFiles) {
    try {
      await unlink(resolvePrivateFile(document.storage_key));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        console.error(
          "Could not remove a deleted Claim draft attachment.",
          document.id,
          error,
        );
      }
    }
  }
  return true;
}

async function getStoredClaim(tx: Prisma.TransactionClient, id: string) {
  const record = await tx.submission.findFirst({
    where: {
      payment_type: { in: CLAIM_PAYMENT_TYPES },
      OR: [{ id }, { submission_number: id }],
    },
    include,
  });
  if (!record) throw new Error("The Claim request could not be found.");
  return record;
}

export async function approveClaimByManagerInDatabase(
  id: string,
  managerId: string,
): Promise<ClaimRecord> {
  void id;
  void managerId;
  throw new Error(
    "Managers are notified for information only and cannot approve Claims.",
  );
}
export async function returnClaimByManagerInDatabase(
  id: string,
  managerId: string,
  reason: string,
): Promise<ClaimRecord> {
  void id;
  void managerId;
  void reason;
  throw new Error(
    "Managers are notified for information only and cannot return Claims.",
  );
}

export async function verifyClaimByFinanceInDatabase(
  id: string,
  financeId: string,
) {
  return prisma.$transaction(async (tx) => {
    const record = await getStoredClaim(tx, id);
    if (record.submitted_by_id === financeId)
      throw new Error("Another Finance user must act on this Claim.");
    const financeVerificationStates = [
      "PENDING_MANAGER_APPROVAL",
      "PENDING_DIRECTOR_APPROVAL",
      "PENDING_FINANCE_VERIFICATION",
      "PENDING_FINANCE_PROCESSING",
    ];
    if (!financeVerificationStates.includes(record.current_state_code))
      throw new Error(
        "Only a Claim pending Finance verification can be forwarded.",
      );
    await requireRole(
      tx,
      record.organization_id,
      financeId,
      OrgRole.FINANCE_ADMIN,
    );
    return mapClaim(
      await tx.submission.update({
        where: { id: record.id },
        data: {
          current_state_code: "APPROVED_FOR_PAYMENT",
          current_state_group: StateGroup.PENDING_VERIFICATION,
          current_assignee_id: financeId,
          transitions: {
            create: {
              from_state_code: record.current_state_code,
              to_state_code: "APPROVED_FOR_PAYMENT",
              action_code: "VERIFY_BY_FINANCE",
              actor_type: ActorType.INTERNAL_USER,
              actor_user_id: financeId,
            },
          },
        },
        include,
      }),
    );
  });
}

/** Compatibility endpoints: request-stage Director decisions are retired.
 * Bank decisions remain in decideClaimInBankInDatabase (also used by Slack).
 */
export async function forwardClaimByDirectorInDatabase(
  id: string,
  directorId: string,
) {
  void id;
  void directorId;
  throw new Error(
    "Claims go directly to Finance. Director approval is available only after Finance processes the payment.",
  );
}
export async function returnClaimByDirectorInDatabase(
  id: string,
  directorId: string,
  reason: string,
) {
  void id;
  void directorId;
  void reason;
  throw new Error(
    "Claims go directly to Finance. Use the existing bank payment decision to return a processed payment to Finance.",
  );
}

export async function processClaimByFinanceInDatabase(
  id: string,
  financeId: string,
  input: ClaimFinanceInput,
) {
  if (!input.paymentDate || !input.paymentReference.trim())
    throw new Error("Payment date and payment reference are required.");
  if (!isClaimPaymentRunDate(input.paymentDate))
    throw new Error(
      "Claims must use the 15th or 30th calendar-date payment run (February: month-end), including weekends and public holidays.",
    );
  return bankTransaction(async (tx) => {
    await assertBankReservation(tx, id);
    const record = await getStoredClaim(tx, id);
    if (record.submitted_by_id === financeId)
      throw new Error("Another Finance user must act on this Claim.");
    if (
      ![
        "PENDING_MANAGER_APPROVAL",
        "PENDING_DIRECTOR_APPROVAL",
        "PENDING_FINANCE_PROCESSING",
        "PENDING_FINANCE_VERIFICATION",
        "APPROVED_FOR_PAYMENT",
      ].includes(record.current_state_code)
    )
      throw new Error(
        "This Claim is not ready for Finance payment processing.",
      );
    await requireRole(
      tx,
      record.organization_id,
      financeId,
      OrgRole.FINANCE_ADMIN,
    );
    return mapClaim(
      await tx.submission.update({
        where: { id: record.id },
        data: {
          current_state_code: "PAYMENT_PROCESSED",
          current_state_group: StateGroup.PENDING_VERIFICATION,
          current_assignee_id: financeId,
          transitions: {
            create: {
              from_state_code: record.current_state_code,
              to_state_code: "PAYMENT_PROCESSED",
              action_code: "PROCESS_BY_FINANCE",
              actor_type: ActorType.INTERNAL_USER,
              actor_user_id: financeId,
              metadata_json: {
                paymentDate: input.paymentDate,
                paymentRunAt: `${input.paymentDate}T17:00:00+08:00`,
                paymentReference: input.paymentReference.trim(),
                notes: input.notes?.trim() || null,
              } as Prisma.InputJsonValue,
            },
          },
        },
        include,
      }),
    );
  });
}

export async function decideClaimInBankInDatabase(
  id: string,
  directorId: string,
  decision: "APPROVED_IN_BANK" | "RETURN_TO_FINANCE",
  reason?: string,
) {
  return prisma.$transaction(async (tx) => {
    const record = await getStoredClaim(tx, id);
    if (record.submitted_by_id === directorId) throw new Error("Another Director must approve this bank payment.");
    if (record.current_state_code !== "PAYMENT_PROCESSED")
      throw new Error(
        "Only a processed Claim waiting for bank approval can be decided.",
      );
    const assignedDirector = readSnapshot(record).directorApproverId;
    if (!assignedDirector || assignedDirector !== directorId)
      throw new Error(
        "Only the assigned Director can decide this bank payment.",
      );
    await requireRole(tx, record.organization_id, directorId, OrgRole.DIRECTOR);
    if (decision === "RETURN_TO_FINANCE" && (reason?.trim().length ?? 0) < 5)
      throw new Error(
        "Enter a clear reason for returning the payment to Finance.",
      );
    const nextState =
      decision === "APPROVED_IN_BANK"
        ? "APPROVED_IN_BANK"
        : "PENDING_FINANCE_VERIFICATION";
    const financeActor = [...record.transitions]
      .reverse()
      .find((item) => item.action_code === "PROCESS_BY_FINANCE")?.actor_user_id;
    await tx.submissionTransition.create({
      data: {
        submission_id: record.id,
        from_state_code: "PAYMENT_PROCESSED",
        to_state_code: nextState,
        action_code: decision,
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: directorId,
        reason_text: reason?.trim(),
      },
    });
    await tx.submission.update({
      where: { id: record.id },
      data: {
        current_state_code: nextState,
        current_state_group: StateGroup.PENDING_VERIFICATION,
        current_assignee_id: financeActor ?? null,
      },
    });
    await tx.auditEvent.create({
      data: {
        organization_id: record.organization_id,
        submission_id: record.id,
        event_type: `claim.${decision.toLowerCase()}`,
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: directorId,
        payload_json: { reason: reason?.trim() ?? null },
      },
    });
    return mapClaim(await getStoredClaim(tx, record.id));
  });
}

export async function uploadClaimPaymentProofInDatabase(
  id: string,
  financeId: string,
  upload: Omit<ClaimReceiptUpload, "lineId">,
) {
  assertClaimFile(upload);
  const extension = receiptExtensions[upload.mimeType];
  const storageKey = `claims/payment-proofs/${safeSegment(financeId)}/${randomUUID()}.${extension}`;
  const filePath = resolvePrivateFile(storageKey);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, upload.bytes, { flag: "wx" });
  try {
    return await prisma.$transaction(async (tx) => {
      const record = await getStoredClaim(tx, id);
      if (record.submitted_by_id === financeId)
        throw new Error("Another Finance user must act on this Claim.");
      if (record.current_state_code !== "APPROVED_IN_BANK")
        throw new Error(
          "Director bank approval is required before uploading transaction proof.",
        );
      await requireRole(
        tx,
        record.organization_id,
        financeId,
        OrgRole.FINANCE_ADMIN,
      );
      const document = await tx.document.create({
        data: {
          organization_id: record.organization_id,
          document_type: "PAYMENT_PROOF",
          storage_bucket: "local-private",
          storage_key: storageKey,
          original_file_name: upload.fileName,
          mime_type: upload.mimeType,
          file_size_bytes: upload.bytes.length,
          sha256_hash: createHash("sha256").update(upload.bytes).digest("hex"),
          uploaded_by_id: financeId,
        },
      });
      return mapClaim(
        await tx.submission.update({
          where: { id: record.id },
          data: {
            current_state_code: "COMPLETED",
            current_state_group: StateGroup.COMPLETE,
            current_assignee_id: null,
            closed_at: new Date(),
            evidence: {
              create: {
                document_id: document.id,
                evidence_type_code: "PAYMENT_PROOF",
              },
            },
            transitions: {
              create: [{
                from_state_code: record.current_state_code,
                to_state_code: "TRANSACTION_PROOF_UPLOADED",
                action_code: "UPLOAD_TRANSACTION_PROOF",
                actor_type: ActorType.INTERNAL_USER,
                actor_user_id: financeId,
                metadata_json: {
                  documentId: document.id,
                  fileName: upload.fileName,
                } as Prisma.InputJsonValue,
              }, {
                from_state_code: "TRANSACTION_PROOF_UPLOADED", to_state_code: "COMPLETED",
                action_code: "COMPLETE", actor_type: ActorType.INTERNAL_USER,
                actor_user_id: financeId,
              }],
            },
          },
          include,
        }),
      );
    });
  } catch (error) {
    await unlink(filePath).catch(() => undefined);
    throw error;
  }
}

export async function completeClaimByFinanceInDatabase(
  id: string,
  financeId: string,
) {
  return prisma.$transaction(async (tx) => {
    const record = await getStoredClaim(tx, id);
    if (record.submitted_by_id === financeId)
      throw new Error("Another Finance user must act on this Claim.");
    if (record.current_state_code !== "TRANSACTION_PROOF_UPLOADED")
      throw new Error(
        "Upload the payment transaction proof before completing this Claim.",
      );
    await requireRole(
      tx,
      record.organization_id,
      financeId,
      OrgRole.FINANCE_ADMIN,
    );
    await assertStoredClaimPaymentProof(tx, record);
    return mapClaim(
      await tx.submission.update({
        where: { id: record.id },
        data: {
          current_state_code: "COMPLETED",
          current_state_group: StateGroup.COMPLETE,
          current_assignee_id: null,
          closed_at: new Date(),
          transitions: {
            create: {
              from_state_code: "TRANSACTION_PROOF_UPLOADED",
              to_state_code: "COMPLETED",
              action_code: "COMPLETE",
              actor_type: ActorType.INTERNAL_USER,
              actor_user_id: financeId,
            },
          },
        },
        include,
      }),
    );
  });
}

export async function returnClaimByFinanceInDatabase(
  id: string,
  financeId: string,
  reason: string,
) {
  if (reason.trim().length < 5)
    throw new Error("Enter a rejection reason of at least five characters.");
  return bankTransaction(async (tx) => {
    await assertBankReservation(tx, id);
    const record = await getStoredClaim(tx, id);
    if (record.submitted_by_id === financeId)
      throw new Error("Another Finance user must act on this Claim.");
    if (
      ![
        "PENDING_MANAGER_APPROVAL",
        "PENDING_DIRECTOR_APPROVAL",
        "PENDING_FINANCE_PROCESSING",
        "PENDING_FINANCE_VERIFICATION",
        "APPROVED_FOR_PAYMENT",
      ].includes(record.current_state_code)
    )
      throw new Error("Only a Claim awaiting Finance action can be rejected.");
    await requireRole(
      tx,
      record.organization_id,
      financeId,
      OrgRole.FINANCE_ADMIN,
    );
    await tx.auditEvent.create({
      data: {
        organization_id: record.organization_id, submission_id: record.id,
        event_type: "claim.rejected", actor_type: ActorType.INTERNAL_USER,
        actor_user_id: financeId, payload_json: { reason: reason.trim(), final: true },
      }
    });
    await tx.inAppNotification.createMany({
      data: [{
        id: randomUUID(), recipient_id: record.submitted_by_id, actor_id: financeId,
        type: "CLAIM_RETURNED", entity_type: "EXPENSE_CLAIM", entity_id: record.id,
        reference_number: record.submission_number ?? record.id, title: "Claim rejected and closed",
        message: "This Claim cannot be edited. Submit a new Claim if payment is still needed. Reason: " + reason.trim(),
        href: "/beta/payment-records/claims/" + encodeURIComponent(record.submission_number ?? record.id),
      }]
    });
    return mapClaim(
      await tx.submission.update({
        where: { id: record.id },
        data: {
          current_state_code: "REJECTED",
          current_state_group: StateGroup.REJECTED,
          current_assignee_id: null,
          closed_at: new Date(),
          transitions: {
            create: {
              from_state_code: record.current_state_code,
              to_state_code: "REJECTED",
              action_code: "RETURN_BY_FINANCE",
              actor_type: ActorType.INTERNAL_USER,
              actor_user_id: financeId,
              reason_text: reason.trim(),
            },
          },
        },
        include,
      }),
    );
  });
}

export async function readClaimReceiptFromDatabase(
  documentId: string,
  userId: string,
  organizationId: string,
) {
  const document = await prisma.document.findFirst({
    where: {
      id: documentId,
      document_type: { in: ["SUPPORTING_DOC", "PAYMENT_PROOF"] },
      evidence: {
        some: {
          submission: {
            organization_id: organizationId,
            payment_type: { in: CLAIM_PAYMENT_TYPES },
          },
        },
      },
    },
    include: {
      evidence: {
        where: {
          submission: {
            organization_id: organizationId,
            payment_type: { in: CLAIM_PAYMENT_TYPES },
          },
        },
        include: { submission: { select: { organization_id: true } } },
        take: 1,
      },
    },
  });
  if (
    !document ||
    !document.evidence.length ||
    document.storage_bucket !== "local-private"
  )
    return null;
  const membership = await prisma.userOrgMembership.findFirst({
    where: {
      organization_id: organizationId,
      user_id: userId,
      is_active: true,
      membership_status: "ACTIVE",
    },
    select: { id: true },
  });
  if (!membership)
    throw new Error("You do not have access to this claim receipt.");
  return {
    document,
    bytes: await readFile(resolvePrivateFile(document.storage_key)),
  };
}
