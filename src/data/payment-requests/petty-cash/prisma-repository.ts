import { readPaymentWorkflowSettings } from "@/data/administration/prisma-admin-repository";
import { loadInvoiceSubprojects } from "@/lib/administration/subproject-directory";
import { validateInvoiceSubproject } from "@/features/administration/subprojects";
import {
  bankTransaction,
  assertBankReservation,
} from "@/features/payment-request/finance-slack/finance-bank-reservation";
import {
  ActorType,
  OrgRole,
  PaymentType,
  PettyCashEntryType,
  Prisma,
  StateGroup,
} from "@prisma/client";

import { programmeManagerIds } from "@/data/payment-requests/shared/programme-managers";
import { prisma } from "@/lib/db/prisma";
import type { EstuarySessionUser } from "@/lib/auth/types";
import {
  readPettyCashSupportingFile,
  withPettyCashSupportingUpload,
} from "./supporting-document";
import { paymentVoucherProofDueAt } from "@/domain/payment-vouchers/payment-timing";
import {
  PETTY_CASH_MONTHLY_ALLOCATION,
  pettyCashTotal,
  pettyCashReconciliationDueAt,
  validatePettyCashInput,
  pettyCashWorkflow,
  assertPettyCashDifferentActor,
} from "@/domain/payment-requests/petty-cash/policy";
import type {
  CreatePettyCashInput,
  PettyCashFinanceInput,
  PettyCashLedgerSummary,
  PettyCashLedgerTransaction,
  PettyCashLocation,
  PettyCashReconciliation,
  PettyCashReconciliationInput,
  PettyCashReconciliationReceipt,
  PettyCashRecord,
  PettyCashRole,
  PettyCashSupportingDocument,
  PettyCashTopupInput,
} from "@/domain/payment-requests/petty-cash/types";

const include = {
  submitted_by: true,
  petty_cash_detail: { include: { petty_cash_float: true } },
  lines: { orderBy: { line_number: "asc" as const } },
  transitions: { orderBy: { created_at: "asc" as const } },
  approval_steps: {
    include: { decision: true },
    orderBy: { step_number: "asc" as const },
  },
} satisfies Prisma.SubmissionInclude;

type StoredPettyCash = Prisma.SubmissionGetPayload<{ include: typeof include }>;
type PettyCashSnapshot = Omit<CreatePettyCashInput, "supportingDocument"> & {
  supportingDocument?: PettyCashSupportingDocument;
  workflow?: PettyCashRecord["workflow"];
};
type ListScope = {
  role: PettyCashRole;
  userId: string;
  month?: string;
  includeAll?: boolean;
  organizationId?: string;
};

