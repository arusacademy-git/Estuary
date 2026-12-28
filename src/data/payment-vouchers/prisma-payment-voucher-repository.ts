import { isPaymentVoucherCalendarDate } from "@/domain/payment-vouchers/submission-schema";
import { auth } from "@/auth";
import { resolveBulkAccountOptions } from "@/domain/payment-vouchers/bulk-google-sheet";
import {
  bankTransaction,
  assertBankReservation,
} from "@/features/payment-request/finance-slack/finance-bank-reservation";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, writeFile, unlink, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { ActorType, PaymentMode, PaymentType, Prisma, StateGroup } from "@prisma/client";

import { programmeManagerIds } from "@/data/payment-requests/shared/programme-managers";
import { loadInvoiceSubprojects } from "@/lib/administration/subproject-directory";
import { validateInvoiceSubproject } from "@/features/administration/subprojects";
import { prisma } from "@/lib/db/prisma";

import type {
  CreatePaymentVoucherInput,
  PaymentVoucherLineInput,
  PaymentVoucherRecord,
} from "@/domain/payment-vouchers/types";

const paymentVoucherInclude = {
  pv_detail: true,
  lines: {
    include: {
      gl_account: true,
      project: true,
    },
    orderBy: {
      line_number: "asc" as const,
    },
  },
  transitions: {
    orderBy: {
      created_at: "asc" as const,
    },
  },
  approval_steps: {
    include: {
      decision: true,
    },
    orderBy: {
      step_number: "asc" as const,
    },
  },
  evidence: {
    include: {
      document: true,
    },
    orderBy: {
      created_at: "asc" as const,
    },
  },
  external_tokens: {
    orderBy: {
      created_at: "desc" as const,
    },
  },
} satisfies Prisma.SubmissionInclude;

type StoredPaymentVoucher = Prisma.SubmissionGetPayload<{
  include: typeof paymentVoucherInclude;
}>;

type PaymentVoucherSnapshot = {
  requesterRole?: string;
  workflowVersion?: number;
  division?: string;
  projectSubCode?: string;
  directorId?: string;
  projectManagerId?: string;
  pvDate?: string;
  recipientReference?: string;
  recipientIsMalaysian?: boolean;
  lines?: PaymentVoucherLineInput[];
};

export type FinancePaymentInformationInput = {
  financeId: string;
  paymentDate: string;
  paymentRemarks?: string;
  paymentProofFileName?: string;
};

export type IssuedRecipientLink = {
  voucher: PaymentVoucherRecord;
  token: string;
  expiresAt: string;
};

export type RecipientDigitalSignatureInput = {
  signatureFileName: string;
  signatureDataUrl: string;
  confirmedPaymentReceived: boolean;
  requestIp?: string;
  requestUserAgent?: string;
};

export type ManualSignedPaymentVoucherInput = {
  fileName: string;
  dataUrl: string;
  confirmedPaymentReceived: boolean;
  requestIp?: string;
  requestUserAgent?: string;
};

function assertVoucherFile(file: { fileName: string; mimeType: string; bytes: Uint8Array }, maximum: number) {
  const bytes = Buffer.from(file.bytes);
  const extension = file.fileName.toLowerCase().split(".").pop();
  const valid = file.mimeType === "application/pdf"
    ? extension === "pdf" && bytes.subarray(0, 5).toString("ascii") === "%PDF-" && /%%EOF\s*$/.test(bytes.subarray(-1024).toString("ascii"))
    : file.mimeType === "image/png"
      ? extension === "png" && bytes.length >= 33 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) && bytes.subarray(12, 16).toString("ascii") === "IHDR" && bytes.subarray(-8, -4).toString("ascii") === "IEND"
      : file.mimeType === "image/jpeg" && ["jpg", "jpeg"].includes(extension ?? "") && bytes.length >= 4 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 && bytes.at(-2) === 255 && bytes.at(-1) === 217;
  if (!valid || !bytes.length || bytes.length > maximum)
    throw new Error("Upload a valid PDF, PNG or JPG file with matching content and filename, smaller than the allowed size limit.");
}

function assertVoucherDataUrl(fileName: string, dataUrl: string, kind: "IMAGE" | "PDF") {
  const maximum = (kind === "IMAGE" ? 2 : 2.5) * 1024 * 1024;
  const match = /^data:(image\/(?:png|jpeg)|application\/pdf);base64,([A-Za-z0-9+/]*={0,2})$/.exec(dataUrl);
  if (!match || (kind === "IMAGE" ? !match[1].startsWith("image/") : match[1] !== "application/pdf") ||
    match[2].length > Math.ceil(maximum / 3) * 4)
    throw new Error("Upload a valid PNG or JPG signature image or valid PDF signed voucher, smaller than the allowed size limit.");
  const bytes = Buffer.from(match[2], "base64");
  if (bytes.toString("base64") !== match[2])
    throw new Error("Upload a valid PNG or JPG signature image or valid PDF signed voucher.");
  try { assertVoucherFile({ fileName, mimeType: match[1], bytes }, maximum); }
  catch { throw new Error(kind === "IMAGE" ? "Please upload a valid PNG or JPG signature image, smaller than 2 MB." : "Please upload a valid PDF file, smaller than 2.5 MB."); }
}

async function assertStoredVoucherFile(voucher: StoredPaymentVoucher, kind: "PAYMENT_PROOF" | "SIGNED_DOCUMENT") {
  const document = documentFor(voucher, kind);
  if (!document || document.organization_id !== voucher.organization_id ||
    document.document_type !== kind || document.storage_bucket !== "local-private" || !document.mime_type)
    throw new Error("The original payment transaction proof or signed PV is missing valid stored evidence. Resolve the record before archival.");
  const root = path.resolve(process.env.ESTUARY_PRIVATE_STORAGE_ROOT ??
    (process.env.NODE_ENV === "production" ? path.join(tmpdir(), "estuary-private") : path.join(process.cwd(), "runtime", "private")));
  const filePath = path.resolve(root, document.storage_key);
  if (!filePath.startsWith(`${root}${path.sep}`)) throw new Error("Invalid private PV evidence path.");
  let bytes: Buffer;
  try { bytes = await readFile(filePath); }
  catch { throw new Error("The stored payment proof or signed PV cannot be read. Resolve the evidence before archival."); }
  assertVoucherFile({ fileName: document.original_file_name, mimeType: document.mime_type, bytes }, (kind === "PAYMENT_PROOF" ? 10 : 2.5) * 1024 * 1024);
  if (Number(document.file_size_bytes) !== bytes.length ||
    (document.sha256_hash && document.sha256_hash !== createHash("sha256").update(bytes).digest("hex")))
    throw new Error("The stored payment proof or signed PV does not match its saved evidence.");
}

async function assertCurrentSignedVoucher(voucher: StoredPaymentVoucher) {
  const returnIndex = voucher.transitions.map((item) => item.action_code).lastIndexOf("RETURN_SIGNED_PV");
  const current = voucher.transitions.slice(returnIndex + 1).reverse().find((item) =>
    ["COLLECT_SIGNATURE", "UPLOAD_MANUAL_SIGNED_PV"].includes(item.action_code));
  const metadata = current?.metadata_json;
  if (current) {
    if (!isRecord(metadata)) throw new Error("The current signed PV evidence is missing.");
    if (voucher.pv_detail?.signature_method === "DIGITAL" && typeof metadata.signatureDataUrl === "string" && typeof metadata.signatureFileName === "string") {
      assertVoucherDataUrl(metadata.signatureFileName, metadata.signatureDataUrl, "IMAGE");
      return;
    }
    if (voucher.pv_detail?.signature_method === "UPLOAD" && typeof metadata.signedPvDataUrl === "string" && typeof metadata.signedPvFileName === "string") {
      assertVoucherDataUrl(metadata.signedPvFileName, metadata.signedPvDataUrl, "PDF");
      return;
    }
    throw new Error("The current signed PV evidence is missing or inconsistent.");
  }
  const stored = documentFor(voucher, "SIGNED_DOCUMENT");
  const returned = voucher.transitions[returnIndex];
  if (voucher.pv_detail?.signature_method !== "UPLOAD" || !stored ||
    (returned && stored.created_at <= returned.created_at))
    throw new Error("The current signed PV evidence is missing. Request a new signature before archival.");
  await assertStoredVoucherFile(voucher, "SIGNED_DOCUMENT");
}

