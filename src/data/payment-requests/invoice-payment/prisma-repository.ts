import type { EstuarySessionUser } from "@/lib/auth/types";
import { loadInvoiceSubprojects } from "@/lib/administration/subproject-directory";
import {
  validateInvoiceSubproject,
  type InvoiceSubprojectSnapshot,
} from "@/features/administration/subprojects";
import { readPaymentWorkflowSettings } from "@/data/administration/prisma-admin-repository";
import {
  INVOICE_WORKFLOW,
  INVOICE_REJECTION_MESSAGE,
  invoiceStatus,
  invoiceIsRejected,
  invoiceWorkflow,
  invoiceInitialState,
  invoiceCanReview,
  assertInvoiceDifferentActor,
} from "@/domain/payment-requests/invoice-payment/workflow";
import {
  bankTransaction,
  assertBankReservation,
} from "@/features/payment-request/finance-slack/finance-bank-reservation";
import {
  ActorType,
  PaymentMode,
  PaymentType,
  Prisma,
  StateGroup,
} from "@prisma/client";

import type {
  CreateInvoicePaymentRequestInput,
  InvoicePaymentRequestRecord,
  PaymentRequestDocument,
  InvoiceWorkflowSnapshot,
} from "@/domain/payment-requests/invoice-payment/types";
import { singleProgrammeManagerId } from "@/data/payment-requests/shared/programme-managers";
import { prisma } from "@/lib/db/prisma";
import { paymentVoucherProofDueAt } from "@/domain/payment-vouchers/payment-timing";

const include = {
  invoice_detail: true,
  lines: {
    include: { project: true },
    orderBy: { line_number: "asc" as const },
  },
  transitions: { orderBy: { created_at: "asc" as const } },
  approval_steps: {
    include: { decision: true },
    orderBy: { step_number: "asc" as const },
  },
} satisfies Prisma.SubmissionInclude;

type Stored = Prisma.SubmissionGetPayload<{ include: typeof include }>;
type Snapshot = CreateInvoicePaymentRequestInput & {
  workflow?: InvoiceWorkflowSnapshot;
  projectSubproject?: InvoiceSubprojectSnapshot;
};
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function snapshot(record: Stored): Snapshot {
  const metadata = [...record.transitions]
    .reverse()
    .find(
      (item) =>
        item.action_code === "CREATE" || item.action_code === "RESUBMIT",
    )?.metadata_json;
  if (!isObject(metadata) || !isObject(metadata.snapshot))
    throw new Error("Invoice Payment details are incomplete.");
  return metadata.snapshot as unknown as Snapshot;
}