const FLOAT_NAMES: Record<PettyCashLocation, string> = {
  PENANG: "Penang Office Petty Cash",
  KUALA_LUMPUR: "Kuala Lumpur Office Petty Cash",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function latestTransition(record: StoredPettyCash, action: string) {
  return [...record.transitions]
    .reverse()
    .find((item) => item.action_code === action);
}

function readSnapshot(record: StoredPettyCash): PettyCashSnapshot {
  const transition = [...record.transitions].reverse().find((item) => {
    if (!["CREATE", "RESUBMIT"].includes(item.action_code)) return false;
    return (
      isRecord(item.metadata_json) && isRecord(item.metadata_json.snapshot)
    );
  });
  const metadata = transition?.metadata_json;
  if (!isRecord(metadata) || !isRecord(metadata.snapshot)) {
    throw new Error("Petty Cash request details are incomplete.");
  }
  return metadata.snapshot as unknown as PettyCashSnapshot;
}

async function createSupportingDocument(
  tx: Prisma.TransactionClient,
  data?: Prisma.DocumentUncheckedCreateInput,
): Promise<PettyCashSupportingDocument | undefined> {
  if (!data) return undefined;
  const document = await tx.document.create({ data });
  return {
    id: document.id,
    fileName: document.original_file_name,
    mimeType: document.mime_type as PettyCashSupportingDocument["mimeType"],
  };
}

function readVerification(record: StoredPettyCash) {
  const transition = latestTransition(record, "VERIFY_BY_FINANCE");
  const metadata = transition?.metadata_json;
  if (!transition || !isRecord(metadata)) return undefined;
  return {
    at: transition.created_at.toISOString(),
    by: transition.actor_user_id ?? undefined,
    paymentDate:
      typeof metadata.paymentDate === "string"
        ? metadata.paymentDate
        : undefined,
    paymentReference:
      typeof metadata.paymentReference === "string"
        ? metadata.paymentReference
        : undefined,
    paymentProofLink:
      typeof metadata.paymentProofLink === "string"
        ? metadata.paymentProofLink
        : undefined,
    notes: typeof metadata.notes === "string" ? metadata.notes : undefined,
  };
}

function readRequesterReview(record: StoredPettyCash) {
  const transition = latestTransition(record, "REVIEW_FINANCE_REQUEST");
  return transition
    ? {
        at: transition.created_at.toISOString(),
        by: transition.actor_user_id ?? undefined,
      }
    : undefined;
}

function readReconciliation(
  record: StoredPettyCash,
): PettyCashReconciliation | undefined {
  const transition = latestTransition(record, "SUBMIT_RECONCILIATION");
  const metadata = transition?.metadata_json;
  if (!transition || !isRecord(metadata) || !isRecord(metadata.reconciliation))
    return undefined;
  const reconciliation =
    metadata.reconciliation as unknown as PettyCashReconciliationInput & {
      calculatedBalance: number;
    };
  const verified = latestTransition(record, "VERIFY_RECONCILIATION");
  return {
    ...reconciliation,
    submittedAt: transition.created_at.toISOString(),
    financeVerifiedAt: verified?.created_at.toISOString(),
    financeVerifiedById: verified?.actor_user_id ?? undefined,
  };
}

function locationFromFloatName(name: string): PettyCashLocation {
  return name.toLowerCase().includes("kuala") ? "KUALA_LUMPUR" : "PENANG";
}

function mapPettyCash(record: StoredPettyCash): PettyCashRecord & {
  financeProcessedAt?: string;
  financeProcessedById?: string;
} {
  if (!record.petty_cash_detail) {
    throw new Error(`Submission ${record.id} has no Petty Cash detail.`);
  }
  const snapshot = readSnapshot(record);
  const managerApproval = latestTransition(record, "APPROVE_BY_MANAGER");
  const directorApproval = latestTransition(record, "APPROVE_BY_DIRECTOR");
  const verification = readVerification(record);
  const requesterReview = readRequesterReview(record);
  const processed = [...record.transitions]
    .reverse()
    .find((item) => item.to_state_code === "PAYMENT_PROCESSED");
  const paid = record.transitions.find(
    (item) => item.action_code === "MARK_PAID",
  );
  const submittedAt = (
    record.transitions.find((item) => item.action_code === "CREATE")
      ?.created_at ??
    record.submitted_at ??
    record.created_at
  ).toISOString();
  const firstProof = record.transitions.find(
    (item) =>
      item.to_state_code === "TRANSACTION_PROOF_UPLOADED" &&
      isRecord(item.metadata_json) &&
      typeof item.metadata_json.paymentProofLink === "string" &&
      Boolean(item.metadata_json.paymentProofLink.trim()),
  );
  const returned = [...record.transitions]
    .reverse()
    .find((item) =>
      [
        "RETURN_BY_MANAGER",
        "RETURN_BY_DIRECTOR",
        "RETURN_BY_FINANCE",
        "RETURN_RECONCILIATION",
      ].includes(item.action_code),
    );

  return {
    ...snapshot,
    location:
      snapshot.location ??
      locationFromFloatName(record.petty_cash_detail.petty_cash_float.name),
    id: record.id,
    requestNumber:
      record.submission_number ?? `PC-DRAFT-${record.id.slice(-6)}`,
    requestType: "PETTY_CASH_REQUEST",
    workflow: pettyCashWorkflow(snapshot),
    status: (record.current_state_code === "RETURNED_TO_STAFF"
      ? "REJECTED"
      : record.current_state_code) as PettyCashRecord["status"],
    managerApprovedByIds: record.transitions
      .filter((t) => t.action_code === "APPROVE_BY_MANAGER")
      .map((t) => t.actor_user_id)
      .filter((id): id is string => Boolean(id)),
    totalAmount: Number(record.total_amount),
    managerApprovedAt: managerApproval?.created_at.toISOString(),
    directorApprovedAt: directorApproval?.created_at.toISOString(),
    requesterReviewedAt:
      snapshot.requesterRole === "finance"
        ? (requesterReview?.at ?? directorApproval?.created_at.toISOString())
        : undefined,
    requesterReviewedById:
      snapshot.requesterRole === "finance"
        ? (requesterReview?.by ?? directorApproval?.actor_user_id ?? undefined)
        : undefined,
    financeProcessedAt: processed?.created_at.toISOString(),
    financeProcessedById: processed?.actor_user_id ?? undefined,
    financeVerifiedAt: verification?.at,
    submittedAt,
    paymentProofDueAt: paymentVoucherProofDueAt(submittedAt),
    paymentProofUploadedAt: firstProof?.created_at.toISOString(),
    financeVerifiedById: verification?.by,
    paymentDate: verification?.paymentDate,
    paymentReference: verification?.paymentReference,
    paymentProofLink: verification?.paymentProofLink,
    paidAt: paid?.created_at.toISOString(),
    bankApprovedAt: latestTransition(
      record,
      "APPROVED_IN_BANK",
    )?.created_at.toISOString(),
    bankApprovedById:
      latestTransition(record, "APPROVED_IN_BANK")?.actor_user_id ?? undefined,
    reconciliationDueAt: paid
      ? pettyCashReconciliationDueAt(paid.created_at.toISOString())
      : undefined,
    paidById: paid?.actor_user_id ?? undefined,
    reconciliation: readReconciliation(record),
    returnRemarks: returned?.reason_text ?? undefined,
    returnedById: returned?.actor_user_id ?? undefined,
    returnedAt: returned?.created_at.toISOString(),
    createdAt: record.created_at.toISOString(),
    updatedAt: record.updated_at.toISOString(),
  };
}

function monthRange(month?: string) {
  if (!month || !/^\d{4}-\d{2}$/.test(month)) return undefined;
  const [year, monthPart] = month.split("-").map(Number);
  return {
    gte: new Date(Date.UTC(year, monthPart - 1, 1)),
    lt: new Date(Date.UTC(year, monthPart, 1)),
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
      `The acting user is not an active ${role.replaceAll("_", " ")}.`,
    );
  return membership;
}

async function requireActiveMembership(
  tx: Prisma.TransactionClient,
  organizationId: string,
  userId: string,
  memberLabel = "The requester",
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
  excludeUserId?: string,
) {
  const membership = await tx.userOrgMembership.findFirst({
    where: {
      organization_id: organizationId,
      ...(excludeUserId ? { user_id: { not: excludeUserId } } : {}),
      is_active: true,
      membership_status: "ACTIVE",
      roles: { some: { role: OrgRole.FINANCE_ADMIN } },
    },
    select: { user_id: true },
  });
  if (!membership)
    throw new Error("No active Finance user is available for Petty Cash.");
  return membership.user_id;
}

async function requirePettyCashManager(
  tx: Prisma.TransactionClient,
  organizationId: string,
  userId: string,
) {
  const now = new Date();
  const assignment = await tx.projectManagerAssignment.findFirst({
    where: {
      is_active: true,
      effective_from: { lte: now },
      OR: [{ effective_until: null }, { effective_until: { gt: now } }],
      project: {
        organization_id: organizationId,
        is_active: true,
        is_archived: false,
      },
      membership: {
        organization_id: organizationId,
        user_id: userId,
        is_active: true,
        membership_status: "ACTIVE",
      },
    },
    select: { id: true },
  });
  if (!assignment)
    throw Error("Choose another active project Manager in this organization.");
  return requireActiveMembership(tx, organizationId, userId);
}
async function prepareRouting(
  tx: Prisma.TransactionClient,
  input: CreatePettyCashInput & { workflow?: PettyCashRecord["workflow"] },
) {
  await requireActiveMembership(tx, input.organizationId, input.requesterId);
  await requireRole(
    tx,
    input.organizationId,
    input.directorApproverId,
    OrgRole.DIRECTOR,
  );
  assertPettyCashDifferentActor(
    input.requesterId,
    input.directorApproverId,
    "Director",
  );
  const managers = [
    ...new Set(
      input.managerApproverIds?.length
        ? input.managerApproverIds
        : [input.managerApproverId],
    ),
  ];
  for (const id of managers) {
    assertPettyCashDifferentActor(input.requesterId, id, "Manager");
    await requirePettyCashManager(tx, input.organizationId, id);
  }
  const on = pettyCashWorkflow(input).managerApprovalEnabled;
  const steps: {
    step_number: number;
    required_role: OrgRole;
    assigned_user_id: string;
    status_code: string;
  }[] = managers
    .filter(() => on)
    .map((id, index) => ({
      step_number: index + 1,
      required_role: OrgRole.MANAGER,
      assigned_user_id: id,
      status_code: "ACTIVE",
    }));
  steps.push({
    step_number: steps.length + 1,
    required_role: OrgRole.DIRECTOR,
    assigned_user_id: input.directorApproverId,
    status_code: on ? "PENDING" : "ACTIVE",
  });
  return {
    state: on ? "PENDING_MANAGER_APPROVAL" : "PENDING_DIRECTOR_APPROVAL",
    assigneeId: on ? managers[0] : input.directorApproverId,
    steps,
  };
}
async function pettyCashNotice(
  tx: Prisma.TransactionClient,
  record: StoredPettyCash,
  recipientId: string,
  actorId: string,
  event: string,
  title: string,
  message: string,
) {
  const id = `pc:${record.id}:${event}:${recipientId}`;
  await tx.inAppNotification.upsert({
    where: { id },
    create: {
      id,
      recipient_id: recipientId,
      actor_id: actorId,
      type: "PETTY_CASH_WORKFLOW",
      entity_type: "PETTY_CASH",
      entity_id: record.id,
      reference_number: record.submission_number ?? record.id,
      title,
      message,
      href: `/beta/payment-records/petty-cash/${encodeURIComponent(record.id)}`,
    },
    update: {},
  });
}

async function getOrCreateFloat(
  tx: Prisma.TransactionClient,
  organizationId: string,
  location: PettyCashLocation,
) {
  const name = FLOAT_NAMES[location];
  const existing = await tx.pettyCashFloat.findFirst({
    where: { organization_id: organizationId, name, is_active: true },
  });
  if (existing) return existing;
  const custodianId = await activeFinanceUser(tx, organizationId);
  return tx.pettyCashFloat.create({
    data: {
      organization_id: organizationId,
      custodian_id: custodianId,
      name,
      ceiling_amount: new Prisma.Decimal(PETTY_CASH_MONTHLY_ALLOCATION),
      low_threshold: new Prisma.Decimal(100),
      current_balance: new Prisma.Decimal(0),
    },
  });
}

async function nextNumber(
  tx: Prisma.TransactionClient,
  organizationId: string,
  requestDate: string,
) {
  const year = Number(requestDate.slice(0, 4));
  const month = Number(requestDate.slice(5, 7));
  const shortYear = String(year).slice(-2);
  const sequence = await tx.documentSequence.upsert({
    where: {
      organization_id_payment_type_year_month: {
        organization_id: organizationId,
        payment_type: PaymentType.PETTY_CASH_TOPUP,
        year,
        month,
      },
    },
    create: {
      organization_id: organizationId,
      payment_type: PaymentType.PETTY_CASH_TOPUP,
      year,
      month,
      prefix: "PC",
      last_sequence: 1,
    },
    update: { last_sequence: { increment: 1 } },
  });
  return `${sequence.prefix}${shortYear}-${String(month).padStart(2, "0")}-${String(sequence.last_sequence).padStart(2, "0")}`;
}

async function getStored(tx: Prisma.TransactionClient, id: string) {
  const record = await tx.submission.findFirst({
    where: {
      payment_type: PaymentType.PETTY_CASH_TOPUP,
      OR: [{ id }, { submission_number: id }],
    },
    include,
  });
  if (!record) throw new Error("Petty Cash request could not be found.");
  return record;
}

async function pettyCashProjectRouting(
  tx: Prisma.TransactionClient,
  input: CreatePettyCashInput,
  actor?: Pick<EstuarySessionUser, "userId" | "organizationId" | "developer">,
) {
  const codes = [
    ...new Set(input.lines.map((line) => line.division.trim().toUpperCase())),
  ];
  const directories = await Promise.all(
    codes.map((code) => loadInvoiceSubprojects(tx, input.organizationId, code)),
  );
  const lines = input.lines.map((line) => {
    const directory = directories.find(
      (d) => d.projectCode.toUpperCase() === line.division.trim().toUpperCase(),
    )!;
    const resolved = validateInvoiceSubproject(directory, line.projectSubCode);
    return {
      ...line,
      division: resolved.projectCode,
      projectSubCode: resolved.suffix,
      projectSubproject: resolved,
    };
  });
  let managerIds = await programmeManagerIds(
    tx,
    input.organizationId,
    lines.map((line) => line.division),
  );
  const devId = "estuary-developer-manager",
    developerOverride =
      input.managerApproverId === devId &&
      Boolean(
        actor?.developer &&
        actor.userId === input.requesterId &&
        actor.organizationId === input.organizationId,
      );
  if (developerOverride) managerIds = [devId];
  else if (managerIds.includes(input.requesterId)) {
    if (
      !input.managerApproverId ||
      input.managerApproverId === input.requesterId
    )
      throw Error(
        "Choose another active Manager to review the projects you manage.",
      );
    await requirePettyCashManager(
      tx,
      input.organizationId,
      input.managerApproverId,
    );
    managerIds = managerIds.map((id) =>
      id === input.requesterId ? input.managerApproverId : id,
    );
  }
  managerIds = [...new Set(managerIds)];
  if (!managerIds.length)
    throw Error("Assign an active Manager to every selected project.");
  const settings = await readPaymentWorkflowSettings(
    tx,
    input.organizationId,
    "share",
  );
  return {
    ...input,
    lines,
    managerApproverId: managerIds[0],
    managerApproverIds: managerIds,
    financeReviewerId: undefined,
    financeReviewerRole: undefined,
    workflow: {
      version: 1 as const,
      managerApprovalEnabled: settings.managerApproval.PETTY_CASH,
      directorApprovalEnabled: true as const,
      allManagersRequired: true as const,
    },
  };
}
async function getLockedPettyCash(tx: Prisma.TransactionClient, id: string) {
  const found = await getStored(tx, id);
  await tx.$queryRaw(
    Prisma.sql`SELECT id FROM submissions WHERE id=${found.id} FOR UPDATE`,
  );
  return getStored(tx, found.id);
}

export async function createPettyCashInDatabase(
  rawInput: CreatePettyCashInput,
  actor?: Pick<EstuarySessionUser, "userId" | "organizationId" | "developer">,
) {
  return withPettyCashSupportingUpload(
    rawInput.supportingDocument,
    rawInput.organizationId,
    rawInput.requesterId,
    (document) =>
      prisma.$transaction(async (tx) => {
        const input = await pettyCashProjectRouting(tx, rawInput, actor);
        const validation = validatePettyCashInput(input);
        if (validation) throw new Error(validation);
        const total = pettyCashTotal(input.lines);

        await requireActiveMembership(
          tx,
          input.organizationId,
          input.requesterId,
        );
        const routing = await prepareRouting(tx, input);
        const float = await getOrCreateFloat(
          tx,
          input.organizationId,
          input.location,
        );
        if (
          Math.round(total * 100) >
          Math.round(Number(float.current_balance) * 100)
        ) {
          throw new Error(
            `Insufficient ${input.location === "PENANG" ? "Penang" : "KL"} office Petty Cash. Available: RM${Number(float.current_balance).toFixed(2)}. Reduce the request or ask Finance to top up.`,
          );
        }
        const requestNumber = await nextNumber(
          tx,
          input.organizationId,
          input.requestDate,
        );
        const supportingDocument = await createSupportingDocument(tx, document);
        const submission = await tx.submission.create({
          data: {
            organization_id: input.organizationId,
            payment_type: PaymentType.PETTY_CASH_TOPUP,
            current_state_code: routing.state,
            current_state_group:
              routing.state === "PENDING_FINANCE_PAYMENT"
                ? StateGroup.PENDING_VERIFICATION
                : StateGroup.IN_REVIEW,
            current_assignee_id: routing.assigneeId,
            submission_number: requestNumber,
            submitted_by_id: input.requesterId,
            submitted_at: new Date(),
            total_amount: new Prisma.Decimal(total.toFixed(2)),
            currency: "MYR",
            description: input.notes || input.lines[0]?.details,
            petty_cash_detail: {
              create: {
                petty_cash_float_id: float.id,
                manager_user_id: input.managerApproverId || null,
              },
            },
            lines: {
              create: input.lines.map((line, index) => ({
                line_number: index + 1,
                description: line.details,
                project_id: line.projectSubproject.projectId,
                amount: new Prisma.Decimal(Number(line.amount).toFixed(2)),
              })),
            },
            approval_steps: routing.steps.length
              ? { create: routing.steps }
              : undefined,
            evidence: supportingDocument
              ? {
                  create: {
                    document_id: supportingDocument.id,
                    evidence_type_code: "SUPPORTING_DOC",
                  },
                }
              : undefined,
            transitions: {
              create: {
                from_state_code: "DRAFT",
                to_state_code: routing.state,
                action_code: "CREATE",
                actor_type: ActorType.INTERNAL_USER,
                actor_user_id: input.requesterId,
                metadata_json: {
                  snapshot: { ...input, supportingDocument },
                } as unknown as Prisma.InputJsonValue,
              },
            },
          },
          include,
        });
        await tx.auditEvent.create({
          data: {
            organization_id: input.organizationId,
            submission_id: submission.id,
            event_type: "petty_cash.created",
            actor_type: ActorType.INTERNAL_USER,
            actor_user_id: input.requesterId,
          },
        });
        for (const recipientId of input.workflow.managerApprovalEnabled
          ? input.managerApproverIds
          : [input.directorApproverId]) {
          await pettyCashNotice(
            tx,
            submission,
            recipientId,
            input.requesterId,
            "submitted",
            "Petty Cash approval required",
            input.workflow.managerApprovalEnabled
              ? "Every assigned project Manager must approve before Director review."
              : "Director approval is required before Finance processing.",
          );
        }
        return mapPettyCash(submission);
      }),
  );
}

export async function listPettyCashFromDatabase(scope: ListScope) {
  const records = await prisma.submission.findMany({
    where: {
      payment_type: PaymentType.PETTY_CASH_TOPUP,
      organization_id: scope.organizationId,
      created_at: monthRange(scope.month),
    },
    include,
    orderBy: { updated_at: "desc" },
    take: 1000,
  });
  const mapped = records.map(mapPettyCash);
  if (scope.includeAll || scope.role === "finance") return mapped;
  return mapped.filter(
    (item) =>
      item.requesterId === scope.userId ||
      (scope.role === "manager" &&
        (item.managerApproverId === scope.userId ||
          item.managerApproverIds?.includes(scope.userId) ||
          item.financeReviewerId === scope.userId)) ||
      (scope.role === "director" &&
        (item.directorApproverId === scope.userId ||
          item.financeReviewerId === scope.userId)),
  );
}

export async function getPettyCashFromDatabase(id: string) {
  const record = await prisma.submission.findFirst({
    where: {
      payment_type: PaymentType.PETTY_CASH_TOPUP,
      OR: [{ id }, { submission_number: id }],
    },
    include,
  });
  return record ? mapPettyCash(record) : null;
}

export async function readPettyCashSupportingDocument(
  id: string,
  user: EstuarySessionUser,
) {
  const record = await prisma.submission.findFirst({
    where: {
      id,
      organization_id: user.organizationId,
      payment_type: PaymentType.PETTY_CASH_TOPUP,
    },
    include,
  });
  if (!record) return null;
  const snapshot = readSnapshot(record);
  const document = snapshot.supportingDocument;
  if (
    !document ||
    !(
      record.submitted_by_id === user.userId ||
      snapshot.managerApproverId === user.userId ||
      snapshot.managerApproverIds?.includes(user.userId) ||
      snapshot.directorApproverId === user.userId ||
      snapshot.financeReviewerId === user.userId ||
      user.roles.includes("FINANCE_ADMIN")
    )
  )
    return null;

  const stored = await prisma.document.findFirst({
    where: {
      id: document.id,
      organization_id: user.organizationId,
      storage_bucket: "local-private",
      evidence: {
        some: { submission_id: id, evidence_type_code: "SUPPORTING_DOC" },
      },
    },
    select: { storage_key: true },
  });
  return stored
    ? {
        ...document,
        bytes: await readPettyCashSupportingFile(stored.storage_key),
      }
    : null;
}

export async function approvePettyCashByManagerInDatabase(
  id: string,
  managerId: string,
) {
  return prisma.$transaction(async (tx) => {
    const record = await getLockedPettyCash(tx, id),
      snapshot = readSnapshot(record);
    if (!pettyCashWorkflow(snapshot).managerApprovalEnabled)
      throw Error(
        "Manager approval is off for this saved request; notified for information only.",
      );
    if (record.current_state_code !== "PENDING_MANAGER_APPROVAL")
      throw Error("This request is not awaiting Manager approval.");
    assertPettyCashDifferentActor(record.submitted_by_id, managerId, "Manager");
    await requirePettyCashManager(tx, record.organization_id, managerId);
    const step = record.approval_steps.find(
      (step) =>
        step.required_role === OrgRole.MANAGER &&
        step.assigned_user_id === managerId &&
        step.status_code === "ACTIVE",
    );
    if (!step || step.decision)
      throw Error(
        "This Manager approval is not assigned or has already been recorded.",
      );
    await tx.approvalStep.update({
      where: { id: step.id },
      data: {
        status_code: "COMPLETE",
        decision: {
          create: { decision_code: "APPROVED", decided_by_user_id: managerId },
        },
      },
    });
    const remaining = record.approval_steps.filter(
      (item) =>
        item.required_role === OrgRole.MANAGER &&
        item.id !== step.id &&
        item.status_code !== "COMPLETE",
    );
    const nextState = remaining.length
      ? "PENDING_MANAGER_APPROVAL"
      : "PENDING_DIRECTOR_APPROVAL";
    if (!remaining.length)
      await tx.approvalStep.updateMany({
        where: {
          submission_id: record.id,
          required_role: OrgRole.DIRECTOR,
          status_code: "PENDING",
        },
        data: { status_code: "ACTIVE" },
      });
    const updated = await tx.submission.update({
      where: { id: record.id },
      data: {
        current_state_code: nextState,
        current_assignee_id:
          remaining[0]?.assigned_user_id ?? snapshot.directorApproverId,
        current_state_group: StateGroup.IN_REVIEW,
        transitions: {
          create: {
            from_state_code: record.current_state_code,
            to_state_code: nextState,
            action_code: "APPROVE_BY_MANAGER",
            actor_type: ActorType.INTERNAL_USER,
            actor_user_id: managerId,
          },
        },
      },
      include,
    });
    await tx.auditEvent.create({
      data: {
        organization_id: record.organization_id,
        submission_id: record.id,
        event_type: "petty_cash.manager_approved",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: managerId,
        payload_json: { remainingManagers: remaining.length },
      },
    });
    if (!remaining.length)
      await pettyCashNotice(
        tx,
        updated,
        snapshot.directorApproverId,
        managerId,
        "manager_approved",
        "Petty Cash requires Director approval",
        "All assigned Managers have approved this request.",
      );
    return mapPettyCash(updated);
  });
}
export async function approvePettyCashByDirectorInDatabase(
  id: string,
  directorId: string,
) {
  return prisma.$transaction(async (tx) => {
    const record = await getLockedPettyCash(tx, id),
      snapshot = readSnapshot(record);
    if (
      record.current_state_code !== "PENDING_DIRECTOR_APPROVAL" ||
      snapshot.directorApproverId !== directorId
    )
      throw Error("This request is not awaiting this Director's approval.");
    assertPettyCashDifferentActor(
      record.submitted_by_id,
      directorId,
      "Director",
    );
    await requireRole(tx, record.organization_id, directorId, OrgRole.DIRECTOR);
    if (
      pettyCashWorkflow(snapshot).managerApprovalEnabled &&
      record.approval_steps.some(
        (step) =>
          step.required_role === OrgRole.MANAGER &&
          step.status_code !== "COMPLETE",
      )
    )
      throw Error("All assigned Managers must approve first.");
    const step = record.approval_steps.find(
      (step) =>
        step.required_role === OrgRole.DIRECTOR &&
        step.assigned_user_id === directorId &&
        step.status_code !== "COMPLETE",
    );
    if (!step || step.decision)
      throw Error("The Director approval was already recorded or is missing.");
    await tx.approvalStep.update({
      where: { id: step.id },
      data: {
        status_code: "COMPLETE",
        decision: {
          create: { decision_code: "APPROVED", decided_by_user_id: directorId },
        },
      },
    });
    const financeId = await activeFinanceUser(
      tx,
      record.organization_id,
      record.submitted_by_id,
    );
    const updated = await tx.submission.update({
      where: { id: record.id },
      data: {
        current_state_code: "PENDING_FINANCE_PAYMENT",
        current_state_group: StateGroup.PENDING_VERIFICATION,
        current_assignee_id: financeId,
        transitions: {
          create: {
            from_state_code: record.current_state_code,
            to_state_code: "PENDING_FINANCE_PAYMENT",
            action_code: "APPROVE_BY_DIRECTOR",
            actor_type: ActorType.INTERNAL_USER,
            actor_user_id: directorId,
          },
        },
      },
      include,
    });
    for (const managerId of snapshot.managerApproverIds ?? [
      snapshot.managerApproverId,
    ])
      await pettyCashNotice(
        tx,
        updated,
        managerId,
        directorId,
        "director_approved",
        "Petty Cash approved by Director",
        "The Director approved this request. Finance processing follows.",
      );
    await pettyCashNotice(
      tx,
      updated,
      financeId,
      directorId,
      "finance",
      "Petty Cash ready for Finance",
      "Verify and process payment for the approved request.",
    );
    return mapPettyCash(updated);
  });
}

export async function reviewPettyCashByFinancePeerInDatabase(
  id: string,
  reviewerId: string,
) {
  return prisma.$transaction(async (tx) => {
    const record = await getStored(tx, id);
    const snapshot = readSnapshot(record);
    if (snapshot.workflow)
      throw Error(
        "New Petty Cash requests require the saved Manager/Director workflow, not a peer preview.",
      );
    if (
      snapshot.requesterRole !== "finance" ||
      snapshot.financeReviewerRole !== "finance"
    ) {
      throw new Error("This request does not require a Finance peer review.");
    }
    if (snapshot.requesterId === reviewerId) {
      throw new Error(
        "A Finance requester cannot review their own Petty Cash request.",
      );
    }
    if (snapshot.financeReviewerId !== reviewerId) {
      throw new Error(
        "This Petty Cash request is assigned to another reviewer.",
      );
    }
    if (
      record.transitions.some(
        (item) => item.action_code === "REVIEW_FINANCE_REQUEST",
      )
    )
      throw new Error("The independent preview has already been recorded.");
    if (record.current_state_code === "RETURNED_TO_STAFF")
      throw new Error(
        "A returned request is not available for independent preview.",
      );
    await requireRole(
      tx,
      record.organization_id,
      reviewerId,
      OrgRole.FINANCE_ADMIN,
    );
    const reviewStep = record.approval_steps.find(
      (step) =>
        step.required_role === OrgRole.FINANCE_ADMIN &&
        step.assigned_user_id === reviewerId &&
        step.status_code !== "COMPLETE",
    );
    if (!reviewStep) throw new Error("The Finance preview step is missing.");
    await tx.approvalStep.update({
      where: { id: reviewStep.id },
      data: {
        status_code: "COMPLETE",
        decision: {
          create: { decision_code: "APPROVED", decided_by_user_id: reviewerId },
        },
      },
    });
    const legacyState = record.current_state_code === "PENDING_FINANCE_REVIEW";
    return mapPettyCash(
      await tx.submission.update({
        where: { id: record.id },
        data: {
          current_state_code: legacyState
            ? "PENDING_FINANCE_PAYMENT"
            : record.current_state_code,
          current_state_group: legacyState
            ? StateGroup.PENDING_VERIFICATION
            : record.current_state_group,
          current_assignee_id: legacyState
            ? snapshot.requesterId
            : record.current_assignee_id,
          transitions: {
            create: {
              from_state_code: record.current_state_code,
              to_state_code: legacyState
                ? "PENDING_FINANCE_PAYMENT"
                : record.current_state_code,
              action_code: "REVIEW_FINANCE_REQUEST",
              actor_type: ActorType.INTERNAL_USER,
              actor_user_id: reviewerId,
            },
          },
        },
        include,
      }),
    );
  });
}

async function returnToStaff(
  id: string,
  actorId: string,
  reason: string,
  role: OrgRole,
) {
  if (reason.trim().length < 5)
    throw Error("Enter a rejection reason of at least five characters.");
  return prisma.$transaction(async (tx) => {
    const record = await getLockedPettyCash(tx, id),
      snapshot = readSnapshot(record);
    assertPettyCashDifferentActor(record.submitted_by_id, actorId, role);
    if (role === OrgRole.MANAGER) {
      if (
        !pettyCashWorkflow(snapshot).managerApprovalEnabled ||
        record.current_state_code !== "PENDING_MANAGER_APPROVAL" ||
        !record.approval_steps.some(
          (step) =>
            step.required_role === OrgRole.MANAGER &&
            step.assigned_user_id === actorId &&
            step.status_code === "ACTIVE",
        )
      )
        throw Error("This Manager rejection is not available.");
      await requirePettyCashManager(tx, record.organization_id, actorId);
    } else {
      await requireRole(tx, record.organization_id, actorId, role);
      if (
        role === OrgRole.DIRECTOR &&
        (record.current_state_code !== "PENDING_DIRECTOR_APPROVAL" ||
          snapshot.directorApproverId !== actorId)
      )
        throw Error("This request is assigned to another Director.");
      if (
        role === OrgRole.FINANCE_ADMIN &&
        !["PENDING_FINANCE_REVIEW", "PENDING_FINANCE_PAYMENT"].includes(
          record.current_state_code,
        )
      )
        throw Error(
          "Only an unpaid request can be rejected. Use reconciliation corrections after release.",
        );
    }
    const step = record.approval_steps.find(
      (step) =>
        step.required_role === role &&
        step.assigned_user_id === actorId &&
        step.status_code === "ACTIVE",
    );
    if (step)
      await tx.approvalStep.update({
        where: { id: step.id },
        data: {
          status_code: "COMPLETE",
          decision: {
            create: {
              decision_code: "REJECTED",
              decided_by_user_id: actorId,
              reason_text: reason.trim(),
            },
          },
        },
      });
    const updated = await tx.submission.update({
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
            action_code:
              role === OrgRole.MANAGER
                ? "RETURN_BY_MANAGER"
                : role === OrgRole.DIRECTOR
                  ? "RETURN_BY_DIRECTOR"
                  : "RETURN_BY_FINANCE",
            actor_type: ActorType.INTERNAL_USER,
            actor_user_id: actorId,
            reason_text: reason.trim(),
          },
        },
      },
      include,
    });
    await tx.auditEvent.create({
      data: {
        organization_id: record.organization_id,
        submission_id: record.id,
        event_type: "petty_cash.rejected",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: actorId,
        payload_json: { reason: reason.trim(), role },
      },
    });
    await pettyCashNotice(
      tx,
      updated,
      record.submitted_by_id,
      actorId,
      "rejected",
      "Petty Cash rejected and closed",
      reason.trim() + " Submit a new request if payment is still needed.",
    );
    return mapPettyCash(updated);
  });
}