function normalizeProjectManagerId(projectManagerId?: string) {
  /*
   * Early beta vouchers used a role-like placeholder instead of the
   * seeded Manager account ID. Keep those records available while new
   * vouchers store the correct Manager user ID.
   */
  return projectManagerId === "operations-manager" ? "nadia-hassan" : projectManagerId;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readSnapshot(voucher: StoredPaymentVoucher): PaymentVoucherSnapshot {
  const snapshotTransition = [...voucher.transitions].reverse().find((transition) => {
    if (
      transition.action_code !== "CREATE" &&
      transition.action_code !== "RESUBMIT" &&
      transition.action_code !== "SUBMIT"
    ) {
      return false;
    }

    const metadata = transition.metadata_json;
    return isRecord(metadata) && isRecord(metadata.snapshot);
  });
  const metadata = snapshotTransition?.metadata_json;

  if (!isRecord(metadata) || !isRecord(metadata.snapshot)) {
    return {};
  }

  return metadata.snapshot as PaymentVoucherSnapshot;
}

function toPaymentMode(value: string): PaymentMode {
  const normalized = value
    .trim()
    .toUpperCase()
    .replaceAll(/[-\s]+/g, "_");

  if (normalized === "CASH") return PaymentMode.CASH;
  if (normalized === "CHEQUE") return PaymentMode.CHEQUE;
  if (normalized === "IBG") return PaymentMode.IBG;
  if (normalized === "DUITNOW") return PaymentMode.DUITNOW;
  return PaymentMode.BANK_TRANSFER;
}

function fromPaymentMode(value: PaymentMode): string {
  const labels: Record<PaymentMode, string> = {
    BANK_TRANSFER: "Bank Transfer",
    CASH: "Cash",
    CHEQUE: "Cheque",
    IBG: "IBG",
    DUITNOW: "DuitNow",
  };

  return labels[value];
}

function toDateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function hashRecipientToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function findTransition(voucher: StoredPaymentVoucher, actionCode: string) {
  return [...voucher.transitions]
    .reverse()
    .find((transition) => transition.action_code === actionCode);
}

function documentFor(voucher: StoredPaymentVoucher, evidenceType: string) {
  return [...voucher.evidence].reverse().find((entry) => entry.evidence_type_code === evidenceType)
    ?.document;
}

export function mapStoredPaymentVoucher(voucher: StoredPaymentVoucher): PaymentVoucherRecord & {
  submittedAt?: string;
  paymentProcessedAt?: string;
  bankApprovedAt?: string;
} {
  if (!voucher.pv_detail) {
    throw new Error(`Submission ${voucher.id} has no Payment Voucher detail.`);
  }

  const detail = voucher.pv_detail;
  const snapshot = readSnapshot(voucher);
  const directorStep = [...voucher.approval_steps]
    .reverse()
    .find((step) => step.required_role === "DIRECTOR");
  const approvedTransition = findTransition(voucher, "APPROVE");
  const rejectedTransition = findTransition(voucher, "REJECT");
  const financeStartedTransition =
    findTransition(voucher, "START_FINANCE_REVIEW") ??
    findTransition(voucher, "START_FINANCE_PROCESSING");
  const generatedPdfTransition = findTransition(voucher, "RECORD_PAYMENT");
  const financeTransition =
    findTransition(voucher, "SAVE_PAYMENT_INFORMATION") ?? generatedPdfTransition;
  const completedTransition = findTransition(voucher, "COMPLETE");
  const inactiveTransition = findTransition(voucher, "MARK_INACTIVE");
  const staffConfirmationTransition = findTransition(voucher, "CONFIRM_SIGNED_PV");
  const recipientLinkTransition = findTransition(voucher, "ISSUE_RECIPIENT_LINK");
  const recipientSignatureTransition = findTransition(voucher, "COLLECT_SIGNATURE");
  const staffManualUploadTransition = findTransition(voucher, "UPLOAD_MANUAL_SIGNED_PV");
  const signedVoucherTransition =
    recipientSignatureTransition && staffManualUploadTransition
      ? recipientSignatureTransition.created_at >= staffManualUploadTransition.created_at
        ? recipientSignatureTransition
        : staffManualUploadTransition
      : (recipientSignatureTransition ?? staffManualUploadTransition);
  const latestRecipientToken = voucher.external_tokens.find(
    (token) => token.token_type === "SIGNATURE_REQUEST",
  );
  const generatedPdf = documentFor(voucher, "GENERATED_PDF");
  const signedPdf = documentFor(voucher, "SIGNED_DOCUMENT");
  const paymentProof = documentFor(voucher, "PAYMENT_PROOF");
  const approvedMetadata = approvedTransition?.metadata_json;
  const financeMetadata = financeTransition?.metadata_json;
  const generatedPdfMetadata = generatedPdfTransition?.metadata_json;
  const recipientSignatureMetadata = signedVoucherTransition?.metadata_json;
  const directorSignatureKey =
    isRecord(approvedMetadata) && typeof approvedMetadata.signatureKey === "string"
      ? approvedMetadata.signatureKey
      : undefined;
  const paymentRemarks =
    isRecord(financeMetadata) && typeof financeMetadata.paymentRemarks === "string"
      ? financeMetadata.paymentRemarks
      : undefined;
  const pendingPaymentProofFileName =
    isRecord(financeMetadata) && typeof financeMetadata.paymentProofFileName === "string"
      ? financeMetadata.paymentProofFileName
      : undefined;
  const generatedPdfFileName =
    isRecord(generatedPdfMetadata) && typeof generatedPdfMetadata.generatedPdfFileName === "string"
      ? generatedPdfMetadata.generatedPdfFileName
      : undefined;

  const storedLines = snapshot.lines?.length
    ? snapshot.lines
    : voucher.lines.map((line) => ({
      accountCode: line.gl_account?.code ?? "",
      description: line.description ?? "",
      quantity: 1,
      unitAmount: Number(line.amount),
      taxAmount: 0,
    }));

  return {
    id: voucher.id,
    organizationId: voucher.organization_id,
    voucherNumber: voucher.submission_number ?? voucher.id,
    status: voucher.current_state_code as PaymentVoucherRecord["status"],
    submitterId: voucher.submitted_by_id,
    directorId: directorStep?.assigned_user_id ?? snapshot.directorId ?? "",
    projectManagerId: normalizeProjectManagerId(snapshot.projectManagerId),
    projectManagerViewedAt: findTransition(voucher, "MANAGER_PREVIEW")?.created_at.toISOString(),
    pvDate: snapshot.pvDate ?? toDateOnly(voucher.created_at),
    division: snapshot.division ?? "",
    projectSubCode: snapshot.projectSubCode,
    recipientName: detail.recipient_name,
    recipientEmail: detail.recipient_email,
    recipientReference: voucher.submission_number ?? voucher.id,
    recipientIc: detail.recipient_ic ?? undefined,
    recipientIsMalaysian: snapshot.recipientIsMalaysian ?? true,
    paymentMethod: fromPaymentMode(detail.payment_mode),
    bankName: detail.recipient_bank_name ?? undefined,
    bankAccountNumber: detail.recipient_bank_account ?? undefined,
    purpose: detail.being_text ?? voucher.description ?? "",
    lines: storedLines,
    amount: Number(voucher.total_amount),
    rejectionRemarks: rejectedTransition?.reason_text ?? undefined,
    rejectedByRole: rejectedTransition
      ? rejectedTransition.from_state_code === "PENDING_DIRECTOR_APPROVAL"
        ? "DIRECTOR"
        : "FINANCE"
      : undefined,
    directorSignatureKey,
    directorApprovedAt: approvedTransition?.created_at.toISOString(),
    financeReviewedAt: financeStartedTransition?.created_at.toISOString(),
    paymentDate: detail.paid_at ? toDateOnly(detail.paid_at) : undefined,
    paymentReference: detail.paid_reference ?? undefined,
    paymentProofFileName: paymentProof?.original_file_name ?? pendingPaymentProofFileName,
    paymentProofUploadedAt: voucher.evidence
      .find((entry) => entry.evidence_type_code === "PAYMENT_PROOF")
      ?.created_at.toISOString(),
    paymentRemarks,
    paymentMadeById: financeTransition?.actor_user_id ?? undefined,
    pvPdfFileName: generatedPdf?.original_file_name ?? generatedPdfFileName,
    pvPdfGeneratedAt:
      generatedPdf?.created_at.toISOString() ?? generatedPdfTransition?.created_at.toISOString(),
    recipientAccessExpiresAt: latestRecipientToken?.expires_at.toISOString(),
    recipientLinkSentAt: recipientLinkTransition?.created_at.toISOString(),
    recipientLinkSentById: recipientLinkTransition?.actor_user_id ?? undefined,
    recipientLinkSendCount: voucher.transitions.filter(
      (transition) => transition.action_code === "ISSUE_RECIPIENT_LINK",
    ).length,
    recipientSignatureMethod:
      detail.signature_method === "UPLOAD"
        ? "MANUAL"
        : detail.signature_method === "DIGITAL"
          ? "DIGITAL"
          : undefined,
    recipientSignedAt: detail.signature_collected_at?.toISOString(),
    recipientConfirmedAt: detail.signature_collected_at
      ? signedVoucherTransition?.created_at.toISOString()
      : undefined,
    recipientSignatureDataUrl:
      detail.signature_collected_at &&
        isRecord(recipientSignatureMetadata) &&
        typeof recipientSignatureMetadata.signatureDataUrl === "string"
        ? recipientSignatureMetadata.signatureDataUrl
        : undefined,
    signedPvFileName:
      detail.signature_method === "DIGITAL" && detail.signature_collected_at
        ? `${voucher.submission_number ?? voucher.id}-signed.pdf`
        : detail.signature_collected_at &&
          isRecord(recipientSignatureMetadata) &&
          typeof recipientSignatureMetadata.signedPvFileName === "string"
          ? recipientSignatureMetadata.signedPvFileName
          : signedPdf?.original_file_name,
    signedPvDataUrl:
      detail.signature_method === "UPLOAD" &&
        isRecord(recipientSignatureMetadata) &&
        typeof recipientSignatureMetadata.signedPvDataUrl === "string"
        ? recipientSignatureMetadata.signedPvDataUrl
        : undefined,
    signedPvUploadSource:
      detail.signature_method === "UPLOAD" &&
        isRecord(recipientSignatureMetadata) &&
        (recipientSignatureMetadata.uploadSource === "RECIPIENT" ||
          recipientSignatureMetadata.uploadSource === "STAFF")
        ? recipientSignatureMetadata.uploadSource
        : detail.signature_method === "DIGITAL"
          ? "RECIPIENT"
          : undefined,
    signedPvUploadedAt:
      signedPdf?.created_at.toISOString() ??
      (detail.signature_method === "UPLOAD"
        ? signedVoucherTransition?.created_at.toISOString()
        : undefined),
    signedPvUploadedById:
      detail.signature_method === "UPLOAD" &&
        isRecord(recipientSignatureMetadata) &&
        typeof recipientSignatureMetadata.uploadedById === "string"
        ? recipientSignatureMetadata.uploadedById
        : undefined,
    staffConfirmedSignedPvAt: detail.signature_verified_at?.toISOString(),
    staffConfirmedSignedPvById: staffConfirmationTransition?.actor_user_id ?? undefined,
    financeVerifiedAt: completedTransition?.created_at.toISOString(),
    financeCompletedById: completedTransition?.actor_user_id ?? undefined,
    inactiveAt: inactiveTransition?.created_at.toISOString(),
    inactiveById: inactiveTransition?.actor_user_id ?? undefined,
    inactiveRemarks: inactiveTransition?.reason_text ?? undefined,
    createdAt: voucher.created_at.toISOString(),
    paymentProcessedAt: findTransition(voucher, "MARK_PAYMENT_PROCESSED")?.created_at.toISOString(),
    bankApprovedAt: findTransition(voucher, "APPROVE_IN_BANK")?.created_at.toISOString(),
    submittedAt: (
      voucher.transitions.find(
        (item) =>
          ["CREATE", "SUBMIT", "RESUBMIT"].includes(item.action_code) &&
          item.to_state_code === "PENDING_DIRECTOR_APPROVAL",
      )?.created_at ?? voucher.submitted_at
    )?.toISOString(),
    updatedAt: voucher.updated_at.toISOString(),
  };
}

async function nextVoucherNumber(
  transaction: Prisma.TransactionClient,
  organizationId: string,
  date: Date,
) {
  const year = date.getUTCFullYear();

  /*
   * Payment Vouchers use one sequence for the entire year.
   * DocumentSequence requires a month value, so month 0 is reserved
   * as the yearly Payment Voucher counter and is never displayed.
   */
  const yearlySequenceMonth = 0;
  const sequence = await transaction.documentSequence.upsert({
    where: {
      organization_id_payment_type_year_month: {
        organization_id: organizationId,
        payment_type: PaymentType.PAYMENT_VOUCHER,
        year,
        month: yearlySequenceMonth,
      },
    },
    create: {
      organization_id: organizationId,
      payment_type: PaymentType.PAYMENT_VOUCHER,
      year,
      month: yearlySequenceMonth,
      prefix: "PV",
      last_sequence: 1,
    },
    update: {
      last_sequence: {
        increment: 1,
      },
    },
  });

  return `${sequence.prefix}-${year}-${String(sequence.last_sequence).padStart(4, "0")}`;
}

export async function listPaymentVouchersFromDatabase() {
  const submissions = await prisma.submission.findMany({
    where: {
      payment_type: PaymentType.PAYMENT_VOUCHER,
    },
    include: paymentVoucherInclude,
    orderBy: {
      updated_at: "desc",
    },
  });

  return submissions.map(mapStoredPaymentVoucher);
}

export async function getPaymentVoucherFromDatabase(id: string) {
  const submission = await prisma.submission.findFirst({
    where: {
      payment_type: PaymentType.PAYMENT_VOUCHER,
      OR: [{ id }, { submission_number: id }],
    },
    include: paymentVoucherInclude,
  });

  return submission ? mapStoredPaymentVoucher(submission) : null;
}

export async function validatePaymentVoucherManagerOverride(
  transaction: Prisma.TransactionClient,
  input: { organizationId: string; submitterId: string; projectManagerId?: string },
  actor?: { userId: string; organizationId: string; developer?: unknown; primaryRole?: string },
) {
  if (!input.projectManagerId) return undefined;
  if (
    input.projectManagerId !== "estuary-developer-manager" ||
    !actor?.developer ||
    actor.userId !== input.submitterId ||
    actor.organizationId !== input.organizationId ||
    input.submitterId === input.projectManagerId
  )
    throw new Error(
      "The Developer Test Manager selection is available only to authenticated developer test requesters.",
    );
  const now = new Date();
  const manager = await transaction.projectManagerAssignment.findFirst({
    where: {
      is_active: true,
      effective_from: { lte: now },
      OR: [{ effective_until: null }, { effective_until: { gt: now } }],
      project: { organization_id: input.organizationId, is_active: true, is_archived: false },
      membership: {
        organization_id: input.organizationId,
        user_id: input.projectManagerId,
        is_active: true,
        membership_status: "ACTIVE",
      },
    },
    select: { id: true },
  });
  if (!manager)
    throw new Error(
      "Developer Test Manager must be an active project Manager in this organization.",
    );
  return input.projectManagerId;
}

export async function resolveSinglePaymentVoucherManager(
  tx: Prisma.TransactionClient,
  input: {
    organizationId: string;
    submitterId: string;
    division: string;
    projectManagerId?: string;
  },
  actor?: { userId: string; organizationId: string; developer?: unknown; primaryRole?: string },
) {
  if (!actor || actor.userId !== input.submitterId || actor.organizationId !== input.organizationId)
    throw new Error("Sign in as the Payment Voucher requester.");
  if (actor.primaryRole === "director") return undefined;
  const [assigned] = await programmeManagerIds(tx, input.organizationId, [input.division], {
    allowUnassigned: true,
  });
  const selected = input.projectManagerId || assigned;
  if (!selected || selected === input.submitterId)
    throw new Error("Choose another active Manager to receive the notification.");
  if (selected === assigned) return selected;
  if (selected === "estuary-developer-manager")
    return validatePaymentVoucherManagerOverride(
      tx,
      { ...input, projectManagerId: selected },
      actor,
    );
  if (assigned && assigned !== input.submitterId)
    throw new Error("Use the assigned project Manager.");
  const now = new Date();
  const assignment = await tx.projectManagerAssignment.findFirst({
    where: {
      is_active: true,
      effective_from: { lte: now },
      OR: [{ effective_until: null }, { effective_until: { gt: now } }],
      project: { organization_id: input.organizationId, is_active: true, is_archived: false },
      membership: {
        organization_id: input.organizationId,
        user_id: selected,
        is_active: true,
        membership_status: "ACTIVE",
      },
    },
    select: { id: true },
  });
  if (!assignment) throw new Error("Choose another active project Manager in this organization.");
  return selected;
}

export async function createPaymentVoucherInDatabase(
  input: CreatePaymentVoucherInput,
  submitForApproval = true,
  fromGoogleSheet = false,
  submissionId?: string,
  actor?: { userId: string; organizationId: string; developer?: unknown; primaryRole?: string },
) {
  if (submitForApproval && !isPaymentVoucherCalendarDate(input.pvDate))
    throw new Error("Enter a valid calendar date for the Payment Voucher.");
  const totalAmount = input.lines.reduce(
    (total, line) => total + line.quantity * line.unitAmount + line.taxAmount,
    0,
  );

  if (totalAmount <= 0) {
    throw new Error("Payment Voucher total must be greater than RM 0.00.");
  }

  const now = new Date();
  const initialState = submitForApproval ? "PENDING_DIRECTOR_APPROVAL" : "DRAFT";
  return prisma.$transaction(async (transaction) => {
    const [organization, submitter, director, workflow] = await Promise.all([
      transaction.organization.findUnique({
        where: { id: input.organizationId },
        select: { id: true },
      }),
      transaction.user.findUnique({
        where: { id: input.submitterId },
        select: { id: true },
      }),
      transaction.user.findUnique({
        where: { id: input.directorId },
        select: { id: true },
      }),
      transaction.workflowDefinition.findFirst({
        where: {
          payment_type: PaymentType.PAYMENT_VOUCHER,
          is_active: true,
        },
        orderBy: { version: "desc" },
        select: { id: true },
      }),
    ]);

    if (!organization) throw new Error("Payment Voucher organization was not found.");
    if (!submitter) throw new Error("The Payment Voucher submitter was not found in PostgreSQL.");
    if (!director) throw new Error("The assigned Director was not found in PostgreSQL.");

    await requirePaymentVoucherRequesterMembership(
      transaction,
      input.organizationId,
      input.submitterId,
    );

    if (fromGoogleSheet) {
      await requireDirectorMembership(transaction, input.organizationId, input.directorId);
      const subprojects = await loadInvoiceSubprojects(
        transaction,
        input.organizationId,
        input.division,
      );
      if (input.projectSubCode) {
        validateInvoiceSubproject(subprojects, input.projectSubCode);
      }
    }

    if (input.directorId === input.submitterId)
      throw new Error("Choose another Director; you cannot approve your own Payment Voucher.");
    await requireDirectorMembership(transaction, input.organizationId, input.directorId);
    const accountCodes = [...new Set(input.lines.map((line) => line.accountCode))];
    const useAccountDirectory = fromGoogleSheet || Boolean(actor?.primaryRole);
    const accounts = await transaction.glAccount.findMany({
      where: {
        organization_id: input.organizationId,
        ...(useAccountDirectory ? {} : { code: { in: accountCodes } }),
      },
      select: { id: true, code: true, name: true, is_active: true },
    });
    const accountChoices = resolveBulkAccountOptions(accounts);
    const accountIdByCode = new Map(
      accounts
        .filter((account) => !useAccountDirectory || account.is_active)
        .map((account) => [account.code, account.id]),
    );
    if (
      useAccountDirectory &&
      accountCodes.some((code) => !accountChoices.options.some((option) => option.value === code))
    )
      throw new Error("Choose an available account code and reload the Google Sheet.");
    const developerManagerId =
      fromGoogleSheet && !actor?.primaryRole
        ? await validatePaymentVoucherManagerOverride(transaction, input, actor)
        : undefined;
    const voucherNumber = await nextVoucherNumber(transaction, input.organizationId, now);
    const recipientReference = voucherNumber;

    const [projectManagerId] = actor?.primaryRole
      ? []
      : await programmeManagerIds(transaction, input.organizationId, [input.division], {
        allowUnassigned: true,
      });
    const singleManagerId = actor?.primaryRole
      ? await resolveSinglePaymentVoucherManager(transaction, input, actor)
      : undefined;
    const snapshot: PaymentVoucherSnapshot = {
      requesterRole: actor?.primaryRole,
      workflowVersion: 2,
      division: input.division,
      ...(input.projectSubCode ? { projectSubCode: input.projectSubCode } : {}),
      directorId: input.directorId,
      projectManagerId: actor?.primaryRole
        ? singleManagerId
        : (developerManagerId ?? projectManagerId),
      pvDate: input.pvDate,
      recipientReference,
      recipientIsMalaysian: input.recipientIsMalaysian,
      lines: input.lines,
    };

    const submission = await transaction.submission.create({
      data: {
        id: submissionId,
        organization_id: input.organizationId,
        payment_type: PaymentType.PAYMENT_VOUCHER,
        workflow_definition_id: workflow?.id,
        current_state_code: initialState,
        current_state_group: submitForApproval ? StateGroup.IN_REVIEW : StateGroup.DRAFT,
        current_assignee_id: submitForApproval ? input.directorId : null,
        submission_number: voucherNumber,
        submitted_by_id: input.submitterId,
        submitted_at: submitForApproval ? now : null,
        total_amount: new Prisma.Decimal(totalAmount.toFixed(2)),
        currency: "MYR",
        description: input.purpose,
        pv_detail: {
          create: {
            recipient_name: input.recipientName,
            recipient_ic: input.recipientIc,
            recipient_email: input.recipientEmail,
            recipient_bank_name: input.bankName,
            recipient_bank_account: input.bankAccountNumber,
            payment_mode: toPaymentMode(input.paymentMethod),
            being_text: input.purpose,
          },
        },
        lines: {
          create: input.lines.map((line, index) => ({
            line_number: index + 1,
            description: line.description,
            amount: new Prisma.Decimal(
              (line.quantity * line.unitAmount + line.taxAmount).toFixed(2),
            ),
            gl_account_id: accountIdByCode.get(line.accountCode),
          })),
        },
        approval_steps: {
          create: {
            step_number: 1,
            required_role: "DIRECTOR",
            assigned_user_id: input.directorId,
            status_code: submitForApproval ? "ACTIVE" : "PENDING",
          },
        },
        transitions: {
          create: {
            from_state_code: "NONE",
            action_code: "CREATE",
            to_state_code: initialState,
            actor_type: ActorType.INTERNAL_USER,
            actor_user_id: input.submitterId,
            metadata_json: {
              snapshot,
            } as Prisma.InputJsonValue,
          },
        },
      },
      include: paymentVoucherInclude,
    });

    await transaction.auditEvent.create({
      data: {
        organization_id: input.organizationId,
        submission_id: submission.id,
        event_type: submitForApproval
          ? "payment_voucher.submitted"
          : "payment_voucher.draft_created",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: input.submitterId,
        payload_json: {
          voucherNumber,
          status: initialState,
          totalAmount: totalAmount.toFixed(2),
        },
      },
    });
    if (submissionId && process.env.SLACK_BOT_TOKEN && process.env.SLACK_TEST_CHANNEL_ID) {
      await transaction.jobQueue.create({
        data: {
          id: `pv-notice-${submission.id}`,
          organization_id: input.organizationId,
          job_type: "NOTIFY_BULK_PV_SUBMITTED",
          payload_json: { submissionId: submission.id },
        },
      });
    }

    return mapStoredPaymentVoucher(submission);
  });
}

export async function resubmitPaymentVoucherInDatabase(
  id: string,
  input: CreatePaymentVoucherInput,
): Promise<PaymentVoucherRecord> {
  void id;
  void input;
  throw new Error("Rejected Payment Vouchers are closed. Submit a new Payment Voucher.");
}

export async function submitDraftPaymentVoucherInDatabase(
  id: string,
  staffId: string,
  organizationId: string,
) {
  return prisma.$transaction(async (transaction) => {
    const voucher = await transaction.submission.findFirst({
      where: {
        payment_type: PaymentType.PAYMENT_VOUCHER,
        organization_id: organizationId,
        OR: [{ id }, { submission_number: id }],
      },
      include: paymentVoucherInclude,
    });

    if (!voucher) {
      throw new Error("Payment Voucher could not be found.");
    }

    if (voucher.submitted_by_id !== staffId) {
      throw new Error("This draft belongs to another requester account.");
    }

    if (voucher.current_state_code !== "DRAFT") {
      throw new Error("Only a draft Payment Voucher can be submitted.");
    }

    await requirePaymentVoucherRequesterMembership(transaction, voucher.organization_id, staffId);

    const snapshot = readSnapshot(voucher);
    if (!isPaymentVoucherCalendarDate(snapshot.pvDate ?? ""))
      throw new Error("Enter a valid calendar date for the Payment Voucher.");
    const actor = (await auth())?.user;
    const projectManagerId = await resolveSinglePaymentVoucherManager(
      transaction,
      {
        organizationId: voucher.organization_id,
        submitterId: staffId,
        division: snapshot.division || "",
        projectManagerId: snapshot.projectManagerId,
      },
      actor,
    );
    const directorId = snapshot.directorId?.trim();

    if (!directorId) {
      throw new Error("The draft has no assigned Director.");
    }

    if (directorId === staffId)
      throw new Error("Choose another Director; you cannot approve your own Payment Voucher.");
    await requireDirectorMembership(transaction, voucher.organization_id, directorId);

    const approvalStep = voucher.approval_steps.find((step) => step.required_role === "DIRECTOR");

    if (!approvalStep) {
      throw new Error("The draft has no Director approval step.");
    }

    const now = new Date();

    await transaction.approvalStep.update({
      where: { id: approvalStep.id },
      data: {
        assigned_user_id: directorId,
        status_code: "ACTIVE",
      },
    });

    await transaction.submissionTransition.create({
      data: {
        submission_id: voucher.id,
        from_state_code: "DRAFT",
        action_code: "SUBMIT",
        to_state_code: "PENDING_DIRECTOR_APPROVAL",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: staffId,
        metadata_json: {
          snapshot: {
            ...snapshot,
            projectManagerId,
            requesterRole: actor?.primaryRole,
            workflowVersion: 2,
          },
        } as Prisma.InputJsonValue,
      },
    });

    const updatedVoucher = await transaction.submission.update({
      where: { id: voucher.id },
      data: {
        current_state_code: "PENDING_DIRECTOR_APPROVAL",
        current_state_group: StateGroup.IN_REVIEW,
        current_assignee_id: directorId,
        submitted_at: now,
      },
      include: paymentVoucherInclude,
    });

    await transaction.auditEvent.create({
      data: {
        organization_id: voucher.organization_id,
        submission_id: voucher.id,
        event_type: "payment_voucher.submitted",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: staffId,
        payload_json: {
          voucherNumber: voucher.submission_number,
          fromState: "DRAFT",
          toState: "PENDING_DIRECTOR_APPROVAL",
          directorId,
        },
      },
    });

    return mapStoredPaymentVoucher(updatedVoucher);
  });
}

async function requireDirectorMembership(
  transaction: Prisma.TransactionClient,
  organizationId: string,
  directorId: string,
) {
  const membership = await transaction.userOrgMembership.findFirst({
    where: {
      organization_id: organizationId,
      user_id: directorId,
      is_active: true,
      membership_status: "ACTIVE",
      roles: {
        some: {
          role: "DIRECTOR",
        },
      },
    },
    select: {
      id: true,
      signature_url: true,
    },
  });

  if (!membership) {
    throw new Error("The approving user is not an active Director for this organization.");
  }

  return membership;
}

async function requireManagerMembership(
  transaction: Prisma.TransactionClient,
  organizationId: string,
  managerId: string,
) {
  const membership = await transaction.userOrgMembership.findFirst({
    where: {
      organization_id: organizationId,
      user_id: managerId,
      is_active: true,
      membership_status: "ACTIVE",
    },
    select: {
      id: true,
    },
  });

  if (!membership) {
    throw new Error("The viewing user is not an active member of this organization.");
  }

  return membership;
}

async function requireFinanceMembership(
  transaction: Prisma.TransactionClient,
  organizationId: string,
  financeId: string,
  requesterId?: string,
) {
  const actor = (await auth())?.user;
  if (!actor || actor.userId !== financeId || actor.organizationId !== organizationId)
    throw new Error("Sign in as an active Finance Administrator for this organization.");
  if (requesterId === financeId)
    throw new Error("Another Finance user must process this Payment Voucher.");
  const membership = await transaction.userOrgMembership.findFirst({
    where: {
      organization_id: organizationId,
      user_id: financeId,
      is_active: true,
      membership_status: "ACTIVE",
      roles: {
        some: {
          role: "FINANCE_ADMIN",
        },
      },
    },
    select: {
      id: true,
    },
  });

  if (!membership) {
    throw new Error(
      "The acting user is not an active Finance Administrator for this organization.",
    );
  }

  return membership;
}

async function requireRequesterMembership(
  transaction: Prisma.TransactionClient,
  organizationId: string,
  requesterId: string,
) {
  const actor = (await auth())?.user;
  if (!actor || actor.userId !== requesterId || actor.organizationId !== organizationId)
    throw new Error("Only the original submitter can manage this Payment Voucher.");
  const membership = await transaction.userOrgMembership.findFirst({
    where: {
      organization_id: organizationId,
      user_id: requesterId,
      is_active: true,
      membership_status: "ACTIVE",
    },
    select: {
      id: true,
    },
  });

  if (!membership) {
    throw new Error("The original requester is not an active member of this organization.");
  }

  return membership;
}

export class PaymentVoucherRequesterMembershipError extends Error {
  constructor() {
    super("Only active Staff, Manager, Director or Finance members can request a Payment Voucher.");
  }
}

async function requirePaymentVoucherRequesterMembership(
  transaction: Prisma.TransactionClient,
  organizationId: string,
  requesterId: string,
) {
  const membership = await transaction.userOrgMembership.findFirst({
    where: {
      organization_id: organizationId,
      user_id: requesterId,
      is_active: true,
      membership_status: "ACTIVE",
      roles: {
        some: {
          role: {
            in: ["STAFF", "MANAGER", "DIRECTOR", "FINANCE_ADMIN"],
          },
        },
      },
    },
    select: {
      id: true,
    },
  });

  if (!membership) {
    throw new PaymentVoucherRequesterMembershipError();
  }

  return membership;
}

export async function markPaymentVoucherManagerViewedInDatabase(
  id: string,
  managerId: string,
  organizationId: string,
) {
  return prisma.$transaction(async (transaction) => {
    const voucher = await transaction.submission.findFirst({
      where: {
        organization_id: organizationId,
        payment_type: PaymentType.PAYMENT_VOUCHER,
        OR: [{ id }, { submission_number: id }],
      },
      include: paymentVoucherInclude,
    });

    if (!voucher) {
      throw new Error("Payment Voucher could not be found.");
    }

    const snapshot = readSnapshot(voucher);

    const assignedProjectManagerId = normalizeProjectManagerId(snapshot.projectManagerId);

    if (!assignedProjectManagerId) {
      throw new Error("This Payment Voucher does not have an assigned Project Manager.");
    }

    if (assignedProjectManagerId !== managerId) {
      throw new Error("This Payment Voucher is assigned to another Project Manager.");
    }

    if (
      voucher.current_state_code === "DRAFT" ||
      voucher.current_state_code === "PENDING_DIRECTOR_APPROVAL" ||
      voucher.current_state_code === "REJECTED"
    ) {
      throw new Error("The Project Manager can view the voucher only after Director approval.");
    }

    const alreadyViewed = voucher.transitions.some(
      (transition) =>
        transition.action_code === "MANAGER_PREVIEW" && transition.actor_user_id === managerId,
    );

    if (alreadyViewed) {
      return mapStoredPaymentVoucher(voucher);
    }

    const membership = await requireManagerMembership(
      transaction,
      voucher.organization_id,
      managerId,
    );

    await transaction.submissionTransition.create({
      data: {
        submission_id: voucher.id,
        from_state_code: voucher.current_state_code,
        action_code: "MANAGER_PREVIEW",
        to_state_code: voucher.current_state_code,
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: managerId,
        actor_membership_id: membership.id,
        metadata_json: {
          informational: true,
        },
      },
    });

    const updatedVoucher = await transaction.submission.update({
      where: { id: voucher.id },
      data: {
        updated_at: new Date(),
      },
      include: paymentVoucherInclude,
    });

    await transaction.auditEvent.create({
      data: {
        organization_id: voucher.organization_id,
        submission_id: voucher.id,
        event_type: "payment_voucher.manager_previewed",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: managerId,
        payload_json: {
          voucherNumber: voucher.submission_number,
          state: voucher.current_state_code,
        },
      },
    });

    return mapStoredPaymentVoucher(updatedVoucher);
  });
}

export async function startPaymentVoucherFinanceProcessingInDatabase(
  id: string,
  financeId: string,
) {
  return bankTransaction(async (transaction) => {
    await assertBankReservation(transaction, id);
    const voucher = await transaction.submission.findFirst({
      where: {
        payment_type: PaymentType.PAYMENT_VOUCHER,
        OR: [{ id }, { submission_number: id }],
      },
      include: paymentVoucherInclude,
    });

    if (!voucher) {
      throw new Error("Payment Voucher could not be found.");
    }

    if (voucher.current_state_code === "FINANCE_PROCESSING") {
      return mapStoredPaymentVoucher(voucher);
    }

    if (voucher.current_state_code !== "APPROVED_FOR_PAYMENT") {
      throw new Error("Only a Director-approved Payment Voucher can enter Finance processing.");
    }

    const membership = await requireFinanceMembership(
      transaction,
      voucher.organization_id,
      financeId,
      voucher.submitted_by_id,
    );

    await transaction.submissionTransition.create({
      data: {
        submission_id: voucher.id,
        from_state_code: "APPROVED_FOR_PAYMENT",
        action_code: "START_FINANCE_REVIEW",
        to_state_code: "FINANCE_PROCESSING",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: financeId,
        actor_membership_id: membership.id,
      },
    });

    const updatedVoucher = await transaction.submission.update({
      where: { id: voucher.id },
      data: {
        current_state_code: "FINANCE_PROCESSING",
        current_state_group: StateGroup.IN_REVIEW,
        current_assignee_id: financeId,
      },
      include: paymentVoucherInclude,
    });

    await transaction.auditEvent.create({
      data: {
        organization_id: voucher.organization_id,
        submission_id: voucher.id,
        event_type: "payment_voucher.finance_processing_started",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: financeId,
        payload_json: {
          voucherNumber: voucher.submission_number,
          fromState: "APPROVED_FOR_PAYMENT",
          toState: "FINANCE_PROCESSING",
        },
      },
    });

    return mapStoredPaymentVoucher(updatedVoucher);
  });
}

export async function readPaymentVoucherProofInDatabase(id: string, financeId: string) {
  const document = await prisma.$transaction(async (tx) => {
    const voucher = await tx.submission.findFirst({
      where: {
        payment_type: PaymentType.PAYMENT_VOUCHER,
        OR: [{ id }, { submission_number: id }],
      },
      include: paymentVoucherInclude,
    });
    if (!voucher) throw new Error("Payment Voucher could not be found.");
    const mapped = mapStoredPaymentVoucher(voucher);
    if ([voucher.submitted_by_id, mapped.directorId, mapped.projectManagerId].includes(financeId)) {
      await requireRequesterMembership(tx, voucher.organization_id, financeId);
    } else {
      await requireFinanceMembership(tx, voucher.organization_id, financeId);
    }

    const proof = documentFor(voucher, "PAYMENT_PROOF");
    if (!proof) throw new Error("No transaction proof has been uploaded.");
    return proof;
  });
  const root = path.resolve(
    process.env.ESTUARY_PRIVATE_STORAGE_ROOT ??
    (process.env.NODE_ENV === "production"
      ? path.join(tmpdir(), "estuary-private")
      : path.join(process.cwd(), "runtime", "private")),
  );
  const target = path.resolve(root, document.storage_key);
  if (!target.startsWith(root + path.sep) || document.storage_bucket !== "local-private")
    throw new Error("This proof storage location is not supported.");
  return { bytes: await readFile(target), mimeType: document.mime_type };
}

export async function uploadPaymentVoucherProofInDatabase(
  id: string,
  financeId: string,
  file: { fileName: string; mimeType: string; bytes: Uint8Array },
) {
  const extensions: Record<string, string> = {
    "application/pdf": "pdf",
    "image/png": "png",
    "image/jpeg": "jpg",
  };
  assertVoucherFile(file, 10 * 1024 * 1024);
  const root = path.resolve(
    process.env.ESTUARY_PRIVATE_STORAGE_ROOT ??
    (process.env.NODE_ENV === "production"
      ? path.join(tmpdir(), "estuary-private")
      : path.join(process.cwd(), "runtime", "private")),
  );
  const storageKey = `payment-vouchers/proofs/${randomBytes(20).toString("hex")}.${extensions[file.mimeType]}`;
  const filePath = path.join(root, storageKey);
  let written = false;
  try {
    return await prisma.$transaction(async (tx) => {
      const voucher = await tx.submission.findFirst({
        where: {
          payment_type: PaymentType.PAYMENT_VOUCHER,
          OR: [{ id }, { submission_number: id }],
        },
        include: paymentVoucherInclude,
      });
      if (!voucher) throw new Error("Payment Voucher could not be found.");
      if (
        !["APPROVED_IN_BANK", "PENDING_FINANCE_VERIFICATION"].includes(voucher.current_state_code)
      )
        throw new Error(
          "Upload proof after bank approval and before PV generation, or during final verification.",
        );
      const membership = await requireFinanceMembership(
        tx,
        voucher.organization_id,
        financeId,
        voucher.submitted_by_id,
      );
      await mkdir(path.dirname(filePath), { recursive: true });
      await writeFile(filePath, file.bytes, { flag: "wx" });
      written = true;
      const document = await tx.document.create({
        data: {
          organization_id: voucher.organization_id,
          document_type: "PAYMENT_PROOF",
          storage_bucket: "local-private",
          storage_key: storageKey,
          original_file_name: file.fileName,
          mime_type: file.mimeType,
          file_size_bytes: file.bytes.length,
          sha256_hash: createHash("sha256").update(file.bytes).digest("hex"),
          uploaded_by_id: financeId,
        },
      });
      await tx.submission.update({
        where: { id: voucher.id },
        data: {
          evidence: {
            create: {
              document_id: document.id,
              evidence_type_code: "PAYMENT_PROOF",
            },
          },
        },
      });
      await tx.submissionTransition.create({
        data: {
          submission_id: voucher.id,
          from_state_code: voucher.current_state_code,
          to_state_code: voucher.current_state_code,
          action_code: "UPLOAD_TRANSACTION_PROOF",
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: financeId,
          actor_membership_id: membership.id,
          metadata_json: { documentId: document.id, fileName: file.fileName },
        },
      });
      return mapStoredPaymentVoucher(
        await tx.submission.findUniqueOrThrow({
          where: { id: voucher.id },
          include: paymentVoucherInclude,
        }),
      );
    });
  } catch (error) {
    if (written) await unlink(filePath).catch(() => undefined);
    throw error;
  }
}

export async function savePaymentVoucherFinanceInformationInDatabase(
  id: string,
  input: FinancePaymentInformationInput,
) {
  const paymentDate = input.paymentDate.trim();
  const paymentRemarks = input.paymentRemarks?.trim() || undefined;
  const paymentProofFileName = input.paymentProofFileName?.trim() || undefined;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(paymentDate)) {
    throw new Error("Enter a valid payment date.");
  }

  const paidAt = new Date(`${paymentDate}T00:00:00.000Z`);

  if (Number.isNaN(paidAt.getTime()) || toDateOnly(paidAt) !== paymentDate) {
    throw new Error("Enter a valid payment date.");
  }

  return bankTransaction(async (transaction) => {
    await assertBankReservation(transaction, id);
    const voucher = await transaction.submission.findFirst({
      where: {
        payment_type: PaymentType.PAYMENT_VOUCHER,
        OR: [{ id }, { submission_number: id }],
      },
      include: paymentVoucherInclude,
    });

    if (!voucher) {
      throw new Error("Payment Voucher could not be found.");
    }

    const paymentReference = voucher.submission_number?.trim();

    if (!paymentReference) {
      throw new Error("The Payment Voucher number is required before Finance can process it.");
    }

    const isInitialPaymentStage = voucher.current_state_code === "FINANCE_PROCESSING";
    const isFinalVerificationStage = voucher.current_state_code === "PENDING_FINANCE_VERIFICATION";

    if (!isInitialPaymentStage && !isFinalVerificationStage) {
      throw new Error(
        "Finance information can only be updated while processing or verifying the signed Payment Voucher.",
      );
    }

    if (isFinalVerificationStage && !paymentProofFileName) {
      throw new Error("Upload the payment transaction proof before archiving the Payment Voucher.");
    }

    const membership = await requireFinanceMembership(
      transaction,
      voucher.organization_id,
      input.financeId,
      voucher.submitted_by_id,
    );
    const existingFinanceTransition = findTransition(voucher, "SAVE_PAYMENT_INFORMATION");
    const existingFinanceMetadata = existingFinanceTransition?.metadata_json;

    if (isInitialPaymentStage) {
      await transaction.paymentVoucherDetail.update({
        where: { submission_id: voucher.id },
        data: {
          paid_at: paidAt,
          paid_reference: paymentReference,
        },
      });
    }

    await transaction.submissionTransition.create({
      data: {
        submission_id: voucher.id,
        from_state_code: voucher.current_state_code,
        action_code: "SAVE_PAYMENT_INFORMATION",
        to_state_code: voucher.current_state_code,
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: input.financeId,
        actor_membership_id: membership.id,
        metadata_json: {
          paymentRemarks:
            paymentRemarks ||
            (isRecord(existingFinanceMetadata) &&
              typeof existingFinanceMetadata.paymentRemarks === "string"
              ? existingFinanceMetadata.paymentRemarks
              : undefined),
          paymentProofFileName,
          paymentProofStoragePending: Boolean(paymentProofFileName),
          finalVerificationProof: isFinalVerificationStage,
        },
      },
    });

    const updatedVoucher = await transaction.submission.update({
      where: { id: voucher.id },
      data: {
        current_assignee_id: input.financeId,
        updated_at: new Date(),
      },
      include: paymentVoucherInclude,
    });

    await transaction.auditEvent.create({
      data: {
        organization_id: voucher.organization_id,
        submission_id: voucher.id,
        event_type: isFinalVerificationStage
          ? "payment_voucher.transaction_proof_uploaded"
          : "payment_voucher.payment_information_saved",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: input.financeId,
        payload_json: {
          voucherNumber: voucher.submission_number,
          paymentDate,
          paymentReference,
          hasPaymentProofSelection: Boolean(paymentProofFileName),
        },
      },
    });

    return mapStoredPaymentVoucher(updatedVoucher);
  });
}