function map(record: Stored): InvoicePaymentRequestRecord & {
  financeProcessedAt?: string;
  financeProcessedById?: string;
} {
  const data = snapshot(record);
  const transition = (code: string) =>
    [...record.transitions].reverse().find((item) => item.action_code === code);
  const managerDecision = record.approval_steps.find(
    (item) => item.required_role === "MANAGER",
  )?.decision;
  const directorDecision = record.approval_steps.find(
    (item) => item.required_role === "DIRECTOR",
  )?.decision;
  const managerReturn =
    transition("REJECT_BY_MANAGER") ?? transition("RETURN_BY_MANAGER");
  const directorReturn =
    transition("REJECT_BY_DIRECTOR") ?? transition("RETURN_BY_DIRECTOR");
  const financeReturn =
    transition("REJECT_BY_FINANCE") ?? transition("RETURN_BY_FINANCE");
  const rejection = [...record.transitions]
    .reverse()
    .find((item) => invoiceIsRejected(item.to_state_code));
  const complete = transition("COMPLETE");
  const paymentProcessed = transition("PAYMENT_PROCESSED");
  const proofUpload = transition("UPLOAD_TRANSACTION_PROOF");
  const submittedAt = (
    record.transitions.find((item) => item.action_code === "CREATE")
      ?.created_at ??
    record.submitted_at ??
    record.created_at
  ).toISOString();
  const firstProof = record.transitions.find(
    (item) => item.action_code === "UPLOAD_TRANSACTION_PROOF",
  );
  const paymentMetadata = isObject(paymentProcessed?.metadata_json)
    ? paymentProcessed.metadata_json
    : undefined;
  const proofMetadata = isObject(proofUpload?.metadata_json)
    ? proofUpload.metadata_json
    : undefined;
  return {
    ...data,
    organizationId: record.organization_id,
    staffId: record.submitted_by_id,
    id: record.id,
    requestNumber:
      record.submission_number ?? `IV-DRAFT-${record.id.slice(-6)}`,
    requestType: "INVOICE_PAYMENT",
    status: invoiceStatus(record.current_state_code, invoiceWorkflow(data)),
    workflow: invoiceWorkflow(data),
    totalAmount: Number(record.total_amount),
    managerReviewedAt:
      managerDecision?.decision_code === "APPROVED"
        ? managerDecision.created_at.toISOString()
        : undefined,
    managerReviewedById:
      managerDecision?.decision_code === "APPROVED"
        ? managerDecision.decided_by_user_id
        : undefined,
    managerReturnedAt: managerReturn?.created_at.toISOString(),
    managerReturnedById: managerReturn?.actor_user_id ?? undefined,
    managerReturnRemarks: managerReturn?.reason_text ?? undefined,
    directorReviewedAt:
      directorDecision?.decision_code === "APPROVED"
        ? directorDecision.created_at.toISOString()
        : undefined,
    directorReviewedById:
      directorDecision?.decision_code === "APPROVED"
        ? directorDecision.decided_by_user_id
        : undefined,
    directorReturnedAt: directorReturn?.created_at.toISOString(),
    directorReturnedById: directorReturn?.actor_user_id ?? undefined,
    directorReturnRemarks: directorReturn?.reason_text ?? undefined,
    financeProcessedAt: paymentProcessed?.created_at.toISOString(),
    financeProcessedById: paymentProcessed?.actor_user_id ?? undefined,
    financeVerifiedAt: complete?.created_at.toISOString(),
    submittedAt,
    paymentProofDueAt: paymentVoucherProofDueAt(submittedAt),
    paymentProofUploadedAt: firstProof?.created_at.toISOString(),
    bankApprovedAt: transition("APPROVED_IN_BANK")?.created_at.toISOString(),
    bankApprovedById:
      transition("APPROVED_IN_BANK")?.actor_user_id ?? undefined,
    financeVerifiedById: complete?.actor_user_id ?? undefined,
    financePaymentDate:
      typeof paymentMetadata?.paymentDate === "string"
        ? paymentMetadata.paymentDate
        : typeof proofMetadata?.paymentDate === "string"
          ? proofMetadata.paymentDate
          : undefined,
    financePaymentReference:
      typeof paymentMetadata?.paymentReference === "string"
        ? paymentMetadata.paymentReference
        : typeof proofMetadata?.paymentReference === "string"
          ? proofMetadata.paymentReference
          : undefined,
    financeTransactionProof: isObject(proofMetadata?.transactionProof)
      ? (proofMetadata.transactionProof as unknown as PaymentRequestDocument)
      : undefined,
    financeReturnedAt: financeReturn?.created_at.toISOString(),
    financeReturnedById: financeReturn?.actor_user_id ?? undefined,
    financeReturnRemarks: financeReturn?.reason_text ?? undefined,
    rejectedAt: rejection?.created_at.toISOString(),
    rejectedById: rejection?.actor_user_id ?? undefined,
    rejectionReason: rejection?.reason_text ?? undefined,
    closedAt: record.closed_at?.toISOString(),
    createdAt: record.created_at.toISOString(),
    updatedAt: record.updated_at.toISOString(),
  };
}

async function nextNumber(
  tx: Prisma.TransactionClient,
  organizationId: string,
  now: Date,
) {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;
  const shortYear = String(year).slice(-2);
  const sequence = await tx.documentSequence.upsert({
    where: {
      organization_id_payment_type_year_month: {
        organization_id: organizationId,
        payment_type: PaymentType.INVOICE_PAYMENT,
        year,
        month,
      },
    },
    create: {
      organization_id: organizationId,
      payment_type: PaymentType.INVOICE_PAYMENT,
      year,
      month,
      prefix: "IV",
      last_sequence: 1,
    },
    update: { last_sequence: { increment: 1 } },
  });
  return `IV${shortYear}-${String(month).padStart(2, "0")}-${String(sequence.last_sequence).padStart(2, "0")}`;
}

export async function listInvoicePaymentsFromDatabase(scope?: {
  role: "staff" | "manager" | "director" | "finance";
  userId: string;
  includeAll?: boolean;
  organizationId?: string;
}) {
  const mapped = (
    await prisma.submission.findMany({
      where: {
        payment_type: PaymentType.INVOICE_PAYMENT,
        ...(scope?.organizationId
          ? { organization_id: scope.organizationId }
          : {}),
      },
      include,
      orderBy: { updated_at: "desc" },
    })
  ).map(map);
  if (!scope) return mapped;
  if (scope.role === "staff")
    return mapped.filter((item) => item.staffId === scope.userId);
  if (scope.role === "manager")
    return mapped.filter((item) => item.managerApproverId === scope.userId);
  if (scope.role === "director")
    return mapped.filter(
      (item) =>
        item.directorApproverId === scope.userId && item.status !== "DRAFT",
    );
  if (scope.includeAll) return mapped;
  return mapped.filter(
    (item) =>
      ([
        "PENDING_FINANCE_REVIEW",
        "PAYMENT_PROCESSED",
        "APPROVED_IN_BANK",
        "TRANSACTION_PROOF_UPLOADED",
        "COMPLETED",
      ].includes(item.status) &&
        item.staffId !== scope.userId) ||
      (Boolean(item.financeReturnedAt) && item.staffId !== scope.userId),
  );
}