export const returnPettyCashByManagerInDatabase = (
  id: string,
  managerId: string,
  reason: string,
) => returnToStaff(id, managerId, reason, OrgRole.MANAGER);
export const returnPettyCashByDirectorInDatabase = (
  id: string,
  directorId: string,
  reason: string,
) => returnToStaff(id, directorId, reason, OrgRole.DIRECTOR);
export const returnPettyCashByFinanceInDatabase = (
  id: string,
  financeId: string,
  reason: string,
) => returnToStaff(id, financeId, reason, OrgRole.FINANCE_ADMIN);

export async function resubmitPettyCashInDatabase(
  id: string,
  input: CreatePettyCashInput,
): Promise<PettyCashRecord> {
  void id;
  void input;
  throw Error(
    "Rejected Petty Cash requests cannot be edited or resubmitted. Start a new request.",
  );
}

export async function decidePettyCashInBankInDatabase(
  id: string,
  directorId: string,
  decision: "APPROVED_IN_BANK" | "RETURN_TO_FINANCE",
  reason?: string,
) {
  return prisma.$transaction(async (tx) => {
    const record = await getStored(tx, id);
    assertPettyCashDifferentActor(
      record.submitted_by_id,
      directorId,
      "Director",
    );
    if (record.current_state_code !== "PAYMENT_PROCESSED")
      throw new Error(
        "Only a processed Petty Cash payment waiting for bank approval can be decided.",
      );
    if (readSnapshot(record).directorApproverId !== directorId)
      throw new Error(
        "Only the assigned Director can decide this bank payment.",
      );
    await requireRole(tx, record.organization_id, directorId, OrgRole.DIRECTOR);
    if (decision === "RETURN_TO_FINANCE" && (reason?.trim().length ?? 0) < 5)
      throw new Error("Enter a clear reason for returning payment to Finance.");
    const nextState =
      decision === "APPROVED_IN_BANK"
        ? "APPROVED_IN_BANK"
        : "PENDING_FINANCE_PAYMENT";
    const financeId = readVerification(record)?.by;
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
        current_state_group: StateGroup.IN_REVIEW,
        current_assignee_id: financeId ?? null,
      },
    });
    await tx.auditEvent.create({
      data: {
        organization_id: record.organization_id,
        submission_id: record.id,
        event_type: `petty_cash.${decision.toLowerCase()}`,
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: directorId,
        payload_json: { reason: reason?.trim() ?? null },
      },
    });
    return mapPettyCash(await getStored(tx, record.id));
  });
}