export async function markPaymentVoucherPaymentProcessedInDatabase(id: string, financeId: string) {
  return bankTransaction(async (transaction) => {
    await assertBankReservation(transaction, id);
    const voucher = await transaction.submission.findFirst({
      where: {
        payment_type: PaymentType.PAYMENT_VOUCHER,
        OR: [{ id }, { submission_number: id }],
      },
      include: paymentVoucherInclude,
    });
    if (!voucher) throw new Error("Payment Voucher could not be found.");
    if (voucher.current_state_code !== "FINANCE_PROCESSING") {
      throw new Error("Only a Finance-processing PV can be marked as paid.");
    }
    if (!voucher.pv_detail?.paid_at || !voucher.pv_detail.paid_reference?.trim()) {
      throw new Error(
        "Save the payment date and reference before marking the payment as processed.",
      );
    }
    const membership = await requireFinanceMembership(
      transaction,
      voucher.organization_id,
      financeId,
      voucher.submitted_by_id,
    );
    const directorStep = [...voucher.approval_steps]
      .reverse()
      .find((step) => step.required_role === "DIRECTOR");
    if (!directorStep?.assigned_user_id) {
      throw new Error("The assigned Director could not be found.");
    }
    await transaction.submissionTransition.create({
      data: {
        submission_id: voucher.id,
        from_state_code: "FINANCE_PROCESSING",
        action_code: "MARK_PAYMENT_PROCESSED",
        to_state_code: "PAYMENT_PROCESSED",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: financeId,
        actor_membership_id: membership.id,
      },
    });
    const updatedVoucher = await transaction.submission.update({
      where: { id: voucher.id },
      data: {
        current_state_code: "PAYMENT_PROCESSED",
        current_state_group: StateGroup.IN_REVIEW,
        current_assignee_id: directorStep.assigned_user_id,
      },
      include: paymentVoucherInclude,
    });
    await transaction.auditEvent.create({
      data: {
        organization_id: voucher.organization_id,
        submission_id: voucher.id,
        event_type: "payment_voucher.payment_processed",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: financeId,
        payload_json: {
          voucherNumber: voucher.submission_number,
          fromState: "FINANCE_PROCESSING",
          toState: "PAYMENT_PROCESSED",
        },
      },
    });
    return mapStoredPaymentVoucher(updatedVoucher);
  });
}