export async function getInvoicePaymentFromDatabase(id: string) {
  const record = await prisma.submission.findFirst({
    where: {
      payment_type: PaymentType.INVOICE_PAYMENT,
      OR: [{ id }, { submission_number: id }],
    },
    include,
  });
  return record ? map(record) : null;
}

async function requireInvoiceMember(
  tx: Prisma.TransactionClient,
  organizationId: string,
  userId: string,
  role?: "DIRECTOR" | "FINANCE_ADMIN",
) {
  const member = await tx.userOrgMembership.findFirst({
    where: {
      organization_id: organizationId,
      user_id: userId,
      is_active: true,
      membership_status: "ACTIVE",
      ...(role ? { roles: { some: { role } } } : {}),
    },
    select: { id: true },
  });
  if (!member)
    throw new Error(
      `An active ${role ?? "requester"} membership in this organization is required.`,
    );
  return member;
}
async function requireInvoiceManager(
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
}
async function invoiceNotice(
  tx: Prisma.TransactionClient,
  record: {
    id: string;
    submission_number: string | null;
    organization_id: string;
  },
  recipientId: string,
  actorId: string,
  event: string,
  title: string,
  message: string,
) {
  const id = `invoice:${record.id}:${event}:${recipientId}`;
  await tx.inAppNotification.upsert({
    where: { id },
    create: {
      id,
      recipient_id: recipientId,
      actor_id: actorId,
      type: `INVOICE_PAYMENT_${event.toUpperCase()}`,
      entity_type: "INVOICE_PAYMENT",
      entity_id: record.id,
      reference_number: record.submission_number ?? record.id,
      title,
      message,
      href: `/beta/payment-records/invoice-payments/${encodeURIComponent(record.id)}`,
    },
    update: {},
  });
}
async function notifyInvoiceFinance(
  tx: Prisma.TransactionClient,
  record:
    | Stored
    | {
        id: string;
        submission_number: string | null;
        organization_id: string;
        submitted_by_id: string;
      },
  actorId: string,
  managerId: string,
) {
  await invoiceNotice(
    tx,
    record,
    managerId,
    actorId,
    "manager_notified",
    "Invoice Payment — for information",
    "The Director approved this request. Finance will verify and process it.",
  );
  const members = await tx.userOrgMembership.findMany({
    where: {
      organization_id: record.organization_id,
      user_id: { not: record.submitted_by_id },
      is_active: true,
      membership_status: "ACTIVE",
      roles: { some: { role: "FINANCE_ADMIN" } },
    },
    select: { user_id: true },
  });
  for (const member of members)
    await invoiceNotice(
      tx,
      record,
      member.user_id,
      actorId,
      "finance_ready",
      "Invoice Payment requires Finance processing",
      "The request is approved and ready for Finance verification. A requester cannot process their own request.",
    );
}