/** Validate uploaded evidence independently of caller-declared metadata. */
function pettyCashEvidenceBytes(value: unknown, label: string) {
  const invalid = () =>
    new Error(`${label}: upload a valid PDF, PNG or JPEG (maximum 2.5 MB).`);
  if (typeof value !== "string") throw invalid();
  const match =
    /^data:(application\/pdf|image\/png|image\/jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(
      value,
    );
  if (!match) throw invalid();
  const encoded = match[2],
    maxBytes = 2.5 * 1024 * 1024;
  if (encoded.length > 4 * Math.ceil(maxBytes / 3) || encoded.length % 4 !== 0)
    throw invalid();
  const bytes = Buffer.from(encoded, "base64");
  if (
    !bytes.length ||
    bytes.length > maxBytes ||
    bytes.toString("base64") !== encoded
  )
    throw invalid();
  const valid =
    match[1] === "application/pdf"
      ? bytes.subarray(0, 5).toString("ascii") === "%PDF-" &&
        bytes.subarray(-1024).includes(Buffer.from("%%EOF"))
      : match[1] === "image/png"
        ? bytes
            .subarray(0, 8)
            .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
          bytes.subarray(-8, -4).toString("ascii") === "IEND"
        : bytes[0] === 255 &&
          bytes[1] === 216 &&
          bytes[2] === 255 &&
          bytes[bytes.length - 2] === 255 &&
          bytes[bytes.length - 1] === 217;
  if (!valid) throw invalid();
  return { mimeType: match[1], size: bytes.length };
}
function assertPettyCashPaymentProof(
  value: unknown,
  allowStoredHttpsLink = false,
) {
  if (
    allowStoredHttpsLink &&
    typeof value === "string" &&
    value.trim().startsWith("https://")
  ) {
    try {
      const url = new URL(value.trim());
      if (url.protocol === "https:" && !url.username && !url.password) return;
    } catch {
      /* Reject malformed legacy links below. */
    }
    throw new Error("The stored payment proof link is invalid.");
  }
  pettyCashEvidenceBytes(value, "Payment transaction proof");
}
function assertPettyCashReceipt(
  value: PettyCashReconciliationReceipt | undefined,
  label: string,
) {
  if (
    !value ||
    typeof value.id !== "string" ||
    !value.id.trim() ||
    typeof value.fileName !== "string" ||
    !value.fileName.trim()
  )
    throw new Error(`${label}: attach a valid receipt file.`);
  const actual = pettyCashEvidenceBytes(value.dataUrl, label);
  const extension =
    actual.mimeType === "application/pdf"
      ? /\.pdf$/i
      : actual.mimeType === "image/png"
        ? /\.png$/i
        : /\.jpe?g$/i;
  if (
    actual.mimeType !== value.mimeType ||
    actual.size !== value.size ||
    !extension.test(value.fileName)
  )
    throw new Error(
      `${label}: the file type, size or filename does not match its contents.`,
    );
}
function assertPettyCashDate(value: unknown, label: string) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw new Error(`${label}: enter a valid date.`);
  const date = new Date(`${value}T12:00:00Z`);
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  )
    throw new Error(`${label}: enter a valid date.`);
}
/** Reused at submit and before final ledger writes, including for older records. */
function assertPettyCashReconciliation(
  record: StoredPettyCash,
  input: PettyCashReconciliationInput,
) {
  if (!input || input.requesterId !== record.submitted_by_id)
    throw new Error("Only the requester can submit this reconciliation.");
  const actualSpent = input.actualSpent,
    returnedBalance = input.returnedBalance,
    releasedAmount = Number(record.total_amount);
  if (
    typeof actualSpent !== "number" ||
    !Number.isFinite(actualSpent) ||
    actualSpent < 0 ||
    !Number.isFinite(releasedAmount) ||
    releasedAmount <= 0
  )
    throw new Error("Enter a valid actual spending amount.");
  if (
    typeof returnedBalance !== "number" ||
    !Number.isFinite(returnedBalance) ||
    returnedBalance < 0
  )
    throw new Error("Enter a valid returned balance.");
  if (actualSpent > releasedAmount)
    throw new Error(
      "Actual spending cannot exceed the amount released by Finance. Submit any excess through the appropriate Claim process.",
    );
  if (
    !Array.isArray(input.receipts) ||
    !input.receipts.length ||
    input.receipts.length > 5
  )
    throw new Error("Upload between 1 and 5 purchase receipts.");
  input.receipts.forEach((receipt, index) =>
    assertPettyCashReceipt(receipt, `Purchase receipt ${index + 1}`),
  );
  const calculatedBalance = Number((releasedAmount - actualSpent).toFixed(2));
  if (Math.abs(returnedBalance - calculatedBalance) > 0.009)
    throw new Error(
      `The returned balance must equal RM${calculatedBalance.toFixed(2)}.`,
    );
  if (calculatedBalance > 0) {
    assertPettyCashDate(input.balanceReturnDate, "Balance return date");
    if (!input.balanceReturnReference?.trim())
      throw new Error("Record the bank reference for the unused balance.");
    assertPettyCashReceipt(input.balanceReturnProof, "Balance return proof");
  } else {
    if ((input.noBalanceRemark?.trim().length ?? 0) < 3)
      throw new Error(
        "Confirm that no balance remains and provide a short declaration.",
      );
    if (input.balanceReturnProof)
      assertPettyCashReceipt(input.balanceReturnProof, "Balance return proof");
    if (input.balanceReturnDate)
      assertPettyCashDate(input.balanceReturnDate, "Balance return date");
  }
  return { actualSpent, returnedBalance, calculatedBalance };
}