export async function approvePaymentVoucherInBankInDatabase(id: string, directorId: string) {
  return prisma.$transaction(async (transaction) => {
    const voucher = await transaction.submission.findFirst({
      where: {
        payment_type: PaymentType.PAYMENT_VOUCHER,
        OR: [{ id }, { submission_number: id }],
      },
      include: paymentVoucherInclude,
    });
    if (!voucher) throw new Error("Payment Voucher could not be found.");
    if (voucher.current_state_code !== "PAYMENT_PROCESSED") {
      throw new Error("Only a processed payment can be approved in bank.");
    }
    const directorStep = [...voucher.approval_steps]
      .reverse()
      .find((step) => step.required_role === "DIRECTOR");
    if (directorStep?.assigned_user_id !== directorId) {
      throw new Error("Only the assigned Director can approve this bank payment.");
    }
    if (voucher.submitted_by_id === directorId)
      throw new Error("Another Director must review this Payment Voucher.");
    const membership = await requireDirectorMembership(
      transaction,
      voucher.organization_id,
      directorId,
    );
    const financeTransition = findTransition(voucher, "MARK_PAYMENT_PROCESSED");
    await transaction.submissionTransition.create({
      data: {
        submission_id: voucher.id,
        from_state_code: "PAYMENT_PROCESSED",
        action_code: "APPROVE_IN_BANK",
        to_state_code: "APPROVED_IN_BANK",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: directorId,
        actor_membership_id: membership.id,
      },
    });
    const updatedVoucher = await transaction.submission.update({
      where: { id: voucher.id },
      data: {
        current_state_code: "APPROVED_IN_BANK",
        current_state_group: StateGroup.IN_REVIEW,
        current_assignee_id: financeTransition?.actor_user_id ?? null,
      },
      include: paymentVoucherInclude,
    });
    await transaction.auditEvent.create({
      data: {
        organization_id: voucher.organization_id,
        submission_id: voucher.id,
        event_type: "payment_voucher.approved_in_bank",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: directorId,
        payload_json: {
          voucherNumber: voucher.submission_number,
          fromState: "PAYMENT_PROCESSED",
          toState: "APPROVED_IN_BANK",
        },
      },
    });
    return mapStoredPaymentVoucher(updatedVoucher);
  });
}

