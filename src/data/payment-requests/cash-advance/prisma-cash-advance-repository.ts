import { loadInvoiceSubprojects as loadCashAdvanceSubprojects } from "@/lib/administration/subproject-directory";
import { validateInvoiceSubproject as validateCashAdvanceSubproject } from "@/features/administration/subprojects";
import type { EstuarySessionUser } from "@/lib/auth/types";
import { readPaymentWorkflowSettings } from "@/data/administration/prisma-admin-repository";
import {
  bankTransaction,
  assertBankReservation,
} from "@/features/payment-request/finance-slack/finance-bank-reservation";
import {
  ActorType,
  PaymentType,
  Prisma,
  ReconOutcome,
  StateGroup,
} from "@prisma/client";

import { singleProgrammeManagerId } from "@/data/payment-requests/shared/programme-managers";
import { prisma } from "@/lib/db/prisma";
import { paymentVoucherProofDueAt } from "@/domain/payment-vouchers/payment-timing";
import {
  cashAdvanceReconciliationDueAt,
  cashAdvanceReconciliationExpenses,
  cashAdvanceWorkflow,
  assertCashAdvanceDifferentActor,
  canAcknowledgeCashAdvance,
  cashAdvanceBalance,
  cashAdvanceExpenseTotal,
  cashAdvanceOutcome,
  validateCashAdvanceRequest,
} from "@/domain/payment-requests/cash-advance/policy";
import { CASH_ADVANCE_ACCOUNT_TYPES } from "@/domain/payment-requests/cash-advance/types";
import type {
  CashAdvanceReconciliation,
  CashAdvanceReconciliationInput,
  CashAdvanceRecord,
  CashAdvanceRole,
  CashAdvanceDocument,
  CreateCashAdvanceInput,
} from "@/domain/payment-requests/cash-advance/types";

const include = {
  ca_detail: true,
  lines: {
    include: { project: true },
    orderBy: { line_number: "asc" as const },
  },
  transitions: { orderBy: { created_at: "asc" as const } },
  approval_steps: {
    include: { decision: true },
    orderBy: { step_number: "asc" as const },
  },
  evidence: {
    include: { document: true },
    orderBy: { created_at: "asc" as const },
  },
} satisfies Prisma.SubmissionInclude;

type StoredCashAdvance = Prisma.SubmissionGetPayload<{
  include: typeof include;
}>;
type Snapshot = CreateCashAdvanceInput & {
  projectSubproject?: CashAdvanceRecord["projectSubproject"];
  workflow?: CashAdvanceRecord["workflow"];
};