export async function verifyPettyCashByFinanceInDatabase(
  id: string,
  input: PettyCashFinanceInput,
) {
  if (!input.paymentDate || !input.paymentReference.trim()) {
    throw new Error("Complete the payment date and reference.");
  }
  assertPettyCashDate(input.paymentDate, "Payment date");
  return bankTransaction(async (tx) => {
    await assertBankReservation(tx, id);
    const record = await getStored(tx, id);
    assertPettyCashDifferentActor(
      record.submitted_by_id,
      input.financeId,
      "Finance",
    );
    await requireRole(
      tx,
      record.organization_id,
      input.financeId,
      OrgRole.FINANCE_ADMIN,
    );
    if (
      !["PENDING_FINANCE_PAYMENT", "APPROVED_IN_BANK"].includes(
        record.current_state_code,
      )
    ) {
      throw new Error(
        "This Petty Cash request is not ready for this Finance action.",
      );
    }
    const previous = readVerification(record);
    const uploadingProof = record.current_state_code === "APPROVED_IN_BANK";
    if (uploadingProof && !input.paymentProofLink?.trim()) {
      throw new Error(
        "Upload the Finance payment transaction proof before continuing.",
      );
    }
    if (uploadingProof)
      assertPettyCashPaymentProof(input.paymentProofLink?.trim());
    const nextState = uploadingProof
      ? "TRANSACTION_PROOF_UPLOADED"
      : "PAYMENT_PROCESSED";
    return mapPettyCash(
      await tx.submission.update({
        where: { id: record.id },
        data: {
          current_state_code: nextState,
          current_state_group: StateGroup.IN_REVIEW,
          current_assignee_id: input.financeId,
          transitions: {
            create: {
              from_state_code: record.current_state_code,
              to_state_code: nextState,
              action_code: "VERIFY_BY_FINANCE",
              actor_type: ActorType.INTERNAL_USER,
              actor_user_id: input.financeId,
              metadata_json: {
                paymentDate: input.paymentDate || previous?.paymentDate,
                paymentReference:
                  input.paymentReference.trim() || previous?.paymentReference,
                paymentProofLink:
                  input.paymentProofLink?.trim() ||
                  previous?.paymentProofLink ||
                  null,
                notes: input.notes?.trim(),
              },
            },
          },
        },
        include,
      }),
    );
  });
}