export async function returnPaymentVoucherFromBankToFinanceInDatabase(
  id: string,
  directorId: string,
  remarks: string,
) {
  const cleanedRemarks = remarks.trim();
  if (!cleanedRemarks) throw new Error("Enter the bank return reason.");
  return prisma.$transaction(async (transaction) => {
    const voucher = await transaction.submission.findFirst({
      where: {
        payment_type: PaymentType.PAYMENT_VOUCHER,
        OR: [{ id }, { submission_number: id }],
      },
      include: paymentVoucherInclude,
    });
    if (!voucher) throw new Error("Payment Voucher could not be found.");
    if (voucher.current_state_code !== "PAYMENT_PROCESSED") {
      throw new Error("Only a payment awaiting bank approval can be returned.");
    }
    const directorStep = [...voucher.approval_steps]
      .reverse()
      .find((step) => step.required_role === "DIRECTOR");
    if (directorStep?.assigned_user_id !== directorId) {
      throw new Error("Only the assigned Director can return this bank payment.");
    }
    const membership = await requireDirectorMembership(
      transaction,
      voucher.organization_id,
      directorId,
    );
    const financeTransition = findTransition(voucher, "MARK_PAYMENT_PROCESSED");
    await transaction.submissionTransition.create({
      data: {
        submission_id: voucher.id,
        from_state_code: "PAYMENT_PROCESSED",
        action_code: "RETURN_FROM_BANK",
        to_state_code: "FINANCE_PROCESSING",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: directorId,
        actor_membership_id: membership.id,
        metadata_json: { remarks: cleanedRemarks },
      },
    });
    const updatedVoucher = await transaction.submission.update({
      where: { id: voucher.id },
      data: {
        current_state_code: "FINANCE_PROCESSING",
        current_state_group: StateGroup.IN_REVIEW,
        current_assignee_id: financeTransition?.actor_user_id ?? null,
      },
      include: paymentVoucherInclude,
    });
    await transaction.auditEvent.create({
      data: {
        organization_id: voucher.organization_id,
        submission_id: voucher.id,
        event_type: "payment_voucher.returned_from_bank",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: directorId,
        payload_json: {
          remarks: cleanedRemarks,
          voucherNumber: voucher.submission_number,
          fromState: "PAYMENT_PROCESSED",
          toState: "FINANCE_PROCESSING",
        },
      },
    });
    return mapStoredPaymentVoucher(updatedVoucher);
  });
}