export async function createInvoicePaymentInDatabase(
  rawInput: CreateInvoicePaymentRequestInput,
  actor?: Pick<EstuarySessionUser, "userId" | "organizationId" | "developer">,
) {
  if (
    rawInput.requestedAmount <= 0 ||
    rawInput.requestedAmount > rawInput.invoiceTotal
  )
    throw new Error("Enter a valid requested amount.");
  const now = new Date();
  return prisma.$transaction(
    async (tx) => {
      const configured = await readPaymentWorkflowSettings(
        tx,
        rawInput.organizationId,
        "share",
      );
      const workflow: InvoiceWorkflowSnapshot = {
        version: 1,
        ...INVOICE_WORKFLOW,
        managerApprovalEnabled: configured.managerApproval.INVOICE_PAYMENT,
      };
      const subprojectChoices = await loadInvoiceSubprojects(
        tx,
        rawInput.organizationId,
        rawInput.projectName,
      );
      const projectSubproject = validateInvoiceSubproject(
        subprojectChoices,
        rawInput.projectSubCode,
      );
      const projectManagerId = await singleProgrammeManagerId(
        tx,
        rawInput.organizationId,
        [rawInput.projectName],
      );
      const developerManagerId = "estuary-developer-manager";
      const developerChoice =
        rawInput.managerApproverId === developerManagerId &&
        projectManagerId !== developerManagerId;
      const developerOverride = Boolean(
        developerChoice &&
        actor?.developer &&
        actor.userId === rawInput.staffId &&
        actor.organizationId === rawInput.organizationId,
      );
      if (developerChoice && rawInput.staffId === developerManagerId)
        throw new Error(
          "Choose another Manager; you cannot approve your own Invoice.",
        );
      if (
        developerChoice &&
        !developerOverride &&
        projectManagerId !== rawInput.staffId
      )
        throw new Error(
          "The Developer Test Manager override is available only to authenticated developer test accounts.",
        );
      const managerApproverId = developerOverride
        ? developerManagerId
        : projectManagerId === rawInput.staffId
          ? rawInput.managerApproverId
          : projectManagerId;
      if (!managerApproverId || managerApproverId === rawInput.staffId)
        throw new Error(
          "Choose another Manager to receive this request's notification.",
        );
      if (developerOverride || projectManagerId === rawInput.staffId)
        await requireInvoiceManager(
          tx,
          rawInput.organizationId,
          managerApproverId,
        );
      await requireInvoiceMember(tx, rawInput.organizationId, rawInput.staffId);
      await requireInvoiceMember(
        tx,
        rawInput.organizationId,
        rawInput.directorApproverId,
        "DIRECTOR",
      );
      assertInvoiceDifferentActor(
        rawInput.staffId,
        rawInput.directorApproverId,
        "Director",
      );
      const input: Snapshot = {
        ...rawInput,
        projectName: subprojectChoices.projectCode,
        projectSubCode: projectSubproject.suffix,
        projectSubproject,
        managerApproverId,
        workflow,
      };
      const firstState = invoiceInitialState(workflow);
      const steps = [
        ...(workflow.managerApprovalEnabled
          ? [
              {
                required_role: "MANAGER" as const,
                assigned_user_id: managerApproverId,
              },
            ]
          : []),
        ...(workflow.directorApprovalEnabled
          ? [
              {
                required_role: "DIRECTOR" as const,
                assigned_user_id: input.directorApproverId,
              },
            ]
          : []),
      ];
      const [organization, staff, director] = await Promise.all([
        tx.organization.findUnique({
          where: { id: input.organizationId },
          select: { id: true },
        }),
        tx.user.findUnique({
          where: { id: input.staffId },
          select: { id: true },
        }),
        tx.user.findUnique({
          where: { id: input.directorApproverId },
          select: { id: true },
        }),
      ]);
      if (!organization || !staff || !director)
        throw new Error(
          "Organization, requester or Director was not found in PostgreSQL.",
        );
      const requestNumber = await nextNumber(
        tx,
        input.organizationId,
        new Date(`${input.requestDate}T12:00:00Z`),
      );
      const record = await tx.submission.create({
        data: {
          organization_id: input.organizationId,
          payment_type: PaymentType.INVOICE_PAYMENT,
          current_state_code: firstState,
          current_state_group: StateGroup.IN_REVIEW,
          current_assignee_id: steps[0]?.assigned_user_id ?? null,
          submission_number: requestNumber,
          submitted_by_id: input.staffId,
          submitted_at: now,
          total_amount: new Prisma.Decimal(input.requestedAmount.toFixed(2)),
          currency: "MYR",
          description: input.purpose,
          invoice_detail: {
            create: {
              vendor_name: input.vendorName,
              payment_mode:
                input.transferType === "GIRO"
                  ? PaymentMode.IBG
                  : PaymentMode.DUITNOW,
            },
          },
          lines: {
            create: {
              line_number: 1,
              description: input.title,
              amount: new Prisma.Decimal(input.requestedAmount.toFixed(2)),
              project_id: subprojectChoices.projectId,
            },
          },
          approval_steps: {
            create: steps.map((step, index) => ({
              ...step,
              step_number: index + 1,
              status_code: index === 0 ? "ACTIVE" : "PENDING",
            })),
          },
          transitions: {
            create: {
              from_state_code: "NONE",
              action_code: "CREATE",
              to_state_code: firstState,
              actor_type: ActorType.INTERNAL_USER,
              actor_user_id: input.staffId,
              metadata_json: { snapshot: input } as Prisma.InputJsonValue,
            },
          },
        },
        include,
      });
      await tx.auditEvent.create({
        data: {
          organization_id: input.organizationId,
          submission_id: record.id,
          event_type: "invoice_payment.submitted",
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: input.staffId,
          payload_json: {
            requestNumber,
            totalAmount: input.requestedAmount.toFixed(2),
            managerApproverId,
            projectAssignedManagerId: projectManagerId,
            managerSelectionSource: developerOverride
              ? "DEVELOPER_TEST"
              : projectManagerId === rawInput.staffId
                ? "ALTERNATE"
                : "PROJECT",
            ...(developerOverride
              ? { developerSignedInUserId: actor!.developer!.signedInUserId }
              : {}),
          },
        },
      });
      if (steps[0])
        await invoiceNotice(
          tx,
          record,
          steps[0].assigned_user_id,
          input.staffId,
          "submitted",
          "Invoice Payment requires approval",
          workflow.managerApprovalEnabled
            ? "A new Invoice Payment is waiting for Manager approval before Director review."
            : "A new Invoice Payment is waiting for Director approval.",
        );
      else
        await notifyInvoiceFinance(
          tx,
          record,
          input.staffId,
          managerApproverId,
        );
      return map(record);
    },
    { timeout: 15_000 },
  );
}