async function ensureMonthlyAllocation(
  tx: Prisma.TransactionClient,
  floatId: string,
  financeId: string,
  month: string,
) {
  const range = monthRange(month);
  if (!range) throw new Error("A valid payment month is required.");
  const description = `Monthly allocation ${month}`;
  const existing = await tx.pettyCashEntry.findFirst({
    where: {
      float_id: floatId,
      entry_type: PettyCashEntryType.TOPUP,
      description,
      created_at: range,
    },
  });
  if (!existing) {
    await tx.pettyCashEntry.create({
      data: {
        float_id: floatId,
        entry_type: PettyCashEntryType.TOPUP,
        amount: new Prisma.Decimal(PETTY_CASH_MONTHLY_ALLOCATION),
        description,
        recorded_by_id: financeId,
        created_at: new Date(`${month}-01T00:00:00.000Z`),
      },
    });
  }
  const ledgerEntries = await tx.pettyCashEntry.findMany({
    where: { float_id: floatId },
    select: { entry_type: true, amount: true },
  });
  const currentBalance = ledgerEntries.reduce((balance, entry) => {
    const amount = Number(entry.amount);
    return entry.entry_type === PettyCashEntryType.TOPUP
      ? balance + amount
      : balance - amount;
  }, 0);
  await tx.pettyCashFloat.update({
    where: { id: floatId },
    data: { current_balance: new Prisma.Decimal(currentBalance.toFixed(2)) },
  });
}

export async function markPettyCashPaidInDatabase(
  id: string,
  financeId: string,
) {
  return prisma.$transaction(async (tx) => {
    const record = await getStored(tx, id);
    assertPettyCashDifferentActor(record.submitted_by_id, financeId, "Finance");
    await requireRole(
      tx,
      record.organization_id,
      financeId,
      OrgRole.FINANCE_ADMIN,
    );
    if (!record.petty_cash_detail)
      throw new Error("Petty Cash fund information is missing.");
    if (record.current_state_code === "PENDING_RECONCILIATION")
      return mapPettyCash(record);
    if (record.current_state_code !== "TRANSACTION_PROOF_UPLOADED") {
      throw new Error(
        "Finance must upload the payment transaction proof before releasing the funds.",
      );
    }
    const verification = readVerification(record);
    if (
      !verification?.paymentDate ||
      !verification.paymentReference ||
      !verification.paymentProofLink
    ) {
      throw new Error("The verified payment information is incomplete.");
    }
    assertPettyCashDate(verification.paymentDate, "Stored payment date");
    assertPettyCashPaymentProof(verification.paymentProofLink, true);

    await tx.$queryRaw(Prisma.sql`
      SELECT id FROM petty_cash_floats
      WHERE id = ${record.petty_cash_detail.petty_cash_float_id}
      FOR UPDATE
    `);
    const duplicate = await tx.pettyCashEntry.findFirst({
      where: {
        float_id: record.petty_cash_detail.petty_cash_float_id,
        entry_type: PettyCashEntryType.DISBURSEMENT,
        topup_submission_id: record.id,
      },
    });
    if (duplicate) {
      return mapPettyCash(
        await tx.submission.update({
          where: { id: record.id },
          data: {
            current_state_code: "PENDING_RECONCILIATION",
            current_state_group: StateGroup.IN_REVIEW,
            current_assignee_id: record.submitted_by_id,
            closed_at: null,
          },
          include,
        }),
      );
    }

    const paymentMonth = verification.paymentDate.slice(0, 7);
    await ensureMonthlyAllocation(
      tx,
      record.petty_cash_detail.petty_cash_float_id,
      financeId,
      paymentMonth,
    );
    const float = await tx.pettyCashFloat.findUniqueOrThrow({
      where: { id: record.petty_cash_detail.petty_cash_float_id },
    });
    const amount = Number(record.total_amount);
    if (Number(float.current_balance) < amount) {
      throw new Error(
        `Insufficient Petty Cash balance. Available: RM${Number(float.current_balance).toFixed(2)}.`,
      );
    }
    await tx.pettyCashEntry.create({
      data: {
        float_id: float.id,
        entry_type: PettyCashEntryType.DISBURSEMENT,
        amount: new Prisma.Decimal(amount.toFixed(2)),
        description: verification.notes?.trim() ?? "",
        recorded_by_id: financeId,
        receipt_url: verification.paymentProofLink,
        topup_submission_id: record.id,
        created_at: new Date(`${verification.paymentDate}T12:00:00.000Z`),
      },
    });
    await tx.pettyCashFloat.update({
      where: { id: float.id },
      data: {
        current_balance: { decrement: new Prisma.Decimal(amount.toFixed(2)) },
      },
    });
    return mapPettyCash(
      await tx.submission.update({
        where: { id: record.id },
        data: {
          current_state_code: "PENDING_RECONCILIATION",
          current_state_group: StateGroup.IN_REVIEW,
          current_assignee_id: record.submitted_by_id,
          closed_at: null,
          transitions: {
            create: {
              from_state_code: record.current_state_code,
              to_state_code: "PENDING_RECONCILIATION",
              action_code: "MARK_PAID",
              actor_type: ActorType.INTERNAL_USER,
              actor_user_id: financeId,
              metadata_json: { paymentMonth, amount, floatId: float.id },
            },
          },
        },
        include,
      }),
    );
  });
}