export async function recordPaymentVoucherPdfGeneratedInDatabase(id: string, financeId: string) {
  return prisma.$transaction(async (transaction) => {
    const voucher = await transaction.submission.findFirst({
      where: {
        payment_type: PaymentType.PAYMENT_VOUCHER,
        OR: [{ id }, { submission_number: id }],
      },
      include: paymentVoucherInclude,
    });

    if (!voucher) {
      throw new Error("Payment Voucher could not be found.");
    }

    if (voucher.current_state_code !== "APPROVED_IN_BANK") {
      throw new Error("The PV PDF can only be generated after Director bank approval.");
    }

    if (!documentFor(voucher, "PAYMENT_PROOF"))
      throw new Error("Upload the payment transaction proof before generating the PV.");

    if (!voucher.pv_detail?.paid_at) {
      throw new Error("Save the payment date before generating the PV PDF.");
    }

    if (!voucher.pv_detail.paid_reference?.trim()) {
      throw new Error("Save the payment reference before generating the PV PDF.");
    }

    const directorApproved = voucher.transitions.some(
      (transition) => transition.action_code === "APPROVE",
    );

    if (!directorApproved) {
      throw new Error("Director approval information is missing.");
    }

    const membership = await requireFinanceMembership(
      transaction,
      voucher.organization_id,
      financeId,
      voucher.submitted_by_id,
    );
    await assertStoredVoucherFile(voucher, "PAYMENT_PROOF");
    const generatedPdfFileName = `${voucher.submission_number ?? voucher.id}.pdf`;

    await transaction.submissionTransition.create({
      data: {
        submission_id: voucher.id,
        from_state_code: "APPROVED_IN_BANK",
        action_code: "RECORD_PAYMENT",
        to_state_code: "AWAITING_RECIPIENT_SIGNATURE",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: financeId,
        actor_membership_id: membership.id,
        metadata_json: {
          generatedPdfFileName,
          pdfDeliveryMode: "CLIENT_DOWNLOAD_ONLY",
        },
      },
    });

    const updatedVoucher = await transaction.submission.update({
      where: { id: voucher.id },
      data: {
        current_state_code: "AWAITING_RECIPIENT_SIGNATURE",
        current_state_group: StateGroup.AWAITING_EXTERNAL_ACTION,
        current_assignee_id: voucher.submitted_by_id,
      },
      include: paymentVoucherInclude,
    });

    await transaction.auditEvent.create({
      data: {
        organization_id: voucher.organization_id,
        submission_id: voucher.id,
        event_type: "payment_voucher.pdf_generated_for_download",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: financeId,
        payload_json: {
          voucherNumber: voucher.submission_number,
          generatedPdfFileName,
          fromState: "APPROVED_IN_BANK",
          toState: "AWAITING_RECIPIENT_SIGNATURE",
          storageMode: "CLIENT_DOWNLOAD_ONLY",
        },
      },
    });

    return mapStoredPaymentVoucher(updatedVoucher);
  });
}

export async function issuePaymentVoucherRecipientLinkInDatabase(
  id: string,
  requesterId: string,
): Promise<IssuedRecipientLink> {
  return prisma.$transaction(async (transaction) => {
    const voucher = await transaction.submission.findFirst({
      where: {
        payment_type: PaymentType.PAYMENT_VOUCHER,
        OR: [{ id }, { submission_number: id }],
      },
      include: paymentVoucherInclude,
    });

    if (!voucher) {
      throw new Error("Payment Voucher could not be found.");
    }

    if (voucher.submitted_by_id !== requesterId) {
      throw new Error("Only the original submitter can issue the recipient link.");
    }

    if (voucher.current_state_code !== "AWAITING_RECIPIENT_SIGNATURE") {
      throw new Error("The recipient link can only be issued while awaiting recipient signature.");
    }

    if (!voucher.pv_detail) throw new Error("Payment Voucher recipient details are missing.");

    const membership = await requireRequesterMembership(
      transaction,
      voucher.organization_id,
      requesterId,
    );
    const rawToken = randomBytes(32).toString("base64url");
    const tokenHash = hashRecipientToken(rawToken);
    const expiresAt = new Date();
    expiresAt.setUTCDate(expiresAt.getUTCDate() + 7);
    const now = new Date();

    await transaction.externalActionToken.updateMany({
      where: {
        submission_id: voucher.id,
        token_type: "SIGNATURE_REQUEST",
        revoked_at: null,
        used_at: null,
      },
      data: {
        revoked_at: now,
      },
    });

    const tokenRecord = await transaction.externalActionToken.create({
      data: {
        submission_id: voucher.id,
        token_hash: tokenHash,
        token_type: "SIGNATURE_REQUEST",
        bound_email: voucher.pv_detail.recipient_email.trim().toLowerCase(),
        expires_at: expiresAt,
      },
    });

    await transaction.submissionTransition.create({
      data: {
        submission_id: voucher.id,
        from_state_code: "AWAITING_RECIPIENT_SIGNATURE",
        action_code: "ISSUE_RECIPIENT_LINK",
        to_state_code: "AWAITING_RECIPIENT_SIGNATURE",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: requesterId,
        actor_membership_id: membership.id,
        metadata_json: {
          tokenId: tokenRecord.id,
          expiresAt: expiresAt.toISOString(),
          recipientEmail: voucher.pv_detail.recipient_email.trim().toLowerCase(),
        },
      },
    });

    const updatedVoucher = await transaction.submission.update({
      where: { id: voucher.id },
      data: {
        current_assignee_id: null,
        updated_at: now,
      },
      include: paymentVoucherInclude,
    });

    await transaction.auditEvent.create({
      data: {
        organization_id: voucher.organization_id,
        submission_id: voucher.id,
        event_type: "payment_voucher.recipient_link_issued",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: requesterId,
        payload_json: {
          voucherNumber: voucher.submission_number,
          tokenId: tokenRecord.id,
          expiresAt: expiresAt.toISOString(),
          recipientEmail: voucher.pv_detail.recipient_email.trim().toLowerCase(),
        },
      },
    });

    return {
      voucher: mapStoredPaymentVoucher(updatedVoucher),
      token: rawToken,
      expiresAt: expiresAt.toISOString(),
    };
  });
}

export async function getPaymentVoucherByRecipientTokenFromDatabase(token: string) {
  const normalizedToken = token.trim();

  if (!normalizedToken) {
    throw new Error("The recipient link is invalid.");
  }

  const tokenRecord = await prisma.externalActionToken.findUnique({
    where: {
      token_hash: hashRecipientToken(normalizedToken),
    },
  });

  if (!tokenRecord || tokenRecord.token_type !== "SIGNATURE_REQUEST" || tokenRecord.revoked_at) {
    throw new Error("The recipient link is invalid or has been replaced.");
  }

  if (tokenRecord.expires_at.getTime() <= Date.now()) {
    throw new Error("This secure recipient link has expired. Please contact the requester.");
  }

  const voucher = await prisma.submission.findFirst({
    where: {
      id: tokenRecord.submission_id,
      payment_type: PaymentType.PAYMENT_VOUCHER,
    },
    include: paymentVoucherInclude,
  });

  if (!voucher?.pv_detail) {
    throw new Error("Payment Voucher could not be found.");
  }

  if (
    voucher.pv_detail.recipient_email.trim().toLowerCase() !==
    tokenRecord.bound_email.trim().toLowerCase()
  ) {
    throw new Error("The recipient link does not match this Payment Voucher.");
  }

  return mapStoredPaymentVoucher(voucher);
}

export async function submitPaymentVoucherRecipientSignatureInDatabase(
  token: string,
  input: RecipientDigitalSignatureInput,
) {
  const normalizedToken = token.trim();
  const signatureFileName = input.signatureFileName.trim();
  const signatureDataUrl = input.signatureDataUrl.trim();

  if (!normalizedToken) {
    throw new Error("The recipient link is invalid.");
  }

  if (!input.confirmedPaymentReceived) {
    throw new Error("Please confirm that the payment was received and the information is correct.");
  }

  if (!signatureFileName || !/^data:image\/(png|jpeg);base64,/i.test(signatureDataUrl)) {
    throw new Error("Please upload a valid PNG or JPG signature image.");
  }

  if (signatureDataUrl.length > 2_800_000) {
    throw new Error("The signature image must be smaller than 2 MB.");
  }

  assertVoucherDataUrl(signatureFileName, signatureDataUrl, "IMAGE");
  return prisma.$transaction(async (transaction) => {
    const tokenRecord = await transaction.externalActionToken.findUnique({
      where: {
        token_hash: hashRecipientToken(normalizedToken),
      },
    });

    if (
      !tokenRecord ||
      tokenRecord.token_type !== "SIGNATURE_REQUEST" ||
      tokenRecord.revoked_at ||
      tokenRecord.used_at
    ) {
      throw new Error("The recipient link is invalid or has already been used.");
    }

    if (tokenRecord.expires_at.getTime() <= Date.now()) {
      throw new Error("This secure recipient link has expired. Please contact the requester.");
    }

    const voucher = await transaction.submission.findFirst({
      where: {
        id: tokenRecord.submission_id,
        payment_type: PaymentType.PAYMENT_VOUCHER,
      },
      include: paymentVoucherInclude,
    });

    if (!voucher?.pv_detail) {
      throw new Error("Payment Voucher could not be found.");
    }

    if (
      voucher.pv_detail.recipient_email.trim().toLowerCase() !==
      tokenRecord.bound_email.trim().toLowerCase()
    ) {
      throw new Error("The recipient link does not match this Payment Voucher.");
    }

    if (voucher.current_state_code !== "AWAITING_RECIPIENT_SIGNATURE") {
      throw new Error("This Payment Voucher is not currently awaiting a recipient signature.");
    }

    const now = new Date();
    const consentText =
      "I confirm that I received the payment and that the Payment Voucher information is correct.";

    await transaction.externalActionToken.update({
      where: { id: tokenRecord.id },
      data: { used_at: now },
    });

    await transaction.paymentVoucherDetail.update({
      where: { submission_id: voucher.id },
      data: {
        signature_method: "DIGITAL",
        signature_requested_at: voucher.pv_detail.signature_requested_at ?? tokenRecord.created_at,
        signature_collected_at: now,
      },
    });

    await transaction.submissionTransition.create({
      data: {
        submission_id: voucher.id,
        from_state_code: "AWAITING_RECIPIENT_SIGNATURE",
        action_code: "COLLECT_SIGNATURE",
        to_state_code: "AWAITING_STAFF_CONFIRMATION",
        actor_type: ActorType.EXTERNAL_RECIPIENT,
        request_ip: input.requestIp,
        request_user_agent: input.requestUserAgent,
        metadata_json: {
          tokenId: tokenRecord.id,
          signatureFileName,
          signatureDataUrl,
          consentText,
          recipientEmail: tokenRecord.bound_email,
          storageMode: "POSTGRES_TRANSITION_METADATA_BETA",
        },
      },
    });

    const updatedVoucher = await transaction.submission.update({
      where: { id: voucher.id },
      data: {
        current_state_code: "AWAITING_STAFF_CONFIRMATION",
        current_state_group: StateGroup.PENDING_VERIFICATION,
        current_assignee_id: voucher.submitted_by_id,
      },
      include: paymentVoucherInclude,
    });

    await transaction.auditEvent.create({
      data: {
        organization_id: voucher.organization_id,
        submission_id: voucher.id,
        event_type: "payment_voucher.recipient_signature_collected",
        actor_type: ActorType.EXTERNAL_RECIPIENT,
        payload_json: {
          voucherNumber: voucher.submission_number,
          tokenId: tokenRecord.id,
          signatureFileName,
          consentText,
          fromState: "AWAITING_RECIPIENT_SIGNATURE",
          toState: "AWAITING_STAFF_CONFIRMATION",
        },
      },
    });

    return mapStoredPaymentVoucher(updatedVoucher);
  });
}

function validateManualSignedPaymentVoucher(input: ManualSignedPaymentVoucherInput) {
  const fileName = input.fileName.trim();
  const dataUrl = input.dataUrl.trim();

  if (!input.confirmedPaymentReceived) {
    throw new Error(
      "Please confirm that the payment was received and this is the complete signed Payment Voucher.",
    );
  }

  if (!fileName.toLowerCase().endsWith(".pdf")) {
    throw new Error("Please upload the manually signed Payment Voucher as a PDF file.");
  }

  if (!/^data:application\/pdf;base64,/i.test(dataUrl)) {
    throw new Error("Please upload a valid PDF file.");
  }

  /*
   * Temporary beta storage only. A 2.5 MB PDF becomes roughly 3.5 MB
   * after base64 encoding. Move this content to object storage later.
   */
  if (dataUrl.length > 3_600_000) {
    throw new Error("The signed PDF must be smaller than 2.5 MB.");
  }

  assertVoucherDataUrl(fileName, dataUrl, "PDF");
  return { fileName, dataUrl };
}