type ListScope = {
  role: CashAdvanceRole;
  userId: string;
  month?: string;
  includeAll?: boolean;
  approvalOnly?: boolean;
  organizationId?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function latestTransition(record: StoredCashAdvance, action: string) {
  return [...record.transitions]
    .reverse()
    .find((item) => item.action_code === action);
}

function readSnapshot(record: StoredCashAdvance) {
  const transition = [...record.transitions].reverse().find((item) => {
    if (item.action_code !== "CREATE" && item.action_code !== "RESUBMIT")
      return false;
    const metadata = item.metadata_json;
    return isRecord(metadata) && isRecord(metadata.snapshot);
  });
  const metadata = transition?.metadata_json;
  if (!isRecord(metadata) || !isRecord(metadata.snapshot)) {
    throw new Error("Cash Advance request details are incomplete.");
  }
  return metadata.snapshot as unknown as Snapshot;
}

function readReconciliation(
  record: StoredCashAdvance,
): CashAdvanceReconciliation | undefined {
  const transition = [...record.transitions]
    .reverse()
    .find((item) =>
      ["SUBMIT_RECONCILIATION", "SAVE_RECONCILIATION_DRAFT"].includes(
        item.action_code,
      ),
    );
  const metadata = transition?.metadata_json;
  if (!transition || !isRecord(metadata) || !isRecord(metadata.reconciliation))
    return undefined;
  return {
    ...(metadata.reconciliation as unknown as CashAdvanceReconciliationInput),
    totalSpent: Number(metadata.totalSpent ?? 0),
    balance: Number(metadata.balance ?? 0),
    outcome: String(
      metadata.outcome ?? "EXACT",
    ) as CashAdvanceReconciliation["outcome"],
    submittedAt: transition.created_at.toISOString(),
    isDraft: transition.action_code === "SAVE_RECONCILIATION_DRAFT",
  };
}

function signatureFrom(record: StoredCashAdvance, action: string) {
  const metadata = latestTransition(record, action)?.metadata_json;
  return isRecord(metadata) && typeof metadata.signatureKey === "string"
    ? metadata.signatureKey
    : undefined;
}

function currentManagerAcknowledgement(record: StoredCashAdvance) {
  const revision = record.transitions.findLastIndex((item) =>
    ["CREATE", "RESUBMIT"].includes(item.action_code),
  );
  return record.transitions
    .slice(Math.max(0, revision))
    .findLast((item) => item.action_code === "ACKNOWLEDGE_BY_MANAGER");
}

function mapCashAdvance(record: StoredCashAdvance): CashAdvanceRecord {
  if (!record.ca_detail)
    throw new Error(`Submission ${record.id} has no Cash Advance detail.`);
  const snapshot = readSnapshot(record);
  const managerApproval = latestTransition(record, "APPROVE_BY_MANAGER");
  const acknowledgement = currentManagerAcknowledgement(record);
  const acknowledgementMetadata = acknowledgement?.metadata_json;
  const directorApproval = latestTransition(record, "APPROVE_BY_DIRECTOR");
  const financePayment =
    latestTransition(record, "PAYMENT_PROCESSED") ??
    latestTransition(record, "PAY_BY_FINANCE");
  const proofUpload = latestTransition(record, "UPLOAD_TRANSACTION_PROOF");
  const proofMetadata = proofUpload?.metadata_json;
  const financePaymentMetadata = isRecord(financePayment?.metadata_json)
    ? financePayment.metadata_json
    : undefined;
  const completed = latestTransition(record, "COMPLETE");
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
  const returnedMetadata = returned?.metadata_json;
  const detail = record.ca_detail;
  const submittedAt = (
    record.transitions.find((item) => item.action_code === "CREATE")
      ?.created_at ??
    record.submitted_at ??
    record.created_at
  ).toISOString();
  const paymentMadeAt =
    record.transitions
      .find((item) => item.action_code === "APPROVED_IN_BANK")
      ?.created_at.toISOString() ??
    record.transitions
      .find((item) => item.action_code === "PAY_BY_FINANCE")
      ?.created_at.toISOString();
  const reconciliationDueAt = paymentMadeAt
    ? cashAdvanceReconciliationDueAt(paymentMadeAt)
    : detail.reconciliation_due_at?.toISOString();

  return {
    ...snapshot,
    id: record.id,
    requestNumber:
      record.submission_number ?? `CA-DRAFT-${record.id.slice(-6)}`,
    requestType: "CASH_ADVANCE",
    workflow: cashAdvanceWorkflow(snapshot),
    status: (record.current_state_code === "RETURNED_TO_STAFF" &&
    !(isRecord(returnedMetadata) && returnedMetadata.stage === "RECONCILIATION")
      ? "REJECTED"
      : record.current_state_code === "PENDING_MANAGER_APPROVAL" &&
          !cashAdvanceWorkflow(snapshot).managerApprovalEnabled
        ? "PENDING_DIRECTOR_APPROVAL"
        : record.current_state_code) as CashAdvanceRecord["status"],
    totalAmount: Number(record.total_amount),
    staffSignedAt: record.created_at.toISOString(),
    managerAcknowledgementSignatureKey:
      isRecord(acknowledgementMetadata) &&
      typeof acknowledgementMetadata.signatureKey === "string"
        ? acknowledgementMetadata.signatureKey
        : undefined,
    managerAcknowledgedAt: acknowledgement?.created_at.toISOString(),
    managerAcknowledgedById: acknowledgement?.actor_user_id ?? undefined,
    managerSignatureKey: signatureFrom(record, "APPROVE_BY_MANAGER"),
    managerApprovedAt: managerApproval?.created_at.toISOString(),
    directorSignatureKey: signatureFrom(record, "APPROVE_BY_DIRECTOR"),
    directorApprovedAt: directorApproval?.created_at.toISOString(),
    financePaidAt: detail.paid_at?.toISOString(),
    submittedAt,
    paymentDueAt: paymentVoucherProofDueAt(submittedAt),
    paymentMadeAt,
    reconciliationDueAt,
    bankApprovedAt: latestTransition(
      record,
      "APPROVED_IN_BANK",
    )?.created_at.toISOString(),
    bankApprovedById:
      latestTransition(record, "APPROVED_IN_BANK")?.actor_user_id ?? undefined,
    financeProofUploadedAt: proofUpload?.created_at.toISOString(),
    financePaidById: financePayment?.actor_user_id ?? undefined,
    financePaymentReference: detail.paid_reference ?? undefined,
    financeTransactionProof:
      isRecord(proofMetadata) && isRecord(proofMetadata.transactionProof)
        ? (proofMetadata.transactionProof as unknown as CashAdvanceDocument)
        : isRecord(financePaymentMetadata?.transactionProof)
          ? (financePaymentMetadata.transactionProof as unknown as CashAdvanceDocument)
          : undefined,
    reconciliationDueDate: reconciliationDueAt
      ? new Date(new Date(reconciliationDueAt).getTime() + 8 * 60 * 60 * 1000)
          .toISOString()
          .slice(0, 10)
      : undefined,
    reconciliation: readReconciliation(record),
    returnRemarks: returned?.reason_text ?? undefined,
    returnedById: returned?.actor_user_id ?? undefined,
    returnedAt: returned?.created_at.toISOString(),
    returnedStage:
      isRecord(returnedMetadata) && returnedMetadata.stage === "RECONCILIATION"
        ? "RECONCILIATION"
        : returned
          ? "REQUEST"
          : undefined,
    completedAt: completed?.created_at.toISOString(),
    completedById: completed?.actor_user_id ?? undefined,
    createdAt: record.created_at.toISOString(),
    updatedAt: record.updated_at.toISOString(),
  };
}

async function nextNumber(
  tx: Prisma.TransactionClient,
  organizationId: string,
  requestDate: string,
) {
  const date = new Date(`${requestDate}T12:00:00Z`);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const shortYear = String(year).slice(-2);
  const sequence = await tx.documentSequence.upsert({
    where: {
      organization_id_payment_type_year_month: {
        organization_id: organizationId,
        payment_type: PaymentType.CASH_ADVANCE,
        year,
        month,
      },
    },
    create: {
      organization_id: organizationId,
      payment_type: PaymentType.CASH_ADVANCE,
      year,
      month,
      prefix: "CA",
      last_sequence: 1,
    },
    update: { last_sequence: { increment: 1 } },
  });
  return `CA${shortYear}-${String(month).padStart(2, "0")}-${String(sequence.last_sequence).padStart(2, "0")}`;
}

async function requireRole(
  tx: Prisma.TransactionClient,
  organizationId: string,
  userId: string,
  role: "STAFF" | "MANAGER" | "DIRECTOR" | "FINANCE_ADMIN",
) {
  const membership = await tx.userOrgMembership.findFirst({
    where: {
      organization_id: organizationId,
      user_id: userId,
      is_active: true,
      membership_status: "ACTIVE",
      roles: { some: { role } },
    },
    select: { id: true, signature_url: true },
  });
  if (!membership)
    throw new Error(
      `The acting user is not an active ${role.replace("_", " ")} for this organization.`,
    );
  return membership;
}

async function requireCashAdvanceManager(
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
    throw new Error(
      "Choose another active project Manager in this organization.",
    );
  return requireActiveMembership(tx, organizationId, userId, "Manager");
}
async function cashAdvanceNotice(
  tx: Prisma.TransactionClient,
  record: StoredCashAdvance,
  recipientId: string,
  actorId: string,
  event: string,
  title: string,
  message: string,
) {
  const id = `ca:${record.id}:${event}:${recipientId}`;
  await tx.inAppNotification.upsert({
    where: { id },
    create: {
      id,
      recipient_id: recipientId,
      actor_id: actorId,
      type: `CASH_ADVANCE_${event.toUpperCase()}`,
      entity_type: "CASH_ADVANCE",
      entity_id: record.id,
      reference_number: record.submission_number ?? record.id,
      title,
      message,
      href: `/beta/payment-records/cash-advances/${encodeURIComponent(record.id)}`,
    },
    update: {},
  });
}

async function notifyCashAdvanceFinance(
  tx: Prisma.TransactionClient,
  record: StoredCashAdvance,
  event: string,
  actorId: string,
) {
  const members = await tx.userOrgMembership.findMany({
    where: {
      organization_id: record.organization_id,
      is_active: true,
      membership_status: "ACTIVE",
      user_id: { not: record.submitted_by_id },
      roles: { some: { role: "FINANCE_ADMIN" } },
    },
    select: { user_id: true },
  });
  for (const member of members)
    await tx.inAppNotification.upsert({
      where: { id: `ca:${record.id}:${event}:${member.user_id}` },
      create: {
        id: `ca:${record.id}:${event}:${member.user_id}`,
        recipient_id: member.user_id,
        actor_id: actorId,
        type: `CASH_ADVANCE_${event.toUpperCase()}`,
        entity_type: "CASH_ADVANCE",
        entity_id: record.id,
        reference_number: record.submission_number ?? record.id,
        title: event.startsWith("reconciliation")
          ? "Cash Advance reconciliation submitted"
          : "Cash Advance ready for Finance",
        message: event.startsWith("reconciliation")
          ? "Review the receipts and returned balance. The original reconciliation deadline still applies."
          : "The Director has approved and signed this Cash Advance.",
        href: `/beta/payment-records/cash-advances/${encodeURIComponent(record.id)}`,
      },
      update: {},
    });
}

async function requireActiveMembership(
  tx: Prisma.TransactionClient,
  organizationId: string,
  userId: string,
  memberLabel = "The original requester",
) {
  const membership = await tx.userOrgMembership.findFirst({
    where: {
      organization_id: organizationId,
      user_id: userId,
      is_active: true,
      membership_status: "ACTIVE",
    },
    select: { id: true, signature_url: true },
  });
  if (!membership)
    throw new Error(
      `${memberLabel} is not an active member of this organization.`,
    );
  return membership;
}

async function requireActiveSignature(
  tx: Prisma.TransactionClient,
  organizationId: string,
  userId: string,
  signatureDocumentId: string,
  activeStorageKey?: string | null,
) {
  if (!activeStorageKey)
    throw new Error("Upload an active signature in Settings before signing.");
  const document = await tx.document.findFirst({
    where: {
      id: signatureDocumentId,
      organization_id: organizationId,
      uploaded_by_id: userId,
      document_type: "SIGNATURE_IMAGE",
      storage_key: activeStorageKey,
    },
    select: { id: true },
  });
  if (!document)
    throw new Error(
      "The selected signature is not the user’s active database signature.",
    );
  return document;
}

async function getStored(tx: Prisma.TransactionClient, id: string) {
  const record = await tx.submission.findFirst({
    where: {
      payment_type: PaymentType.CASH_ADVANCE,
      OR: [{ id }, { submission_number: id }],
    },
    include,
  });
  if (!record) throw new Error("Cash Advance could not be found.");
  return record;
}

function monthRange(month?: string) {
  if (!month || !/^\d{4}-\d{2}$/.test(month)) return undefined;
  const [year, part] = month.split("-").map(Number);
  return {
    gte: new Date(Date.UTC(year, part - 1, 1)),
    lt: new Date(Date.UTC(year, part, 1)),
  };
}

export async function listCashAdvancesFromDatabase(scope?: ListScope) {
  const records = await prisma.submission.findMany({
    where: {
      payment_type: PaymentType.CASH_ADVANCE,
      created_at: monthRange(scope?.month),
      organization_id: scope?.organizationId,
    },
    include,
    orderBy: { updated_at: "desc" },
    take: 1000,
  });
  const mapped = records.map(mapCashAdvance);
  if (!scope || scope.includeAll) return mapped;
  return mapped.filter((item) => {
    if (item.requesterId === scope.userId) return true;
    if (scope.role === "staff") return item.requesterId === scope.userId;
    if (scope.role === "manager") {
      return (
        item.managerApproverId === scope.userId &&
        (!scope.approvalOnly ||
          (cashAdvanceWorkflow(item).managerApprovalEnabled &&
            item.status === "PENDING_MANAGER_APPROVAL"))
      );
    }
    if (scope.role === "director") {
      return (
        item.directorApproverId === scope.userId &&
        (!scope.approvalOnly || item.status === "PENDING_DIRECTOR_APPROVAL")
      );
    }
    return true;
  });
}

/** Information only: append evidence without changing state, assignee, approvals or deadlines. */
export async function acknowledgeCashAdvanceByManagerInDatabase(
  id: string,
  managerId: string,
  organizationId: string,
  signatureKey: string,
) {
  if (!signatureKey.trim())
    throw new Error(
      "A signature is required only when choosing to acknowledge.",
    );
  return prisma.$transaction(
    async (tx) => {
      const record = await getStored(tx, id);
      if (record.organization_id !== organizationId)
        throw new Error("Cash Advance could not be found.");
      const snapshot = readSnapshot(record);
      if (cashAdvanceWorkflow(snapshot).managerApprovalEnabled)
        throw new Error(
          "This request requires Manager approval; use Approve and sign instead of acknowledgement.",
        );
      assertCashAdvanceDifferentActor(
        record.submitted_by_id,
        managerId,
        "Manager",
      );
      if (snapshot.managerApproverId !== managerId)
        throw new Error(
          "Only the notified Manager can acknowledge this Cash Advance.",
        );
      if (!canAcknowledgeCashAdvance(record.current_state_code))
        throw new Error(
          "Closed or unsubmitted Cash Advances cannot receive an acknowledgement.",
        );
      // This user is already the request's informational recipient, not an approver.
      // Project Managers can hold STAFF membership without an org-wide MANAGER role.
      const membership = await requireActiveMembership(
        tx,
        record.organization_id,
        managerId,
        "The notified Manager",
      );
      // A retry returns the recorded acknowledgement, without replacing its signature or time.
      if (currentManagerAcknowledgement(record)) return mapCashAdvance(record);
      await requireActiveSignature(
        tx,
        record.organization_id,
        managerId,
        signatureKey,
        membership.signature_url,
      );
      await tx.submissionTransition.create({
        data: {
          submission_id: record.id,
          from_state_code: record.current_state_code,
          to_state_code: record.current_state_code,
          action_code: "ACKNOWLEDGE_BY_MANAGER",
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: managerId,
          metadata_json: {
            signatureKey,
            optional: true,
            acknowledgementOnly: true,
          },
        },
      });
      return mapCashAdvance(await getStored(tx, record.id));
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export async function previewCashAdvanceByManagerInDatabase(
  id: string,
  managerId: string,
): Promise<CashAdvanceRecord> {
  void id;
  void managerId;
  throw new Error(
    "Managers are notified for information only; Cash Advances go directly to the Director.",
  );
}

export async function getCashAdvanceFromDatabase(id: string) {
  const record = await prisma.submission.findFirst({
    where: {
      payment_type: PaymentType.CASH_ADVANCE,
      OR: [{ id }, { submission_number: id }],
    },
    include,
  });
  return record ? mapCashAdvance(record) : null;
}

export async function createCashAdvanceInDatabase(
  rawInput: CreateCashAdvanceInput,
  actor?: Pick<EstuarySessionUser, "userId" | "organizationId" | "developer">,
) {
  const validation = validateCashAdvanceRequest(rawInput.lines);
  if (validation) throw new Error(validation);
  if (!rawInput.staffSignatureKey.trim())
    throw new Error("Staff signature is required.");
  const total = rawInput.lines.reduce((sum, line) => sum + line.amount, 0);

  return prisma.$transaction(
    async (tx) => {
      const subprojectChoices = await loadCashAdvanceSubprojects(
        tx,
        rawInput.organizationId,
        rawInput.projectName,
      );
      const projectSubproject = validateCashAdvanceSubproject(
        subprojectChoices,
        rawInput.projectSubCode,
      );
      const projectManagerId = await singleProgrammeManagerId(
        tx,
        rawInput.organizationId,
        [subprojectChoices.projectCode],
      );
      const developerId = "estuary-developer-manager";
      const developerOverride =
        rawInput.managerApproverId === developerId &&
        projectManagerId !== developerId &&
        Boolean(
          actor?.developer &&
          actor.userId === rawInput.requesterId &&
          actor.organizationId === rawInput.organizationId,
        );
      if (
        rawInput.managerApproverId === developerId &&
        projectManagerId !== developerId &&
        !developerOverride &&
        projectManagerId !== rawInput.requesterId
      )
        throw new Error(
          "Developer Manager selection requires an authenticated developer test account.",
        );
      const managerApproverId =
        developerOverride || projectManagerId === rawInput.requesterId
          ? rawInput.managerApproverId
          : projectManagerId;
      if (!managerApproverId) throw new Error("Choose another active Manager.");
      assertCashAdvanceDifferentActor(
        rawInput.requesterId,
        managerApproverId,
        "Manager",
      );
      assertCashAdvanceDifferentActor(
        rawInput.requesterId,
        rawInput.directorApproverId,
        "Director",
      );
      await requireCashAdvanceManager(
        tx,
        rawInput.organizationId,
        managerApproverId,
      );
      const settings = await readPaymentWorkflowSettings(
        tx,
        rawInput.organizationId,
        "share",
      );
      const workflow = {
        version: 1 as const,
        managerApprovalEnabled: settings.managerApproval.CASH_ADVANCE,
        directorApprovalEnabled: true as const,
      };
      const initialState = workflow.managerApprovalEnabled
        ? "PENDING_MANAGER_APPROVAL"
        : "PENDING_DIRECTOR_APPROVAL";
      const input = {
        ...rawInput,
        managerApproverId,
        workflow,
        projectName: subprojectChoices.projectCode,
        projectSubCode: projectSubproject.suffix,
        projectSubproject,
      };
      const [staffMembership] = await Promise.all([
        requireActiveMembership(tx, input.organizationId, input.requesterId),
        requireRole(
          tx,
          input.organizationId,
          input.directorApproverId,
          "DIRECTOR",
        ),
      ]);
      await requireActiveSignature(
        tx,
        input.organizationId,
        input.requesterId,
        input.staffSignatureKey,
        staffMembership.signature_url,
      );
      const requestNumber = await nextNumber(
        tx,
        input.organizationId,
        input.requestDate,
      );
      const record = await tx.submission.create({
        data: {
          organization_id: input.organizationId,
          payment_type: PaymentType.CASH_ADVANCE,
          current_state_code: initialState,
          current_state_group: StateGroup.IN_REVIEW,
          current_assignee_id: workflow.managerApprovalEnabled
            ? managerApproverId
            : input.directorApproverId,
          submission_number: requestNumber,
          submitted_by_id: input.requesterId,
          submitted_at: new Date(),
          total_amount: new Prisma.Decimal(total.toFixed(2)),
          currency: "MYR",
          description: input.purpose,
          ca_detail: {
            create: {
              purpose_text: input.purpose,
              manager_user_id: input.managerApproverId,
              director_user_id: input.directorApproverId,
            },
          },
          lines: {
            create: input.lines.map((line, index) => ({
              line_number: index + 1,
              description: `${line.description} — ${line.purpose}`,
              amount: new Prisma.Decimal(line.amount.toFixed(2)),
              project_id: subprojectChoices.projectId,
            })),
          },
          approval_steps: {
            create: [
              ...(workflow.managerApprovalEnabled
                ? [
                    {
                      step_number: 1,
                      required_role: "MANAGER" as const,
                      assigned_user_id: managerApproverId,
                      status_code: "ACTIVE",
                    },
                  ]
                : []),
              {
                step_number: workflow.managerApprovalEnabled ? 2 : 1,
                required_role: "DIRECTOR",
                assigned_user_id: input.directorApproverId,
                status_code: workflow.managerApprovalEnabled
                  ? "PENDING"
                  : "ACTIVE",
              },
            ],
          },
          transitions: {
            create: {
              from_state_code: "NONE",
              action_code: "CREATE",
              to_state_code: initialState,
              actor_type: ActorType.INTERNAL_USER,
              actor_user_id: input.requesterId,
              metadata_json: {
                snapshot: input,
                signatureKey: input.staffSignatureKey,
              } as Prisma.InputJsonValue,
            },
          },
        },
        include,
      });
      await tx.auditEvent.create({
        data: {
          organization_id: input.organizationId,
          submission_id: record.id,
          event_type: "cash_advance.submitted",
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: input.requesterId,
          payload_json: { requestNumber, total: total.toFixed(2) },
        },
      });
      await cashAdvanceNotice(
        tx,
        record,
        workflow.managerApprovalEnabled
          ? managerApproverId
          : input.directorApproverId,
        input.requesterId,
        "submitted",
        "Cash Advance approval required",
        workflow.managerApprovalEnabled
          ? "Manager approval and signature are required before Director review."
          : "Director approval and signature are required.",
      );
      if (!workflow.managerApprovalEnabled)
        await cashAdvanceNotice(
          tx,
          record,
          managerApproverId,
          input.requesterId,
          "information",
          "Cash Advance submitted — for information",
          "No Manager approval is required. Optional acknowledgement does not block processing.",
        );
      return mapCashAdvance(record);
    },
    { maxWait: 10_000, timeout: 15_000 },
  );
}

async function approve(
  id: string,
  actorId: string,
  signatureKey: string,
  role: "MANAGER" | "DIRECTOR",
) {
  if (!signatureKey.trim()) throw new Error(`${role} signature is required.`);
  return prisma.$transaction(
    async (tx) => {
      const record = await getStored(tx, id);
      const snapshot = readSnapshot(record);
      const workflow = cashAdvanceWorkflow(snapshot);
      const legacyDirector =
        !workflow.managerApprovalEnabled &&
        record.current_state_code === "PENDING_MANAGER_APPROVAL";
      const expectedState =
        role === "MANAGER"
          ? "PENDING_MANAGER_APPROVAL"
          : legacyDirector
            ? "PENDING_MANAGER_APPROVAL"
            : "PENDING_DIRECTOR_APPROVAL";
      if (role === "MANAGER" && !workflow.managerApprovalEnabled)
        throw new Error(
          "Manager approval is off for this saved request; information only.",
        );
      if (record.current_state_code !== expectedState)
        throw new Error(
          "This Cash Advance is no longer awaiting this approval.",
        );
      const assignedId =
        role === "MANAGER"
          ? snapshot.managerApproverId
          : snapshot.directorApproverId;
      if (assignedId !== actorId)
        throw new Error("This Cash Advance is assigned to another approver.");
      assertCashAdvanceDifferentActor(
        record.submitted_by_id,
        actorId,
        role === "MANAGER" ? "Manager" : "Director",
      );
      const membership =
        role === "MANAGER"
          ? await requireCashAdvanceManager(tx, record.organization_id, actorId)
          : await requireRole(tx, record.organization_id, actorId, "DIRECTOR");
      await requireActiveSignature(
        tx,
        record.organization_id,
        actorId,
        signatureKey,
        membership.signature_url,
      );
      const active = record.approval_steps.find(
        (step) =>
          step.required_role === role &&
          step.assigned_user_id === actorId &&
          ["ACTIVE", "PENDING"].includes(step.status_code),
      );
      if (!active)
        throw new Error("The active approval step could not be found.");
      await tx.approvalDecision.create({
        data: {
          approval_step_id: active.id,
          decision_code: "APPROVED",
          decided_by_user_id: actorId,
        },
      });
      await tx.approvalStep.update({
        where: { id: active.id },
        data: { status_code: "COMPLETE" },
      });

      const nextState =
        role === "MANAGER"
          ? "PENDING_DIRECTOR_APPROVAL"
          : "PENDING_FINANCE_PROCESSING";
      const nextAssignee =
        role === "MANAGER" ? snapshot.directorApproverId : null;
      if (role === "MANAGER")
        await tx.approvalStep.updateMany({
          where: {
            submission_id: record.id,
            required_role: "DIRECTOR",
            status_code: "PENDING",
          },
          data: { status_code: "ACTIVE" },
        });
      await tx.submissionTransition.create({
        data: {
          submission_id: record.id,
          from_state_code: expectedState,
          action_code:
            role === "MANAGER" ? "APPROVE_BY_MANAGER" : "APPROVE_BY_DIRECTOR",
          to_state_code: nextState,
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: actorId,
          actor_membership_id: membership.id,
          metadata_json: { signatureKey },
        },
      });
      const updated = await tx.submission.update({
        where: { id: record.id },
        data: {
          current_state_code: nextState,
          current_state_group: StateGroup.IN_REVIEW,
          current_assignee_id: nextAssignee,
        },
        include,
      });
      await tx.auditEvent.create({
        data: {
          organization_id: record.organization_id,
          submission_id: record.id,
          event_type:
            role === "MANAGER"
              ? "cash_advance.manager_approved"
              : "cash_advance.director_approved",
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: actorId,
          payload_json: { fromState: expectedState, toState: nextState },
        },
      });
      if (role === "MANAGER")
        await cashAdvanceNotice(
          tx,
          updated,
          snapshot.directorApproverId,
          actorId,
          "manager_approved",
          "Cash Advance requires Director approval",
          "The Manager approved and signed the request. Director signature and approval are now required.",
        );
      if (role === "DIRECTOR")
        await notifyCashAdvanceFinance(tx, updated, "approved", actorId);
      return mapCashAdvance(updated);
    },
    { maxWait: 10_000, timeout: 15_000 },
  );
}

export const approveCashAdvanceByManagerInDatabase = (
  id: string,
  managerId: string,
  signatureKey: string,
) => approve(id, managerId, signatureKey, "MANAGER");
export const approveCashAdvanceByDirectorInDatabase = (
  id: string,
  directorId: string,
  signatureKey: string,
) => approve(id, directorId, signatureKey, "DIRECTOR");

async function returnRequest(
  id: string,
  actorId: string,
  reason: string,
  role: "MANAGER" | "DIRECTOR" | "FINANCE_ADMIN",
) {
  if (reason.trim().length < 5)
    throw new Error("Provide clear return remarks of at least 5 characters.");
  return prisma.$transaction(
    async (tx) => {
      const record = await getStored(tx, id);
      const stateByRole = {
        MANAGER: "PENDING_MANAGER_APPROVAL",
        DIRECTOR: "PENDING_DIRECTOR_APPROVAL",
        FINANCE_ADMIN: "PENDING_FINANCE_PROCESSING",
      } as const;
      const workflow = cashAdvanceWorkflow(readSnapshot(record));
      if (role === "MANAGER" && !workflow.managerApprovalEnabled)
        throw new Error(
          "Manager approval is off for this saved request; information only.",
        );
      assertCashAdvanceDifferentActor(
        record.submitted_by_id,
        actorId,
        role === "FINANCE_ADMIN" ? "Finance" : role,
      );
      const expectedState = stateByRole[role];
      if (
        record.current_state_code !== expectedState &&
        !(
          role === "DIRECTOR" &&
          !workflow.managerApprovalEnabled &&
          record.current_state_code === "PENDING_MANAGER_APPROVAL"
        )
      )
        throw new Error("This Cash Advance is no longer available for return.");
      if (
        role !== "FINANCE_ADMIN" &&
        (role === "MANAGER"
          ? readSnapshot(record).managerApproverId
          : readSnapshot(record).directorApproverId) !== actorId
      )
        throw new Error("This Cash Advance is assigned to another approver.");
      const membership =
        role === "MANAGER"
          ? await requireCashAdvanceManager(tx, record.organization_id, actorId)
          : await requireRole(tx, record.organization_id, actorId, role);
      const action =
        role === "MANAGER"
          ? "RETURN_BY_MANAGER"
          : role === "DIRECTOR"
            ? "RETURN_BY_DIRECTOR"
            : "RETURN_BY_FINANCE";
      const active = record.approval_steps.find(
        (step) =>
          step.required_role === role &&
          ["ACTIVE", "PENDING"].includes(step.status_code),
      );
      if (active) {
        await tx.approvalDecision.create({
          data: {
            approval_step_id: active.id,
            decision_code: "REJECTED",
            decided_by_user_id: actorId,
            reason_text: reason.trim(),
          },
        });
        await tx.approvalStep.update({
          where: { id: active.id },
          data: { status_code: "COMPLETE" },
        });
      }
      await tx.submissionTransition.create({
        data: {
          submission_id: record.id,
          from_state_code: record.current_state_code,
          action_code: action,
          to_state_code: "REJECTED",
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: actorId,
          actor_membership_id: membership.id,
          reason_text: reason.trim(),
          metadata_json: { stage: "REQUEST" },
        },
      });
      const updated = await tx.submission.update({
        where: { id: record.id },
        data: {
          current_state_code: "REJECTED",
          current_state_group: StateGroup.REJECTED,
          current_assignee_id: null,
          closed_at: new Date(),
        },
        include,
      });
      await tx.auditEvent.create({
        data: {
          organization_id: record.organization_id,
          submission_id: record.id,
          event_type: "cash_advance.rejected",
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: actorId,
          payload_json: {
            reason: reason.trim(),
            role,
            fromState: record.current_state_code,
          },
        },
      });
      return mapCashAdvance(updated);
    },
    { maxWait: 10_000, timeout: 15_000 },
  );
}

export const returnCashAdvanceByManagerInDatabase = (
  id: string,
  managerId: string,
  reason: string,
) => returnRequest(id, managerId, reason, "MANAGER");
export const returnCashAdvanceByDirectorInDatabase = (
  id: string,
  directorId: string,
  reason: string,
) => returnRequest(id, directorId, reason, "DIRECTOR");
export const returnCashAdvanceByFinanceInDatabase = (
  id: string,
  financeId: string,
  reason: string,
) => returnRequest(id, financeId, reason, "FINANCE_ADMIN");

export async function decideCashAdvanceInBankInDatabase(
  id: string,
  directorId: string,
  decision: "APPROVED_IN_BANK" | "RETURN_TO_FINANCE",
  reason?: string,
) {
  return prisma.$transaction(async (tx) => {
    const record = await getStored(tx, id);
    assertCashAdvanceDifferentActor(
      record.submitted_by_id,
      directorId,
      "Director",
    );
    if (record.current_state_code !== "PAYMENT_PROCESSED")
      throw new Error(
        "Only a processed Cash Advance waiting for bank approval can be decided.",
      );
    if (readSnapshot(record).directorApproverId !== directorId)
      throw new Error(
        "Only the assigned Director can decide this bank payment.",
      );
    const membership = await requireRole(
      tx,
      record.organization_id,
      directorId,
      "DIRECTOR",
    );
    if (decision === "RETURN_TO_FINANCE" && (reason?.trim().length ?? 0) < 5)
      throw new Error(
        "Enter a clear reason for returning the payment to Finance.",
      );
    const nextState =
      decision === "APPROVED_IN_BANK"
        ? "APPROVED_IN_BANK"
        : "PENDING_FINANCE_PROCESSING";
    const financeActor = latestTransition(
      record,
      "PAYMENT_PROCESSED",
    )?.actor_user_id;
    const paidDate = record.ca_detail?.paid_at?.toISOString().slice(0, 10);
    if (decision === "APPROVED_IN_BANK" && !paidDate)
      throw new Error(
        "The payment date must be recorded before bank approval.",
      );
    const decidedAt = new Date();
    await tx.cashAdvanceDetail.update({
      where: { submission_id: record.id },
      data: {
        reconciliation_due_at:
          decision === "APPROVED_IN_BANK"
            ? new Date(cashAdvanceReconciliationDueAt(decidedAt.toISOString()))
            : null,
      },
    });
    await tx.submissionTransition.create({
      data: {
        submission_id: record.id,
        from_state_code: "PAYMENT_PROCESSED",
        to_state_code: nextState,
        action_code: decision,
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: directorId,
        actor_membership_id: membership.id,
        reason_text: reason?.trim(),
        created_at: decidedAt,
      },
    });
    await tx.submission.update({
      where: { id: record.id },
      data: {
        current_state_code: nextState,
        current_state_group: StateGroup.IN_REVIEW,
        current_assignee_id: financeActor ?? null,
      },
    });
    await tx.auditEvent.create({
      data: {
        organization_id: record.organization_id,
        submission_id: record.id,
        event_type: `cash_advance.${decision.toLowerCase()}`,
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: directorId,
        payload_json: { reason: reason?.trim() ?? null },
      },
    });
    return mapCashAdvance(await getStored(tx, record.id));
  });
}

/** Validate bytes and declared metadata before persisting an evidence attachment. */
function assertCashAdvanceDocument(
  document: CashAdvanceDocument | undefined,
  label: string,
) {
  const invalid = () =>
    new Error(`${label}: upload a valid PDF, PNG or JPEG (maximum 2.5 MB).`);
  const maxBytes = 2.5 * 1024 * 1024;
  if (
    !document ||
    typeof document.id !== "string" ||
    !document.id.trim() ||
    typeof document.fileName !== "string" ||
    !document.fileName.trim() ||
    typeof document.dataUrl !== "string"
  )
    throw invalid();
  const match =
    /^data:(application\/pdf|image\/png|image\/jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(
      document.dataUrl,
    );
  if (!match || match[1] !== document.mimeType) throw invalid();
  const encoded = match[2];
  if (encoded.length > 4 * Math.ceil(maxBytes / 3) || encoded.length % 4 !== 0)
    throw invalid();
  const bytes = Buffer.from(encoded, "base64");
  if (
    !bytes.length ||
    bytes.length > maxBytes ||
    bytes.length !== document.size ||
    bytes.toString("base64") !== encoded
  )
    throw invalid();
  const valid =
    document.mimeType === "application/pdf"
      ? /\.pdf$/i.test(document.fileName) &&
        bytes.subarray(0, 5).toString("ascii") === "%PDF-" &&
        bytes.subarray(-1024).includes(Buffer.from("%%EOF"))
      : document.mimeType === "image/png"
        ? /\.png$/i.test(document.fileName) &&
          bytes
            .subarray(0, 8)
            .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
          bytes.subarray(-8, -4).toString("ascii") === "IEND"
        : /\.jpe?g$/i.test(document.fileName) &&
          bytes[0] === 255 &&
          bytes[1] === 216 &&
          bytes[2] === 255 &&
          bytes[bytes.length - 2] === 255 &&
          bytes[bytes.length - 1] === 217;
  if (!valid) throw invalid();
}
function assertCashAdvanceDate(value: unknown, label: string) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw new Error(`${label}: enter a valid date.`);
  const date = new Date(`${value}T12:00:00Z`);
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  )
    throw new Error(`${label}: enter a valid date.`);
}
function assertCashAdvanceEvidenceLink(
  value: string,
  label: string,
  googleSheet = false,
) {
  try {
    const url = new URL(value.trim());
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      (googleSheet &&
        (url.hostname !== "docs.google.com" ||
          !/^\/spreadsheets\/(?:u\/\d+\/)?d\/[^/]+(?:\/|$)/.test(url.pathname)))
    )
      throw new Error();
  } catch {
    throw new Error(
      googleSheet
        ? `${label}: use a valid HTTPS Google Sheets link.`
        : `${label}: use a valid HTTPS receipt link.`,
    );
  }
}
/** Applied to final submissions and stored evidence at Finance completion, never to incomplete drafts. */
function assertCashAdvanceReconciliation(
  record: StoredCashAdvance,
  input: CashAdvanceReconciliationInput,
) {
  if (!input || input.requesterId !== record.submitted_by_id)
    throw new Error(
      "Only the original requester can reconcile this Cash Advance.",
    );
  if (
    !Array.isArray(input.expenses) ||
    !input.expenses.length ||
    input.expenses.length > 500
  )
    throw new Error("Add between 1 and 500 actual expenses.");
  for (const [index, expense] of input.expenses.entries()) {
    const label = `Expense ${index + 1}`;
    if (
      !expense ||
      !expense.id?.trim() ||
      !expense.supplier?.trim() ||
      !expense.description?.trim() ||
      !CASH_ADVANCE_ACCOUNT_TYPES.includes(
        expense.accountType as (typeof CASH_ADVANCE_ACCOUNT_TYPES)[number],
      ) ||
      typeof expense.amount !== "number" ||
      !Number.isFinite(expense.amount) ||
      expense.amount <= 0
    )
      throw new Error(
        "Complete every Cash Spent Summary row with a valid account and positive amount.",
      );
    assertCashAdvanceDate(expense.expenseDate, `${label} date`);
    if (!expense.receipt && !expense.receiptLink?.trim())
      throw new Error(
        `${label}: upload its receipt or provide its receipt link.`,
      );
    if (expense.receipt)
      assertCashAdvanceDocument(expense.receipt, `${label} receipt`);
    if (expense.receiptLink?.trim())
      assertCashAdvanceEvidenceLink(expense.receiptLink, `${label} receipt`);
  }
  if (
    typeof input.includesParticipantAllowance !== "boolean" ||
    !Array.isArray(input.participants) ||
    input.participants.length > 1000
  )
    throw new Error("Check the Participant Allowance details.");
  if (
    input.includesParticipantAllowance &&
    !input.participantProof &&
    !input.participantProofLink?.trim()
  )
    throw new Error(
      "Provide the Participant Allowance Google Sheet link or valid signed appendix.",
    );
  if (input.participantProof)
    assertCashAdvanceDocument(
      input.participantProof,
      "Participant Allowance proof",
    );
  if (input.participantProofLink?.trim())
    assertCashAdvanceEvidenceLink(
      input.participantProofLink,
      "Participant Allowance",
      true,
    );
  for (const participant of input.participants) {
    if (
      !participant ||
      !participant.id?.trim() ||
      !participant.participantName?.trim() ||
      !participant.activity?.trim() ||
      typeof participant.amount !== "number" ||
      !Number.isFinite(participant.amount) ||
      participant.amount <= 0
    )
      throw new Error(
        "Complete each supplied participant's name, activity and positive allowance amount.",
      );
    assertCashAdvanceDate(
      participant.allowanceDate,
      "Participant allowance date",
    );
  }
  const totalSpent = cashAdvanceExpenseTotal(input.expenses);
  if (!Number.isFinite(totalSpent))
    throw new Error("The reconciliation total is invalid.");
  const advanceAmount = Number(record.total_amount);
  if (!Number.isFinite(advanceAmount) || advanceAmount <= 0)
    throw new Error("The original Cash Advance amount is invalid.");
  const balance = cashAdvanceBalance(advanceAmount, totalSpent),
    outcome = cashAdvanceOutcome(balance);
  if (outcome === "UNDERSPEND") {
    assertCashAdvanceDate(input.balanceReturnDate, "Balance return date");
    if (!input.balanceReturnReference?.trim())
      throw new Error("Provide the balance return bank reference.");
    assertCashAdvanceDocument(input.balanceReturnProof, "Balance return proof");
  } else {
    if (input.balanceReturnProof)
      assertCashAdvanceDocument(
        input.balanceReturnProof,
        "Balance return proof",
      );
    if (input.balanceReturnDate)
      assertCashAdvanceDate(input.balanceReturnDate, "Balance return date");
  }
  return { totalSpent, balance, outcome };
}

export async function payCashAdvanceByFinanceInDatabase(
  id: string,
  financeId: string,
  paymentDate: string,
  paymentReference: string,
  transactionProof?: CashAdvanceDocument,
) {
  return bankTransaction(
    async (tx) => {
      await assertBankReservation(tx, id);
      const record = await getStored(tx, id);
      assertCashAdvanceDifferentActor(
        record.submitted_by_id,
        financeId,
        "Finance",
      );
      if (
        ![
          "PENDING_FINANCE_PROCESSING",
          "APPROVED_IN_BANK",
          "TRANSACTION_PROOF_UPLOADED",
        ].includes(record.current_state_code)
      )
        throw new Error(
          "This Cash Advance is not ready for payment. Director bank approval is required before proof upload.",
        );
      const membership = await requireRole(
        tx,
        record.organization_id,
        financeId,
        "FINANCE_ADMIN",
      );
      if (record.current_state_code === "TRANSACTION_PROOF_UPLOADED") {
        const mapped = mapCashAdvance(record);
        assertCashAdvanceDocument(
          mapped.financeTransactionProof,
          "Stored payment transaction proof",
        );
        if (!mapped.reconciliationDueAt)
          throw new Error(
            "A confirmed payment timestamp is required before reconciliation release.",
          );
        const dueDate = mapped.reconciliationDueAt;
        await tx.cashAdvanceDetail.update({
          where: { submission_id: record.id },
          data: { reconciliation_due_at: new Date(dueDate) },
        });
        await tx.submissionTransition.create({
          data: {
            submission_id: record.id,
            from_state_code: "TRANSACTION_PROOF_UPLOADED",
            action_code: "RELEASE_FOR_RECONCILIATION",
            to_state_code: "PENDING_RECONCILIATION",
            actor_type: ActorType.INTERNAL_USER,
            actor_user_id: financeId,
            actor_membership_id: membership.id,
            metadata_json: {
              reconciliationDueDate: dueDate,
            } as unknown as Prisma.InputJsonValue,
          },
        });
        await tx.submission.update({
          where: { id: record.id },
          data: {
            current_state_code: "PENDING_RECONCILIATION",
            current_state_group: StateGroup.IN_REVIEW,
            current_assignee_id: record.submitted_by_id,
          },
        });
        return mapCashAdvance(await getStored(tx, record.id));
      }
      if (record.current_state_code === "APPROVED_IN_BANK") {
        if (!transactionProof?.dataUrl)
          throw new Error(
            "Upload the payment transaction proof before continuing.",
          );
        assertCashAdvanceDocument(
          transactionProof,
          "Payment transaction proof",
        );
        await tx.submissionTransition.create({
          data: {
            submission_id: record.id,
            from_state_code: "APPROVED_IN_BANK",
            action_code: "UPLOAD_TRANSACTION_PROOF",
            to_state_code: "TRANSACTION_PROOF_UPLOADED",
            actor_type: ActorType.INTERNAL_USER,
            actor_user_id: financeId,
            actor_membership_id: membership.id,
            metadata_json: {
              transactionProof,
            } as unknown as Prisma.InputJsonValue,
          },
        });
        await tx.submission.update({
          where: { id: record.id },
          data: {
            current_state_code: "TRANSACTION_PROOF_UPLOADED",
            current_state_group: StateGroup.IN_REVIEW,
            current_assignee_id: financeId,
          },
        });
        const updated = await getStored(tx, record.id);
        return mapCashAdvance(updated);
      }
      await tx.cashAdvanceDetail.update({
        where: { submission_id: record.id },
        data: {
          paid_at: new Date(`${paymentDate}T12:00:00Z`),
          paid_reference: paymentReference.trim(),
          payment_mode: "BANK_TRANSFER",
        },
      });
      await tx.submissionTransition.create({
        data: {
          submission_id: record.id,
          from_state_code: "PENDING_FINANCE_PROCESSING",
          action_code: "PAYMENT_PROCESSED",
          to_state_code: "PAYMENT_PROCESSED",
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: financeId,
          actor_membership_id: membership.id,
          metadata_json: {
            paymentDate,
            paymentReference: paymentReference.trim(),
          } as Prisma.InputJsonValue,
        },
      });
      const updated = await tx.submission.update({
        where: { id: record.id },
        data: {
          current_state_code: "PAYMENT_PROCESSED",
          current_state_group: StateGroup.IN_REVIEW,
          current_assignee_id: financeId,
        },
        include,
      });
      return mapCashAdvance(updated);
    },
    { maxWait: 10_000, timeout: 15_000 },
  );
}

export async function resubmitCashAdvanceInDatabase(
  _id: string,
  _rawInput: CreateCashAdvanceInput,
): Promise<CashAdvanceRecord> {
  void _id;
  void _rawInput;
  throw new Error(
    "Rejected Cash Advances cannot be edited or resubmitted. Start a new request.",
  );
}

export async function submitCashAdvanceReconciliationInDatabase(
  id: string,
  input: CashAdvanceReconciliationInput,
) {
  return prisma.$transaction(
    async (tx) => {
      const record = await getStored(tx, id);
      const mapped = mapCashAdvance(record);
      input = {
        ...input,
        expenses: cashAdvanceReconciliationExpenses(mapped, input.expenses),
      };
      const returnedReconciliation =
        record.current_state_code === "RETURNED_TO_STAFF" &&
        mapped.returnedStage === "RECONCILIATION";
      if (
        record.current_state_code !== "PENDING_RECONCILIATION" &&
        !returnedReconciliation
      ) {
        throw new Error("This Cash Advance is not awaiting reconciliation.");
      }
      if (record.submitted_by_id !== input.requesterId)
        throw new Error(
          "Only the original requester can reconcile this Cash Advance.",
        );
      await requireActiveMembership(
        tx,
        record.organization_id,
        input.requesterId,
      );
      const { totalSpent, balance, outcome } = assertCashAdvanceReconciliation(
        record,
        input,
      );
      await tx.cashAdvanceDetail.update({
        where: { submission_id: record.id },
        data: { reconciliation_outcome: outcome as ReconOutcome },
      });
      await tx.submissionTransition.deleteMany({
        where: {
          submission_id: record.id,
          action_code: "SAVE_RECONCILIATION_DRAFT",
        },
      });
      const reconciliationTransition = await tx.submissionTransition.create({
        data: {
          submission_id: record.id,
          from_state_code: record.current_state_code,
          action_code: "SUBMIT_RECONCILIATION",
          to_state_code: "PENDING_FINANCE_RECONCILIATION",
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: input.requesterId,
          metadata_json: {
            reconciliation: input,
            totalSpent,
            balance,
            outcome,
          } as Prisma.InputJsonValue,
        },
      });
      const updated = await tx.submission.update({
        where: { id: record.id },
        data: {
          current_state_code: "PENDING_FINANCE_RECONCILIATION",
          current_state_group: StateGroup.IN_REVIEW,
          current_assignee_id: null,
        },
        include,
      });
      await notifyCashAdvanceFinance(
        tx,
        updated,
        `reconciliation:${reconciliationTransition.id}`,
        input.requesterId,
      );
      return mapCashAdvance(updated);
    },
    { maxWait: 10_000, timeout: 15_000 },
  );
}

export async function saveCashAdvanceReconciliationDraftInDatabase(
  id: string,
  input: CashAdvanceReconciliationInput,
) {
  return prisma.$transaction(
    async (tx) => {
      const record = await getStored(tx, id);
      const mapped = mapCashAdvance(record);
      input = {
        ...input,
        expenses: cashAdvanceReconciliationExpenses(mapped, input.expenses),
      };
      const returnedReconciliation =
        record.current_state_code === "RETURNED_TO_STAFF" &&
        mapped.returnedStage === "RECONCILIATION";
      if (
        record.current_state_code !== "PENDING_RECONCILIATION" &&
        !returnedReconciliation
      ) {
        throw new Error("This Cash Advance is not awaiting reconciliation.");
      }
      if (record.submitted_by_id !== input.requesterId) {
        throw new Error(
          "Only the original requester can save this reconciliation draft.",
        );
      }
      await requireActiveMembership(
        tx,
        record.organization_id,
        input.requesterId,
      );
      const totalSpent = cashAdvanceExpenseTotal(input.expenses);
      const balance = cashAdvanceBalance(
        Number(record.total_amount),
        totalSpent,
      );
      const outcome = cashAdvanceOutcome(balance);
      await tx.submissionTransition.deleteMany({
        where: {
          submission_id: record.id,
          action_code: "SAVE_RECONCILIATION_DRAFT",
        },
      });
      await tx.submissionTransition.create({
        data: {
          submission_id: record.id,
          from_state_code: record.current_state_code,
          action_code: "SAVE_RECONCILIATION_DRAFT",
          to_state_code: record.current_state_code,
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: input.requesterId,
          metadata_json: {
            reconciliation: input,
            totalSpent,
            balance,
            outcome,
          } as Prisma.InputJsonValue,
        },
      });
      return mapCashAdvance(await getStored(tx, id));
    },
    { maxWait: 10_000, timeout: 15_000 },
  );
}

export async function returnCashAdvanceReconciliationInDatabase(
  id: string,
  financeId: string,
  reason: string,
) {
  if (reason.trim().length < 5)
    throw new Error("Provide clear return remarks of at least 5 characters.");
  return prisma.$transaction(
    async (tx) => {
      const record = await getStored(tx, id);
      assertCashAdvanceDifferentActor(
        record.submitted_by_id,
        financeId,
        "Finance",
      );
      if (record.current_state_code !== "PENDING_FINANCE_RECONCILIATION")
        throw new Error(
          "This reconciliation is no longer awaiting Finance review.",
        );
      const membership = await requireRole(
        tx,
        record.organization_id,
        financeId,
        "FINANCE_ADMIN",
      );
      await tx.submissionTransition.create({
        data: {
          submission_id: record.id,
          from_state_code: "PENDING_FINANCE_RECONCILIATION",
          action_code: "RETURN_RECONCILIATION",
          to_state_code: "RETURNED_TO_STAFF",
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: financeId,
          actor_membership_id: membership.id,
          reason_text: reason.trim(),
          metadata_json: { stage: "RECONCILIATION" },
        },
      });
      const updated = await tx.submission.update({
        where: { id: record.id },
        data: {
          current_state_code: "RETURNED_TO_STAFF",
          current_state_group: StateGroup.IN_REVIEW,
          current_assignee_id: record.submitted_by_id,
        },
        include,
      });
      return mapCashAdvance(updated);
    },
    { maxWait: 10_000, timeout: 15_000 },
  );
}

export async function completeCashAdvanceInDatabase(
  id: string,
  financeId: string,
) {
  return prisma.$transaction(
    async (tx) => {
      const record = await getStored(tx, id);
      assertCashAdvanceDifferentActor(
        record.submitted_by_id,
        financeId,
        "Finance",
      );
      if (record.current_state_code !== "PENDING_FINANCE_RECONCILIATION")
        throw new Error(
          "This Cash Advance reconciliation is not ready to complete.",
        );
      const membership = await requireRole(
        tx,
        record.organization_id,
        financeId,
        "FINANCE_ADMIN",
      );
      const mapped = mapCashAdvance(record);
      assertCashAdvanceDocument(
        mapped.financeTransactionProof,
        "Stored payment transaction proof",
      );
      const submission = latestTransition(record, "SUBMIT_RECONCILIATION");
      const metadata = submission?.metadata_json;
      if (!isRecord(metadata) || !isRecord(metadata.reconciliation))
        throw new Error(
          "The submitted reconciliation evidence is missing. Return it to the requester for correction.",
        );
      const checked = assertCashAdvanceReconciliation(
        record,
        metadata.reconciliation as unknown as CashAdvanceReconciliationInput,
      );
      if (
        metadata.totalSpent !== checked.totalSpent ||
        metadata.balance !== checked.balance ||
        metadata.outcome !== checked.outcome
      )
        throw new Error(
          "The saved reconciliation totals do not match its expenses. Return it to the requester for correction.",
        );
      const now = new Date();
      await tx.cashAdvanceDetail.update({
        where: { submission_id: record.id },
        data: { reconciliation_closed_at: now },
      });
      await tx.submissionTransition.create({
        data: {
          submission_id: record.id,
          from_state_code: "PENDING_FINANCE_RECONCILIATION",
          action_code: "COMPLETE",
          to_state_code: "COMPLETED",
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: financeId,
          actor_membership_id: membership.id,
        },
      });
      const updated = await tx.submission.update({
        where: { id: record.id },
        data: {
          current_state_code: "COMPLETED",
          current_state_group: StateGroup.COMPLETE,
          current_assignee_id: null,
          closed_at: now,
        },
        include,
      });
      return mapCashAdvance(updated);
    },
    { maxWait: 10_000, timeout: 15_000 },
  );
}