export async function resubmitInvoicePaymentInDatabase(
  id: string,
  input: CreateInvoicePaymentRequestInput,
): Promise<InvoicePaymentRequestRecord> {
  void id;
  void input;
  throw new Error(INVOICE_REJECTION_MESSAGE);
}

async function approvalAction(
  id: string,
  actorId: string,
  role: "MANAGER" | "DIRECTOR",
  approved: boolean,
  reason?: string,
) {
  const actionCode = approved ? `REVIEW_BY_${role}` : `REJECT_BY_${role}`;
  const cleanReason = reason?.trim();
  if (!approved && (!cleanReason || cleanReason.length < 5))
    throw new Error(
      "Enter a clear rejection reason of at least five characters.",
    );
  return bankTransaction(
    async (tx) => {
      await assertBankReservation(tx, id);
      const current = await tx.submission.findFirst({
        where: { id, payment_type: PaymentType.INVOICE_PAYMENT },
        include,
      });
      if (!current) throw new Error("Invoice Payment could not be found.");
      const workflow = invoiceWorkflow(snapshot(current));
      const enabled =
        role === "MANAGER"
          ? workflow.managerApprovalEnabled
          : workflow.directorApprovalEnabled;
      if (!enabled)
        throw new Error(
          `${role} request approval is disabled for this Invoice. Managers are notified only.`,
        );
      const to = approved
        ? role === "MANAGER" && workflow.directorApprovalEnabled
          ? "PENDING_DIRECTOR_REVIEW"
          : "PENDING_FINANCE_REVIEW"
        : "REJECTED";
      if (
        !invoiceCanReview(
          current.current_state_code,
          role.toLowerCase() as "manager" | "director",
          workflow,
        )
      )
        throw new Error(
          "This Invoice Payment is no longer waiting for this approval stage.",
        );
      if (current.submitted_by_id === actorId)
        throw new Error(
          "A requester cannot approve or reject their own Invoice Payment.",
        );
      if (role === "DIRECTOR")
        await requireInvoiceMember(
          tx,
          current.organization_id,
          actorId,
          "DIRECTOR",
        );
      else await requireInvoiceManager(tx, current.organization_id, actorId);
      const step = current.approval_steps.find(
        (item) =>
          item.required_role === role &&
          ["ACTIVE", "PENDING"].includes(item.status_code),
      );
      if (!step) throw new Error(`Active ${role} workflow step is missing.`);
      if (step.assigned_user_id !== actorId)
        throw new Error(
          "This Invoice Payment is assigned to another reviewer.",
        );
      await tx.approvalDecision.create({
        data: {
          approval_step_id: step.id,
          decision_code: approved ? "APPROVED" : "REJECTED",
          decided_by_user_id: actorId,
          reason_text: cleanReason,
        },
      });
      await tx.approvalStep.update({
        where: { id: step.id },
        data: { status_code: "COMPLETE" },
      });
      const directorStep = current.approval_steps.find(
        (item) => item.required_role === "DIRECTOR",
      );
      const nextAssignee =
        approved && to === "PENDING_DIRECTOR_REVIEW"
          ? (directorStep?.assigned_user_id ?? null)
          : null;
      if (approved && to === "PENDING_DIRECTOR_REVIEW")
        await tx.approvalStep.updateMany({
          where: { submission_id: id, required_role: "DIRECTOR" },
          data: { status_code: "ACTIVE" },
        });
      await tx.submissionTransition.create({
        data: {
          submission_id: id,
          from_state_code: current.current_state_code,
          action_code: actionCode,
          to_state_code: to,
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: actorId,
          reason_text: cleanReason,
        },
      });
      await tx.submission.update({
        where: { id },
        data: {
          current_state_code: to,
          current_state_group: approved
            ? to === "PENDING_DIRECTOR_REVIEW"
              ? StateGroup.IN_REVIEW
              : StateGroup.PENDING_VERIFICATION
            : StateGroup.REJECTED,
          current_assignee_id: nextAssignee,
          closed_at: approved ? null : new Date(),
        },
      });
      await tx.auditEvent.create({
        data: {
          organization_id: current.organization_id,
          submission_id: id,
          event_type: `invoice_payment.${actionCode.toLowerCase()}`,
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: actorId,
          payload_json: cleanReason ? { reason: cleanReason } : undefined,
        },
      });
      const details = snapshot(
        await tx.submission.findUniqueOrThrow({ where: { id }, include }),
      );
      if (!approved)
        await invoiceNotice(
          tx,
          current,
          current.submitted_by_id,
          actorId,
          "rejected",
          "Invoice Payment rejected",
          `${cleanReason} ${INVOICE_REJECTION_MESSAGE}`,
        );
      else if (to === "PENDING_FINANCE_REVIEW")
        await notifyInvoiceFinance(
          tx,
          current,
          actorId,
          details.managerApproverId,
        );
      else if (nextAssignee)
        await invoiceNotice(
          tx,
          current,
          nextAssignee,
          actorId,
          "director_ready",
          "Invoice Payment requires Director approval",
          "The Manager approved this request for Director review.",
        );
      return map(
        await tx.submission.findUniqueOrThrow({ where: { id }, include }),
      );
    },
    { timeout: 15_000 },
  );
}