export async function submitManualSignedPaymentVoucherByRecipientInDatabase(
  token: string,
  input: ManualSignedPaymentVoucherInput,
) {
  const normalizedToken = token.trim();
  const { fileName, dataUrl } = validateManualSignedPaymentVoucher(input);

  if (!normalizedToken) {
    throw new Error("The recipient link is invalid.");
  }

  return prisma.$transaction(async (transaction) => {
    const tokenRecord = await transaction.externalActionToken.findUnique({
      where: { token_hash: hashRecipientToken(normalizedToken) },
    });

    if (
      !tokenRecord ||
      tokenRecord.token_type !== "SIGNATURE_REQUEST" ||
      tokenRecord.revoked_at ||
      tokenRecord.used_at
    ) {
      throw new Error("The recipient link is invalid or has already been used.");
    }

    if (tokenRecord.expires_at.getTime() <= Date.now()) {
      throw new Error("This secure recipient link has expired. Please contact the requester.");
    }

    const voucher = await transaction.submission.findFirst({
      where: {
        id: tokenRecord.submission_id,
        payment_type: PaymentType.PAYMENT_VOUCHER,
      },
      include: paymentVoucherInclude,
    });

    if (!voucher?.pv_detail) {
      throw new Error("Payment Voucher could not be found.");
    }

    if (
      voucher.pv_detail.recipient_email.trim().toLowerCase() !==
      tokenRecord.bound_email.trim().toLowerCase()
    ) {
      throw new Error("The recipient link does not match this Payment Voucher.");
    }

    if (voucher.current_state_code !== "AWAITING_RECIPIENT_SIGNATURE") {
      throw new Error("This Payment Voucher is not currently awaiting a recipient signature.");
    }

    const now = new Date();
    const consentText =
      "I confirm that I received the payment and uploaded the complete manually signed Payment Voucher.";

    await transaction.externalActionToken.update({
      where: { id: tokenRecord.id },
      data: { used_at: now },
    });

    await transaction.paymentVoucherDetail.update({
      where: { submission_id: voucher.id },
      data: {
        signature_method: "UPLOAD",
        signature_requested_at: voucher.pv_detail.signature_requested_at ?? tokenRecord.created_at,
        signature_collected_at: now,
      },
    });

    await transaction.submissionTransition.create({
      data: {
        submission_id: voucher.id,
        from_state_code: "AWAITING_RECIPIENT_SIGNATURE",
        action_code: "COLLECT_SIGNATURE",
        to_state_code: "AWAITING_STAFF_CONFIRMATION",
        actor_type: ActorType.EXTERNAL_RECIPIENT,
        request_ip: input.requestIp,
        request_user_agent: input.requestUserAgent,
        metadata_json: {
          tokenId: tokenRecord.id,
          signedPvFileName: fileName,
          signedPvDataUrl: dataUrl,
          uploadSource: "RECIPIENT",
          uploadedById: tokenRecord.bound_email,
          consentText,
          recipientEmail: tokenRecord.bound_email,
          storageMode: "POSTGRES_TRANSITION_METADATA_BETA",
        },
      },
    });

    const updatedVoucher = await transaction.submission.update({
      where: { id: voucher.id },
      data: {
        current_state_code: "AWAITING_STAFF_CONFIRMATION",
        current_state_group: StateGroup.PENDING_VERIFICATION,
        current_assignee_id: voucher.submitted_by_id,
      },
      include: paymentVoucherInclude,
    });

    await transaction.auditEvent.create({
      data: {
        organization_id: voucher.organization_id,
        submission_id: voucher.id,
        event_type: "payment_voucher.manual_signature_uploaded_by_recipient",
        actor_type: ActorType.EXTERNAL_RECIPIENT,
        payload_json: {
          voucherNumber: voucher.submission_number,
          tokenId: tokenRecord.id,
          fileName,
          consentText,
          fromState: "AWAITING_RECIPIENT_SIGNATURE",
          toState: "AWAITING_STAFF_CONFIRMATION",
        },
      },
    });

    return mapStoredPaymentVoucher(updatedVoucher);
  });
}

export async function uploadManualSignedPaymentVoucherByStaffInDatabase(
  id: string,
  requesterId: string,
  input: ManualSignedPaymentVoucherInput,
) {
  const { fileName, dataUrl } = validateManualSignedPaymentVoucher(input);

  return prisma.$transaction(async (transaction) => {
    const voucher = await transaction.submission.findFirst({
      where: {
        payment_type: PaymentType.PAYMENT_VOUCHER,
        OR: [{ id }, { submission_number: id }],
      },
      include: paymentVoucherInclude,
    });

    if (!voucher?.pv_detail) {
      throw new Error("Payment Voucher could not be found.");
    }

    if (voucher.submitted_by_id !== requesterId) {
      throw new Error(
        "Only the original submitter can upload the manually signed Payment Voucher.",
      );
    }

    if (voucher.current_state_code !== "AWAITING_RECIPIENT_SIGNATURE") {
      throw new Error("This Payment Voucher is not currently awaiting a recipient signature.");
    }

    const membership = await requireRequesterMembership(
      transaction,
      voucher.organization_id,
      requesterId,
    );
    const now = new Date();
    const uploadMetadata = {
      signedPvFileName: fileName,
      signedPvDataUrl: dataUrl,
      uploadSource: "STAFF",
      uploadedById: requesterId,
      confirmedPaymentReceived: true,
      storageMode: "POSTGRES_TRANSITION_METADATA_BETA",
    };

    await transaction.externalActionToken.updateMany({
      where: {
        submission_id: voucher.id,
        token_type: "SIGNATURE_REQUEST",
        revoked_at: null,
      },
      data: { revoked_at: now },
    });

    await transaction.paymentVoucherDetail.update({
      where: { submission_id: voucher.id },
      data: {
        signature_method: "UPLOAD",
        signature_requested_at: voucher.pv_detail.signature_requested_at ?? now,
        signature_collected_at: now,
        signature_verified_at: now,
      },
    });

    await transaction.submissionTransition.create({
      data: {
        submission_id: voucher.id,
        from_state_code: "AWAITING_RECIPIENT_SIGNATURE",
        action_code: "UPLOAD_MANUAL_SIGNED_PV",
        to_state_code: "AWAITING_STAFF_CONFIRMATION",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: requesterId,
        actor_membership_id: membership.id,
        metadata_json: uploadMetadata,
      },
    });

    await transaction.submissionTransition.create({
      data: {
        submission_id: voucher.id,
        from_state_code: "AWAITING_STAFF_CONFIRMATION",
        action_code: "CONFIRM_SIGNED_PV",
        to_state_code: "PENDING_FINANCE_VERIFICATION",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: requesterId,
        actor_membership_id: membership.id,
        metadata_json: {
          signatureMethod: "UPLOAD",
          recipientSignedAt: now.toISOString(),
          uploadedByStaff: true,
        },
      },
    });

    const updatedVoucher = await transaction.submission.update({
      where: { id: voucher.id },
      data: {
        current_state_code: "PENDING_FINANCE_VERIFICATION",
        current_state_group: StateGroup.PENDING_VERIFICATION,
        current_assignee_id: null,
      },
      include: paymentVoucherInclude,
    });

    await transaction.auditEvent.create({
      data: {
        organization_id: voucher.organization_id,
        submission_id: voucher.id,
        event_type: "payment_voucher.manual_signature_uploaded_by_staff",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: requesterId,
        payload_json: {
          voucherNumber: voucher.submission_number,
          fileName,
          fromState: "AWAITING_RECIPIENT_SIGNATURE",
          toState: "PENDING_FINANCE_VERIFICATION",
        },
      },
    });

    return mapStoredPaymentVoucher(updatedVoucher);
  });
}

export async function confirmRecipientSignedPaymentVoucherInDatabase(
  id: string,
  requesterId: string,
) {
  return prisma.$transaction(async (transaction) => {
    const voucher = await transaction.submission.findFirst({
      where: {
        payment_type: PaymentType.PAYMENT_VOUCHER,
        OR: [{ id }, { submission_number: id }],
      },
      include: paymentVoucherInclude,
    });

    if (!voucher?.pv_detail) {
      throw new Error("Payment Voucher could not be found.");
    }

    if (voucher.submitted_by_id !== requesterId) {
      throw new Error(
        "Only the original submitter can confirm the recipient-signed Payment Voucher.",
      );
    }

    if (voucher.current_state_code !== "AWAITING_STAFF_CONFIRMATION") {
      throw new Error("This Payment Voucher is not currently awaiting requester confirmation.");
    }

    if (!voucher.pv_detail.signature_collected_at) {
      throw new Error("The recipient signature has not been recorded.");
    }

    const membership = await requireRequesterMembership(
      transaction,
      voucher.organization_id,
      requesterId,
    );
    await assertCurrentSignedVoucher(voucher);
    const now = new Date();

    await transaction.paymentVoucherDetail.update({
      where: { submission_id: voucher.id },
      data: {
        signature_verified_at: now,
      },
    });

    await transaction.submissionTransition.create({
      data: {
        submission_id: voucher.id,
        from_state_code: "AWAITING_STAFF_CONFIRMATION",
        action_code: "CONFIRM_SIGNED_PV",
        to_state_code: "PENDING_FINANCE_VERIFICATION",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: requesterId,
        actor_membership_id: membership.id,
        metadata_json: {
          signatureMethod: voucher.pv_detail.signature_method,
          recipientSignedAt: voucher.pv_detail.signature_collected_at.toISOString(),
        },
      },
    });

    const updatedVoucher = await transaction.submission.update({
      where: { id: voucher.id },
      data: {
        current_state_code: "PENDING_FINANCE_VERIFICATION",
        current_state_group: StateGroup.PENDING_VERIFICATION,
        current_assignee_id: null,
      },
      include: paymentVoucherInclude,
    });

    await transaction.auditEvent.create({
      data: {
        organization_id: voucher.organization_id,
        submission_id: voucher.id,
        event_type: "payment_voucher.recipient_signature_confirmed_by_staff",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: requesterId,
        payload_json: {
          voucherNumber: voucher.submission_number,
          signatureMethod: voucher.pv_detail.signature_method,
          fromState: "AWAITING_STAFF_CONFIRMATION",
          toState: "PENDING_FINANCE_VERIFICATION",
        },
      },
    });

    return mapStoredPaymentVoucher(updatedVoucher);
  });
}

export async function completePaymentVoucherInDatabase(id: string, financeId: string) {
  return prisma.$transaction(async (transaction) => {
    const voucher = await transaction.submission.findFirst({
      where: {
        payment_type: PaymentType.PAYMENT_VOUCHER,
        OR: [{ id }, { submission_number: id }],
      },
      include: paymentVoucherInclude,
    });

    if (!voucher?.pv_detail) {
      throw new Error("Payment Voucher could not be found.");
    }

    if (voucher.current_state_code !== "PENDING_FINANCE_VERIFICATION") {
      throw new Error("Only a Payment Voucher pending Finance verification can be completed.");
    }

    if (!voucher.pv_detail.signature_collected_at || !voucher.pv_detail.signature_verified_at) {
      throw new Error(
        "The recipient signature must be collected and confirmed by the original requester first.",
      );
    }

    // The original stored evidence is authoritative; final verification must not require
    // re-uploading proof or repeating the payment-information form after signing.
    if (!documentFor(voucher, "PAYMENT_PROOF")) {
      throw new Error("The original payment transaction proof is missing. Resolve the payment record before archival.");
    }

    const membership = await requireFinanceMembership(
      transaction,
      voucher.organization_id,
      financeId,
      voucher.submitted_by_id,
    );
    await assertCurrentSignedVoucher(voucher);
    await assertStoredVoucherFile(voucher, "PAYMENT_PROOF");
    const now = new Date();

    await transaction.submissionTransition.create({
      data: {
        submission_id: voucher.id,
        from_state_code: "PENDING_FINANCE_VERIFICATION",
        action_code: "COMPLETE",
        to_state_code: "COMPLETED",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: financeId,
        actor_membership_id: membership.id,
        metadata_json: {
          recipientSignedAt: voucher.pv_detail.signature_collected_at.toISOString(),
          staffConfirmedAt: voucher.pv_detail.signature_verified_at.toISOString(),
        },
      },
    });

    await transaction.externalActionToken.updateMany({
      where: {
        submission_id: voucher.id,
        revoked_at: null,
      },
      data: {
        revoked_at: now,
      },
    });

    const updatedVoucher = await transaction.submission.update({
      where: { id: voucher.id },
      data: {
        current_state_code: "COMPLETED",
        current_state_group: StateGroup.COMPLETE,
        current_assignee_id: null,
        closed_at: now,
      },
      include: paymentVoucherInclude,
    });

    await transaction.auditEvent.create({
      data: {
        organization_id: voucher.organization_id,
        submission_id: voucher.id,
        event_type: "payment_voucher.completed",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: financeId,
        payload_json: {
          voucherNumber: voucher.submission_number,
          fromState: "PENDING_FINANCE_VERIFICATION",
          toState: "COMPLETED",
        },
      },
    });

    return mapStoredPaymentVoucher(updatedVoucher);
  });
}