export async function submitPettyCashReconciliationInDatabase(
  id: string,
  input: PettyCashReconciliationInput,
) {
  return prisma.$transaction(async (tx) => {
    const record = await getStored(tx, id);
    if (record.submitted_by_id !== input.requesterId)
      throw new Error("Only the requester can submit this reconciliation.");
    if (record.current_state_code !== "PENDING_RECONCILIATION")
      throw new Error(
        "This Petty Cash request is not waiting for reconciliation.",
      );
    const { actualSpent, returnedBalance, calculatedBalance } =
      assertPettyCashReconciliation(record, input);
    const reconciliation = {
      ...input,
      actualSpent,
      returnedBalance,
      calculatedBalance,
    };
    const financeId = await activeFinanceUser(
      tx,
      record.organization_id,
      record.submitted_by_id,
    );
    return mapPettyCash(
      await tx.submission.update({
        where: { id: record.id },
        data: {
          current_state_code: "PENDING_FINANCE_RECONCILIATION",
          current_state_group: StateGroup.PENDING_VERIFICATION,
          current_assignee_id: financeId,
          transitions: {
            create: {
              from_state_code: record.current_state_code,
              to_state_code: "PENDING_FINANCE_RECONCILIATION",
              action_code: "SUBMIT_RECONCILIATION",
              actor_type: ActorType.INTERNAL_USER,
              actor_user_id: input.requesterId,
              metadata_json: {
                reconciliation,
              } as unknown as Prisma.InputJsonValue,
            },
          },
        },
        include,
      }),
    );
  });
}