export const reviewInvoicePaymentByManagerInDatabase = (
  id: string,
  actorId: string,
) => approvalAction(id, actorId, "MANAGER", true);
export const returnInvoicePaymentByManagerInDatabase = (
  id: string,
  actorId: string,
  reason: string,
) => approvalAction(id, actorId, "MANAGER", false, reason);
export const reviewInvoicePaymentByDirectorInDatabase = (
  id: string,
  actorId: string,
) => approvalAction(id, actorId, "DIRECTOR", true);
export const returnInvoicePaymentByDirectorInDatabase = (
  id: string,
  actorId: string,
  reason: string,
) => approvalAction(id, actorId, "DIRECTOR", false, reason);

export async function processInvoicePaymentByFinanceInDatabase(
  id: string,
  financeId: string,
  paymentDate: string,
  paymentReference: string,
) {
  if (!paymentDate || !paymentReference.trim())
    throw new Error("Payment date and reference are required.");
  return bankTransaction(
    async (tx) => {
      await assertBankReservation(tx, id);
      const current = await tx.submission.findFirst({
        where: { id, payment_type: PaymentType.INVOICE_PAYMENT },
      });
      if (!current) throw new Error("Invoice Payment could not be found.");
      await requireInvoiceMember(
        tx,
        current.organization_id,
        financeId,
        "FINANCE_ADMIN",
      );
      assertInvoiceDifferentActor(
        current.submitted_by_id,
        financeId,
        "Finance",
      );
      if (current.current_state_code !== "PENDING_FINANCE_REVIEW")
        throw new Error(
          "This Invoice Payment is no longer awaiting Finance verification.",
        );
      await tx.submissionTransition.create({
        data: {
          submission_id: id,
          from_state_code: current.current_state_code,
          action_code: "PAYMENT_PROCESSED",
          to_state_code: "PAYMENT_PROCESSED",
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: financeId,
          metadata_json: {
            paymentDate,
            paymentReference: paymentReference.trim(),
          } as Prisma.InputJsonValue,
        },
      });
      await tx.submission.update({
        where: { id },
        data: {
          current_state_code: "PAYMENT_PROCESSED",
          current_state_group: StateGroup.PENDING_VERIFICATION,
          current_assignee_id: financeId,
        },
      });
      return map(
        await tx.submission.findUniqueOrThrow({ where: { id }, include }),
      );
    },
    { timeout: 15_000 },
  );
}

export async function decideInvoicePaymentInBankInDatabase(
  id: string,
  directorId: string,
  decision: "APPROVED_IN_BANK" | "RETURN_TO_FINANCE",
  reason?: string,
) {
  return prisma.$transaction(async (tx) => {
    const current = await tx.submission.findFirst({
      where: { id, payment_type: PaymentType.INVOICE_PAYMENT },
      include,
    });
    if (!current || current.current_state_code !== "PAYMENT_PROCESSED") {
      throw new Error(
        "Only a processed Invoice Payment waiting for bank approval can be decided.",
      );
    }
    await requireInvoiceMember(
      tx,
      current.organization_id,
      directorId,
      "DIRECTOR",
    );
    assertInvoiceDifferentActor(
      current.submitted_by_id,
      directorId,
      "Director",
    );
    if (snapshot(current).directorApproverId !== directorId) {
      throw new Error(
        "Only the assigned Director can decide this bank payment.",
      );
    }
    if (decision === "RETURN_TO_FINANCE" && (reason?.trim().length ?? 0) < 5) {
      throw new Error(
        "Enter a clear reason for returning the payment to Finance.",
      );
    }
    const nextState =
      decision === "APPROVED_IN_BANK"
        ? "APPROVED_IN_BANK"
        : "PENDING_FINANCE_REVIEW";
    const financeActor = [...current.transitions]
      .reverse()
      .find((item) => item.action_code === "PAYMENT_PROCESSED")?.actor_user_id;
    await tx.submissionTransition.create({
      data: {
        submission_id: id,
        from_state_code: "PAYMENT_PROCESSED",
        action_code: decision,
        to_state_code: nextState,
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: directorId,
        reason_text: reason?.trim(),
      },
    });
    await tx.submission.update({
      where: { id },
      data: {
        current_state_code: nextState,
        current_state_group: StateGroup.PENDING_VERIFICATION,
        current_assignee_id: financeActor ?? null,
      },
    });
    await tx.auditEvent.create({
      data: {
        organization_id: current.organization_id,
        submission_id: id,
        event_type: `invoice_payment.${decision.toLowerCase()}`,
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: directorId,
        payload_json: { reason: reason?.trim() ?? null },
      },
    });
    return map(
      await tx.submission.findUniqueOrThrow({ where: { id }, include }),
    );
  });
}