export async function markPaymentVoucherInactiveInDatabase(
  id: string,
  financeId: string,
  remarks: string,
) {
  const normalizedRemarks = remarks.trim();

  if (normalizedRemarks.length < 5) {
    throw new Error("Please provide a clear reason for marking this Payment Voucher as inactive.");
  }

  return prisma.$transaction(async (transaction) => {
    const voucher = await transaction.submission.findFirst({
      where: {
        payment_type: PaymentType.PAYMENT_VOUCHER,
        OR: [{ id }, { submission_number: id }],
      },
      include: paymentVoucherInclude,
    });

    if (!voucher?.pv_detail) {
      throw new Error("Payment Voucher could not be found.");
    }

    const rejectableFinanceStates = ["APPROVED_FOR_PAYMENT", "FINANCE_PROCESSING"];

    if (!rejectableFinanceStates.includes(voucher.current_state_code)) {
      throw new Error(
        "Only a Payment Voucher awaiting Finance generation can be rejected and locked.",
      );
    }

    const fromState = voucher.current_state_code;

    const membership = await requireFinanceMembership(
      transaction,
      voucher.organization_id,
      financeId,
      voucher.submitted_by_id,
    );
    const now = new Date();

    await transaction.submissionTransition.create({
      data: {
        submission_id: voucher.id,
        from_state_code: fromState,
        action_code: "REJECT",
        to_state_code: "REJECTED",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: financeId,
        actor_membership_id: membership.id,
        reason_text: normalizedRemarks,
      },
    });

    await transaction.externalActionToken.updateMany({
      where: {
        submission_id: voucher.id,
        revoked_at: null,
      },
      data: {
        revoked_at: now,
      },
    });

    const updatedVoucher = await transaction.submission.update({
      where: { id: voucher.id },
      data: {
        current_state_code: "REJECTED",
        current_state_group: StateGroup.REJECTED,
        current_assignee_id: null,
        closed_at: now,
      },
      include: paymentVoucherInclude,
    });

    await transaction.auditEvent.create({
      data: {
        organization_id: voucher.organization_id,
        submission_id: voucher.id,
        event_type: "payment_voucher.rejected_by_finance",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: financeId,
        payload_json: {
          voucherNumber: voucher.submission_number,
          remarks: normalizedRemarks,
          fromState,
          toState: "REJECTED",
        },
      },
    });

    return mapStoredPaymentVoucher(updatedVoucher);
  });
}

export async function returnPaymentVoucherForNewSignatureInDatabase(
  id: string,
  financeId: string,
  remarks: string,
) {
  const normalizedRemarks = remarks.trim();

  if (normalizedRemarks.length < 5) {
    throw new Error("Please provide a clear reason for returning the signed Payment Voucher.");
  }

  return prisma.$transaction(async (transaction) => {
    const voucher = await transaction.submission.findFirst({
      where: {
        payment_type: PaymentType.PAYMENT_VOUCHER,
        OR: [{ id }, { submission_number: id }],
      },
      include: paymentVoucherInclude,
    });

    if (!voucher?.pv_detail) {
      throw new Error("Payment Voucher could not be found.");
    }

    if (voucher.current_state_code !== "PENDING_FINANCE_VERIFICATION") {
      throw new Error("Only a Payment Voucher pending Finance verification can be returned.");
    }

    const membership = await requireFinanceMembership(
      transaction,
      voucher.organization_id,
      financeId,
      voucher.submitted_by_id,
    );
    const now = new Date();

    await transaction.submissionTransition.create({
      data: {
        submission_id: voucher.id,
        from_state_code: "PENDING_FINANCE_VERIFICATION",
        action_code: "RETURN_SIGNED_PV",
        to_state_code: "AWAITING_RECIPIENT_SIGNATURE",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: financeId,
        actor_membership_id: membership.id,
        reason_text: normalizedRemarks,
      },
    });

    await transaction.paymentVoucherDetail.update({
      where: { submission_id: voucher.id },
      data: {
        signature_method: null,
        signature_requested_at: null,
        signature_collected_at: null,
        signature_verified_at: null,
      },
    });

    await transaction.externalActionToken.updateMany({
      where: {
        submission_id: voucher.id,
        revoked_at: null,
      },
      data: {
        revoked_at: now,
      },
    });

    const updatedVoucher = await transaction.submission.update({
      where: { id: voucher.id },
      data: {
        current_state_code: "AWAITING_RECIPIENT_SIGNATURE",
        current_state_group: StateGroup.AWAITING_EXTERNAL_ACTION,
        current_assignee_id: voucher.submitted_by_id,
        closed_at: null,
      },
      include: paymentVoucherInclude,
    });

    await transaction.auditEvent.create({
      data: {
        organization_id: voucher.organization_id,
        submission_id: voucher.id,
        event_type: "payment_voucher.signed_document_returned",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: financeId,
        payload_json: {
          voucherNumber: voucher.submission_number,
          remarks: normalizedRemarks,
          fromState: "PENDING_FINANCE_VERIFICATION",
          toState: "AWAITING_RECIPIENT_SIGNATURE",
        },
      },
    });

    return mapStoredPaymentVoucher(updatedVoucher);
  });
}

export async function approvePaymentVoucherInDatabase(
  id: string,
  directorId: string,
  signatureKey: string,
) {
  const actor = (await auth())?.user;
  if (!actor || actor.userId !== directorId) throw new Error("Sign in as the assigned Director.");
  return prisma.$transaction(async (transaction) => {
    const voucher = await transaction.submission.findFirst({
      where: {
        payment_type: PaymentType.PAYMENT_VOUCHER,
        OR: [{ id }, { submission_number: id }],
      },
      include: paymentVoucherInclude,
    });

    if (!voucher) {
      throw new Error("Payment Voucher could not be found.");
    }

    if (voucher.current_state_code !== "PENDING_DIRECTOR_APPROVAL") {
      throw new Error("Only a Payment Voucher pending Director approval can be approved.");
    }

    const approvalStep = voucher.approval_steps.find(
      (step) => step.required_role === "DIRECTOR" && step.status_code === "ACTIVE",
    );

    if (!approvalStep || approvalStep.assigned_user_id !== directorId) {
      throw new Error("This Payment Voucher is assigned to another Director.");
    }

    if (voucher.submitted_by_id === directorId)
      throw new Error("Another Director must review this Payment Voucher.");
    if (actor.organizationId !== voucher.organization_id)
      throw new Error("Sign in to the request organization.");
    const membership = await requireDirectorMembership(
      transaction,
      voucher.organization_id,
      directorId,
    );

    if (!membership.signature_url) {
      throw new Error("Upload your signature in Settings before approving this Payment Voucher.");
    }

    const signatureDocument = await transaction.document.findFirst({
      where: {
        id: signatureKey,
        organization_id: voucher.organization_id,
        uploaded_by_id: directorId,
        document_type: "SIGNATURE_IMAGE",
        storage_key: membership.signature_url,
      },
      select: { id: true },
    });

    if (!signatureDocument) {
      throw new Error(
        "The selected Director signature is no longer active. Open Signature Settings and try again.",
      );
    }

    await transaction.approvalDecision.create({
      data: {
        approval_step_id: approvalStep.id,
        decision_code: "APPROVED",
        decided_by_user_id: directorId,
      },
    });

    await transaction.approvalStep.update({
      where: { id: approvalStep.id },
      data: { status_code: "COMPLETE" },
    });

    await transaction.submissionTransition.create({
      data: {
        submission_id: voucher.id,
        from_state_code: "PENDING_DIRECTOR_APPROVAL",
        action_code: "APPROVE",
        to_state_code: "APPROVED_FOR_PAYMENT",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: directorId,
        actor_membership_id: membership.id,
        metadata_json: {
          signatureKey,
        },
      },
    });

    const updatedVoucher = await transaction.submission.update({
      where: { id: voucher.id },
      data: {
        current_state_code: "APPROVED_FOR_PAYMENT",
        current_state_group: StateGroup.IN_REVIEW,
        current_assignee_id: null,
      },
      include: paymentVoucherInclude,
    });

    await transaction.auditEvent.create({
      data: {
        organization_id: voucher.organization_id,
        submission_id: voucher.id,
        event_type: "payment_voucher.approved",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: directorId,
        payload_json: {
          voucherNumber: voucher.submission_number,
          fromState: "PENDING_DIRECTOR_APPROVAL",
          toState: "APPROVED_FOR_PAYMENT",
        },
      },
    });

    return mapStoredPaymentVoucher(updatedVoucher);
  });
}

export async function rejectPaymentVoucherInDatabase(
  id: string,
  directorId: string,
  remarks: string,
) {
  const normalizedRemarks = remarks.trim();

  if (normalizedRemarks.length < 5) {
    throw new Error("Please provide a clear reason for rejecting this Payment Voucher.");
  }

  const actor = (await auth())?.user;
  if (!actor || actor.userId !== directorId) throw new Error("Sign in as the assigned Director.");
  return prisma.$transaction(async (transaction) => {
    const voucher = await transaction.submission.findFirst({
      where: {
        payment_type: PaymentType.PAYMENT_VOUCHER,
        OR: [{ id }, { submission_number: id }],
      },
      include: paymentVoucherInclude,
    });

    if (!voucher) {
      throw new Error("Payment Voucher could not be found.");
    }

    if (voucher.current_state_code !== "PENDING_DIRECTOR_APPROVAL") {
      throw new Error("Only a Payment Voucher pending Director approval can be rejected.");
    }

    const approvalStep = voucher.approval_steps.find(
      (step) => step.required_role === "DIRECTOR" && step.status_code === "ACTIVE",
    );

    if (!approvalStep || approvalStep.assigned_user_id !== directorId) {
      throw new Error("This Payment Voucher is assigned to another Director.");
    }

    if (voucher.submitted_by_id === directorId)
      throw new Error("Another Director must review this Payment Voucher.");
    if (actor.organizationId !== voucher.organization_id)
      throw new Error("Sign in to the request organization.");
    const membership = await requireDirectorMembership(
      transaction,
      voucher.organization_id,
      directorId,
    );

    await transaction.approvalDecision.create({
      data: {
        approval_step_id: approvalStep.id,
        decision_code: "REJECTED",
        decided_by_user_id: directorId,
        reason_text: normalizedRemarks,
      },
    });

    await transaction.approvalStep.update({
      where: { id: approvalStep.id },
      data: { status_code: "COMPLETE" },
    });

    await transaction.submissionTransition.create({
      data: {
        submission_id: voucher.id,
        from_state_code: "PENDING_DIRECTOR_APPROVAL",
        action_code: "REJECT",
        to_state_code: "REJECTED",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: directorId,
        actor_membership_id: membership.id,
        reason_text: normalizedRemarks,
      },
    });

    const updatedVoucher = await transaction.submission.update({
      where: { id: voucher.id },
      data: {
        current_state_code: "REJECTED",
        current_state_group: StateGroup.REJECTED,
        current_assignee_id: null,
        closed_at: new Date(),
      },
      include: paymentVoucherInclude,
    });

    await transaction.auditEvent.create({
      data: {
        organization_id: voucher.organization_id,
        submission_id: voucher.id,
        event_type: "payment_voucher.rejected",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: directorId,
        payload_json: {
          voucherNumber: voucher.submission_number,
          fromState: "PENDING_DIRECTOR_APPROVAL",
          toState: "REJECTED",
          remarks: normalizedRemarks,
        },
      },
    });

    return mapStoredPaymentVoucher(updatedVoucher);
  });
}