export async function verifyPettyCashReconciliationInDatabase(
  id: string,
  financeId: string,
) {
  return prisma.$transaction(async (tx) => {
    const record = await getStored(tx, id);
    assertPettyCashDifferentActor(record.submitted_by_id, financeId, "Finance");
    await requireRole(
      tx,
      record.organization_id,
      financeId,
      OrgRole.FINANCE_ADMIN,
    );
    if (!record.petty_cash_detail)
      throw new Error("Petty Cash fund information is missing.");
    if (record.current_state_code !== "PENDING_FINANCE_RECONCILIATION")
      throw new Error(
        "This request is not waiting for Finance reconciliation.",
      );
    const reconciliation = readReconciliation(record);
    if (!reconciliation)
      throw new Error("The Staff reconciliation information is missing.");
    const verification = readVerification(record);
    if (!verification?.paymentReference?.trim())
      throw new Error("The original payment reference is missing.");
    assertPettyCashDate(verification.paymentDate, "Stored payment date");
    assertPettyCashPaymentProof(verification.paymentProofLink, true);
    const checked = assertPettyCashReconciliation(record, reconciliation);
    if (
      typeof reconciliation.calculatedBalance !== "number" ||
      reconciliation.calculatedBalance !== checked.calculatedBalance
    )
      throw new Error(
        "The saved returned balance does not match actual spending. Return the reconciliation for correction.",
      );
    if (checked.calculatedBalance > 0) {
      await tx.$queryRaw(
        Prisma.sql`SELECT id FROM petty_cash_floats WHERE id = ${record.petty_cash_detail.petty_cash_float_id} FOR UPDATE`,
      );
      const existing = await tx.pettyCashEntry.findFirst({
        where: {
          float_id: record.petty_cash_detail.petty_cash_float_id,
          entry_type: PettyCashEntryType.TOPUP,
          topup_submission_id: record.id,
        },
      });
      if (!existing) {
        await tx.pettyCashEntry.create({
          data: {
            float_id: record.petty_cash_detail.petty_cash_float_id,
            entry_type: PettyCashEntryType.TOPUP,
            amount: new Prisma.Decimal(checked.calculatedBalance.toFixed(2)),
            description: `Unused balance returned for ${record.submission_number}`,
            recorded_by_id: financeId,
            receipt_url: reconciliation.balanceReturnProof?.dataUrl,
            topup_submission_id: record.id,
            created_at: new Date(
              `${reconciliation.balanceReturnDate}T12:00:00.000Z`,
            ),
          },
        });
        await tx.pettyCashFloat.update({
          where: { id: record.petty_cash_detail.petty_cash_float_id },
          data: {
            current_balance: {
              increment: new Prisma.Decimal(
                checked.calculatedBalance.toFixed(2),
              ),
            },
          },
        });
      }
    }
    return mapPettyCash(
      await tx.submission.update({
        where: { id: record.id },
        data: {
          current_state_code: "RECONCILED",
          current_state_group: StateGroup.COMPLETE,
          current_assignee_id: null,
          closed_at: new Date(),
          transitions: {
            create: {
              from_state_code: record.current_state_code,
              to_state_code: "RECONCILED",
              action_code: "VERIFY_RECONCILIATION",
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

export async function returnPettyCashReconciliationInDatabase(
  id: string,
  financeId: string,
  reason: string,
) {
  if (reason.trim().length < 3)
    throw new Error(
      "Enter correction remarks before returning the reconciliation.",
    );
  return prisma.$transaction(async (tx) => {
    const record = await getStored(tx, id);
    assertPettyCashDifferentActor(record.submitted_by_id, financeId, "Finance");
    await requireRole(
      tx,
      record.organization_id,
      financeId,
      OrgRole.FINANCE_ADMIN,
    );
    if (record.current_state_code !== "PENDING_FINANCE_RECONCILIATION")
      throw new Error(
        "This request is not waiting for Finance reconciliation.",
      );
    return mapPettyCash(
      await tx.submission.update({
        where: { id: record.id },
        data: {
          current_state_code: "PENDING_RECONCILIATION",
          current_state_group: StateGroup.IN_REVIEW,
          current_assignee_id: record.submitted_by_id,
          transitions: {
            create: {
              from_state_code: record.current_state_code,
              to_state_code: "PENDING_RECONCILIATION",
              action_code: "RETURN_RECONCILIATION",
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

// Requester-safe read: no ledger transactions or other employees' requests.
export async function getPettyCashAvailabilityInDatabase(
  organizationId: string,
  location: PettyCashLocation,
  userId: string,
) {
  return prisma.$transaction(async (tx) => {
    await requireActiveMembership(tx, organizationId, userId);
    const float = await tx.pettyCashFloat.findFirst({
      where: {
        organization_id: organizationId,
        name: FLOAT_NAMES[location],
        is_active: true,
      },
    });
    const balance = Number(float?.current_balance ?? 0);
    if (!Number.isFinite(balance))
      throw Error(
        "The office balance could not be read. Ask Finance to check the fund.",
      );
    const ceiling = Number(
      float?.ceiling_amount ?? PETTY_CASH_MONTHLY_ALLOCATION,
    );
    return {
      location,
      balance: Math.max(0, balance),
      allocation:
        Number.isFinite(ceiling) && ceiling > 0
          ? ceiling
          : PETTY_CASH_MONTHLY_ALLOCATION,
    };
  });
}

export async function listPettyCashLedgerFromDatabase(input: {
  organizationId: string;
  month?: string;
  location?: PettyCashLocation;
}): Promise<PettyCashLedgerSummary[]> {
  const allMonths = !input.month || input.month === "ALL";
  const range = allMonths ? undefined : monthRange(input.month);
  if (!allMonths && !range) throw new Error("Select a valid ledger month.");
  const locations = input.location
    ? [input.location]
    : (["PENANG", "KUALA_LUMPUR"] as const);

  return Promise.all(
    locations.map(async (location) => {
      const float = await prisma.pettyCashFloat.findFirst({
        where: {
          organization_id: input.organizationId,
          name: FLOAT_NAMES[location],
          is_active: true,
        },
      });
      const entries = float
        ? await prisma.pettyCashEntry.findMany({
            where: {
              float_id: float.id,
              ...(range ? { created_at: range } : {}),
            },
            include: { project: { select: { code: true } } },
            orderBy: [{ created_at: "asc" }, { id: "asc" }],
          })
        : [];
      const previousEntries =
        float && range
          ? await prisma.pettyCashEntry.findMany({
              where: { float_id: float.id, created_at: { lt: range.gte } },
              select: { entry_type: true, amount: true },
            })
          : [];
      const sourceIds = entries.flatMap((entry) =>
        entry.topup_submission_id ? [entry.topup_submission_id] : [],
      );
      const submissions = sourceIds.length
        ? await prisma.submission.findMany({
            where: { id: { in: sourceIds } },
            include,
          })
        : [];
      const submissionById = new Map(
        submissions.map((record) => [record.id, record]),
      );
      const openingBalance = previousEntries.reduce((value, entry) => {
        const amount = Number(entry.amount);
        return entry.entry_type === PettyCashEntryType.TOPUP
          ? value + amount
          : value - amount;
      }, 0);
      let balance = openingBalance;
      const transactions: PettyCashLedgerTransaction[] = [];
      if (openingBalance !== 0) {
        transactions.push({
          id: `carry-forward-${location}-${input.month}`,
          date: `${input.month}-01`,
          name: "Balance brought forward",
          location,
          moneyIn: Math.max(openingBalance, 0),
          moneyOut: Math.max(-openingBalance, 0),
          balance,
          notes: `Closing balance carried forward from the previous month`,
          status: "Completed",
          kind: "OPENING",
        });
      }
      const hasOpening = entries.some(
        (entry) =>
          entry.entry_type === PettyCashEntryType.TOPUP &&
          entry.description.startsWith("Monthly allocation"),
      );
      // The all-history view contains recorded movements only. Never invent a
      // current-month allocation or repeat brought-forward rows in this view.
      if (!allMonths && !hasOpening) {
        balance += PETTY_CASH_MONTHLY_ALLOCATION;
        transactions.push({
          id: `opening-${location}-${input.month}`,
          date: `${input.month}-01`,
          name: "Monthly allocation",
          location,
          moneyIn: PETTY_CASH_MONTHLY_ALLOCATION,
          moneyOut: 0,
          balance,
          notes: `${location === "PENANG" ? "Penang" : "Kuala Lumpur"} monthly Petty Cash allocation`,
          status: "Completed",
          kind: "TOPUP",
        });
      }
      for (const entry of entries) {
        const amount = Number(entry.amount);
        const moneyIn =
          entry.entry_type === PettyCashEntryType.TOPUP ? amount : 0;
        const moneyOut =
          entry.entry_type === PettyCashEntryType.DISBURSEMENT ? amount : 0;
        balance += moneyIn - moneyOut;
        const source = entry.topup_submission_id
          ? submissionById.get(entry.topup_submission_id)
          : undefined;
        let sourceProjects: string[] = [];
        if (source) {
          try {
            sourceProjects = readSnapshot(source).lines.map(
              (line) => line.division,
            );
          } catch {
            /* Legacy entries without a snapshot retain their stored project. */
          }
        }
        transactions.push({
          id: entry.id,
          date: new Date(entry.created_at.getTime() + 8 * 3600000)
            .toISOString()
            .slice(0, 10),
          occurredAt: entry.created_at.toISOString(),
          name:
            source?.submitted_by.name ??
            (moneyIn ? "Monthly allocation" : "Finance"),
          location,
          moneyIn,
          moneyOut,
          balance,
          proofLink: entry.receipt_url ?? undefined,
          notes: entry.description,
          requestId: source?.id,
          requestNumber: source?.submission_number ?? undefined,
          projectNames: [
            ...new Set(
              [entry.project?.code, ...sourceProjects]
                .map((value) => value?.trim())
                .filter((value): value is string => Boolean(value)),
            ),
          ],
          kind: moneyIn ? "TOPUP" : "PAYMENT",
          status:
            moneyIn || source?.current_state_code === "RECONCILED"
              ? "Completed"
              : source?.current_state_code === "PENDING_FINANCE_RECONCILIATION"
                ? "Pending review"
                : "Recorded",
        });
      }
      const moneyIn = transactions
        .filter((item) => item.kind !== "OPENING")
        .reduce((sum, item) => sum + item.moneyIn, 0);
      const moneyOut = transactions.reduce(
        (sum, item) => sum + item.moneyOut,
        0,
      );
      const pending = float
        ? await prisma.submission.aggregate({
            where: {
              organization_id: input.organizationId,
              ...(range ? { created_at: range } : {}),
              payment_type: PaymentType.PETTY_CASH_TOPUP,
              current_state_code: {
                in: [
                  "PENDING_FINANCE_REVIEW",
                  "PENDING_FINANCE_RECONCILIATION",
                ],
              },
              petty_cash_detail: { petty_cash_float_id: float.id },
            },
            _sum: { total_amount: true },
          })
        : null;
      return {
        location,
        month: input.month ?? "ALL",
        allocation: PETTY_CASH_MONTHLY_ALLOCATION,
        openingBalance,
        moneyIn,
        moneyOut,
        balance,
        transactions,
        pendingVerification: Number(pending?._sum.total_amount ?? 0),
      };
    }),
  );
}

export async function addPettyCashTopupInDatabase(input: PettyCashTopupInput) {
  if (
    !Number.isFinite(input.amount) ||
    input.amount <= 0 ||
    input.amount > 9_999_999.99 ||
    Math.abs(input.amount * 100 - Math.round(input.amount * 100)) > 0.000001
  )
    throw new Error("Enter a positive amount with at most two decimal places.");
  if (!["PENANG", "KUALA_LUMPUR"].includes(input.location))
    throw new Error("Select a valid office.");
  const date = new Date(`${input.date}T12:00:00+08:00`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(input.date) ||
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== input.date ||
    input.date > new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10)
  )
    throw new Error("Choose a valid top-up date, today or earlier.");
  if (!/^[a-zA-Z0-9-]{16,80}$/.test(input.idempotencyKey))
    throw new Error("A valid top-up request key is required.");
  if (input.attachment) {
    const match =
      /^data:(application\/pdf|image\/png|image\/jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(
        input.attachment.dataUrl,
      );
    if (!match || input.attachment.dataUrl.length > 4_200_000)
      throw new Error("Attach a PDF, PNG or JPG up to 3 MB.");
    const bytes = Buffer.from(match[2], "base64");
    const valid =
      match[1] === "application/pdf"
        ? bytes.subarray(0, 5).toString() === "%PDF-"
        : match[1] === "image/png"
          ? bytes
              .subarray(0, 8)
              .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
          : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    if (!valid || bytes.length > 3 * 1024 * 1024)
      throw new Error(
        "The attachment content does not match its file type or size limit.",
      );
  }
  return prisma.$transaction(async (tx) => {
    await requireRole(
      tx,
      input.organizationId,
      input.financeId,
      OrgRole.FINANCE_ADMIN,
    );
    // Serialize first-time float creation as well as writes to existing floats.
    await tx.$executeRaw(
      Prisma.sql`SELECT pg_advisory_xact_lock(hashtext(${`${input.organizationId}:${input.location}`}))`,
    );
    const float = await getOrCreateFloat(
      tx,
      input.organizationId,
      input.location,
    );
    await tx.$queryRaw(
      Prisma.sql`SELECT id FROM petty_cash_floats WHERE id = ${float.id} FOR UPDATE`,
    );
    const id = `pc-topup-${input.idempotencyKey}`;
    const existing = await tx.pettyCashEntry.findUnique({ where: { id } });
    if (existing) {
      if (
        existing.float_id !== float.id ||
        Number(existing.amount) !== input.amount ||
        existing.recorded_by_id !== input.financeId ||
        existing.created_at.toISOString().slice(0, 10) !== input.date ||
        (existing.receipt_url ?? undefined) !== input.attachment?.dataUrl
      )
        throw new Error(
          "This request key was already used for another top-up.",
        );
      return { id };
    }
    await ensureMonthlyAllocation(
      tx,
      float.id,
      input.financeId,
      input.date.slice(0, 7),
    );
    await tx.pettyCashEntry.create({
      data: {
        id,
        float_id: float.id,
        entry_type: PettyCashEntryType.TOPUP,
        amount: new Prisma.Decimal(input.amount.toFixed(2)),
        description: "Petty cash top-up",
        recorded_by_id: input.financeId,
        receipt_url: input.attachment?.dataUrl,
        created_at: date,
      },
    });
    await tx.pettyCashFloat.update({
      where: { id: float.id },
      data: {
        current_balance: {
          increment: new Prisma.Decimal(input.amount.toFixed(2)),
        },
      },
    });
    await tx.auditEvent.create({
      data: {
        organization_id: input.organizationId,
        event_type: "petty_cash.topup",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: input.financeId,
        payload_json: {
          entryId: id,
          location: input.location,
          amount: input.amount,
          date: input.date,
          attachmentName: input.attachment?.name ?? null,
        },
      },
    });
    return { id };
  });
}