/** Check attachment representation and size before changing payment state. */
function validateInvoiceTransactionProof(proof: PaymentRequestDocument) {
  const invalid = () => new Error("Upload a valid PDF, PNG or JPEG transaction proof (maximum 10 MB).");
  if (!proof || typeof proof.dataUrl !== "string" || !proof.id?.trim() || !proof.fileName?.trim()) throw invalid();
  const match = /^data:(application\/pdf|image\/png|image\/jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(proof.dataUrl);
  if (!match || match[1] !== proof.mimeType) throw invalid();
  const encoded = match[2];
  if (encoded.length > 4 * Math.ceil(10 * 1024 * 1024 / 3) || encoded.length % 4 !== 0) throw invalid();
  const bytes = Buffer.from(encoded, "base64");
  if (!bytes.length || bytes.length > 10 * 1024 * 1024 || bytes.length !== proof.size || bytes.toString("base64") !== encoded) throw invalid();
  const valid = proof.mimeType === "application/pdf"
    ? /\.pdf$/i.test(proof.fileName) && bytes.subarray(0, 5).toString("ascii") === "%PDF-" && bytes.subarray(-1024).includes(Buffer.from("%%EOF"))
    : proof.mimeType === "image/png"
      ? /\.png$/i.test(proof.fileName) && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) && bytes.subarray(-8, -4).toString("ascii") === "IEND"
      : /\.jpe?g$/i.test(proof.fileName) && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 && bytes[bytes.length - 2] === 255 && bytes[bytes.length - 1] === 217;
  if (!valid) throw invalid();
}

export async function uploadInvoicePaymentProofByFinanceInDatabase(
  id: string,
  financeId: string,
  transactionProof: PaymentRequestDocument,
) {
  validateInvoiceTransactionProof(transactionProof);
  return prisma.$transaction(
    async (tx) => {
      const current = await tx.submission.findFirst({
        where: { id, payment_type: PaymentType.INVOICE_PAYMENT },
        include,
      });
      if (!current) throw new Error("Invoice Payment could not be found.");
      await requireInvoiceMember(
        tx,
        current.organization_id,
        financeId,
        "FINANCE_ADMIN",
      );
      assertInvoiceDifferentActor(
        current.submitted_by_id,
        financeId,
        "Finance",
      );
      if (current.current_state_code !== "APPROVED_IN_BANK")
        throw new Error(
          "Director bank approval is required before uploading transaction proof.",
        );
      await tx.submissionTransition.create({
        data: {
          submission_id: id,
          from_state_code: "APPROVED_IN_BANK",
          action_code: "UPLOAD_TRANSACTION_PROOF",
          to_state_code: "TRANSACTION_PROOF_UPLOADED",
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: financeId,
          metadata_json: {
            transactionProof,
          } as unknown as Prisma.InputJsonValue,
        },
      });
      const finish = invoiceWorkflow(snapshot(current)).completeOnProofUpload;
      if (finish) {
        await tx.submissionTransition.create({
          data: {
            submission_id: id,
            from_state_code: "TRANSACTION_PROOF_UPLOADED",
            action_code: "COMPLETE",
            to_state_code: "COMPLETED",
            actor_type: ActorType.INTERNAL_USER,
            actor_user_id: financeId,
          },
        });
        await tx.auditEvent.create({
          data: {
            organization_id: current.organization_id,
            submission_id: id,
            event_type: "invoice_payment.finance_completed",
            actor_type: ActorType.INTERNAL_USER,
            actor_user_id: financeId,
          },
        });
        await invoiceNotice(
          tx,
          current,
          current.submitted_by_id,
          financeId,
          "completed",
          "Invoice Payment completed",
          "Finance uploaded the transaction proof and completed this Invoice Payment.",
        );
      }
      await tx.submission.update({
        where: { id },
        data: {
          current_state_code: finish
            ? "COMPLETED"
            : "TRANSACTION_PROOF_UPLOADED",
          current_state_group: finish
            ? StateGroup.COMPLETE
            : StateGroup.PENDING_VERIFICATION,
          current_assignee_id: finish ? null : financeId,
          closed_at: finish ? new Date() : null,
        },
      });
      return map(
        await tx.submission.findUniqueOrThrow({ where: { id }, include }),
      );
    },
    { timeout: 15_000 },
  );
}

export async function completeInvoicePaymentByFinanceInDatabase(
  id: string,
  financeId: string,
) {
  return prisma.$transaction(
    async (tx) => {
      const current = await tx.submission.findFirst({
        where: { id, payment_type: PaymentType.INVOICE_PAYMENT },
      });
      if (!current) throw new Error("Invoice Payment could not be found.");
      await requireInvoiceMember(
        tx,
        current.organization_id,
        financeId,
        "FINANCE_ADMIN",
      );
      assertInvoiceDifferentActor(
        current.submitted_by_id,
        financeId,
        "Finance",
      );
      if (current.current_state_code === "COMPLETED")
        return map(
          await tx.submission.findUniqueOrThrow({ where: { id }, include }),
        );
      if (current.current_state_code !== "TRANSACTION_PROOF_UPLOADED")
        throw new Error(
          "Upload the payment transaction proof before completing this Invoice Payment.",
        );
      await tx.submissionTransition.create({
        data: {
          submission_id: id,
          from_state_code: "TRANSACTION_PROOF_UPLOADED",
          action_code: "COMPLETE",
          to_state_code: "COMPLETED",
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: financeId,
        },
      });
      await tx.submission.update({
        where: { id },
        data: {
          current_state_code: "COMPLETED",
          current_state_group: StateGroup.COMPLETE,
          current_assignee_id: null,
          closed_at: new Date(),
        },
      });
      await tx.auditEvent.create({
        data: {
          organization_id: current.organization_id,
          submission_id: id,
          event_type: "invoice_payment.finance_completed",
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: financeId,
        },
      });
      return map(
        await tx.submission.findUniqueOrThrow({ where: { id }, include }),
      );
    },
    { timeout: 15_000 },
  );
}

async function financeAction(
  id: string,
  financeId: string,
  complete: boolean,
  reason?: string,
) {
  const cleanReason = reason?.trim();
  if (!complete && (!cleanReason || cleanReason.length < 5))
    throw new Error(
      "Enter a clear rejection reason of at least five characters.",
    );
  return bankTransaction(
    async (tx) => {
      await assertBankReservation(tx, id);
      const current = await tx.submission.findFirst({
        where: { id, payment_type: PaymentType.INVOICE_PAYMENT },
      });
      if (!current) throw new Error("Invoice Payment could not be found.");
      await requireInvoiceMember(
        tx,
        current.organization_id,
        financeId,
        "FINANCE_ADMIN",
      );
      assertInvoiceDifferentActor(
        current.submitted_by_id,
        financeId,
        "Finance",
      );
      if (
        !["PENDING_FINANCE_REVIEW", "PAYMENT_PROCESSED"].includes(
          current.current_state_code,
        )
      )
        throw new Error(
          "This Invoice Payment can no longer be rejected by Finance.",
        );
      const to = complete ? "COMPLETED" : "REJECTED";
      const actionCode = complete ? "COMPLETE" : "REJECT_BY_FINANCE";
      await tx.submissionTransition.create({
        data: {
          submission_id: id,
          from_state_code: current.current_state_code,
          action_code: actionCode,
          to_state_code: to,
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: financeId,
          reason_text: cleanReason,
        },
      });
      await tx.submission.update({
        where: { id },
        data: {
          current_state_code: to,
          current_state_group: complete
            ? StateGroup.COMPLETE
            : StateGroup.REJECTED,
          current_assignee_id: null,
          closed_at: new Date(),
        },
      });
      await tx.auditEvent.create({
        data: {
          organization_id: current.organization_id,
          submission_id: id,
          event_type: complete
            ? "invoice_payment.finance_completed"
            : "invoice_payment.rejected_by_finance",
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: financeId,
          payload_json: cleanReason ? { reason: cleanReason } : undefined,
        },
      });
      if (!complete)
        await invoiceNotice(
          tx,
          current,
          current.submitted_by_id,
          financeId,
          "rejected",
          "Invoice Payment rejected",
          `${cleanReason} ${INVOICE_REJECTION_MESSAGE}`,
        );
      return map(
        await tx.submission.findUniqueOrThrow({ where: { id }, include }),
      );
    },
    { timeout: 15_000 },
  );
}

export const returnInvoicePaymentByFinanceInDatabase = (
  id: string,
  financeId: string,
  reason: string,
) => financeAction(id, financeId, false, reason);
