import {
  bankTransaction,
  assertBankReservation,
} from "@/features/payment-request/finance-slack/finance-bank-reservation";
import { ActorType, PaymentType, Prisma, StateGroup } from "@prisma/client";

import type { DashboardSummaryRecord } from "@/domain/dashboard/types";
import { findActiveRequesterProfile } from "@/data/employees/requester-profile";
import type { SessionBetaRole } from "@/lib/auth/types";
import { singleProgrammeManagerId } from "@/data/payment-requests/shared/programme-managers";
import { prisma } from "@/lib/db/prisma";
import { travelAllowancePaymentTarget } from "@/domain/payment-requests/travel-allowance/payment-timing";
import type {
  CreateTravelAllowanceInput,
  PaymentRequestDocument,
  TravelAllowanceRecord,
} from "@/domain/payment-requests/travel-allowance/types";

const travelAllowanceInclude = {
  travel_detail: true,
  lines: {
    include: { project: true },
    orderBy: { line_number: "asc" as const },
  },
  transitions: {
    orderBy: { created_at: "asc" as const },
  },
  approval_steps: {
    include: { decision: true },
    orderBy: { step_number: "asc" as const },
  },
} satisfies Prisma.SubmissionInclude;

type StoredTravelAllowance = Prisma.SubmissionGetPayload<{
  include: typeof travelAllowanceInclude;
}>;

type TravelAllowanceSnapshot = CreateTravelAllowanceInput;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readSnapshot(record: StoredTravelAllowance): TravelAllowanceSnapshot {
  const created = [...record.transitions]
    .reverse()
    .find(
      (transition) =>
        transition.action_code === "CREATE" ||
        transition.action_code === "RESUBMIT",
    );
  const metadata = created?.metadata_json;

  if (!isRecord(metadata) || !isRecord(metadata.snapshot)) {
    throw new Error("Travel Allowance request details are incomplete.");
  }

  return metadata.snapshot as unknown as TravelAllowanceSnapshot;
}

async function mapTravelAllowance(record: StoredTravelAllowance): Promise<
  TravelAllowanceRecord & {
    financeProcessedAt?: string;
    financeProcessedById?: string;
    financeProofUploadedAt?: string;
  }
> {
  const financeProcessed = [...record.transitions]
    .reverse()
    .find((item) => item.action_code === "PAYMENT_PROCESSED");
  const snapshot = readSnapshot(record);
  const managerDecision = record.approval_steps.find(
    (step) => step.required_role === "MANAGER",
  )?.decision;
  const directorDecision = record.approval_steps.find(
    (step) => step.required_role === "DIRECTOR",
  )?.decision;
  const managerReturn = [...record.transitions]
    .reverse()
    .find((transition) => transition.action_code === "RETURN_BY_MANAGER");
  const directorReturn = [...record.transitions]
    .reverse()
    .find((transition) => transition.action_code === "RETURN_BY_DIRECTOR");
  const financeReturn = [...record.transitions]
    .reverse()
    .find((transition) => transition.action_code === "RETURN_BY_FINANCE");
  const financeComplete = [...record.transitions]
    .reverse()
    .find(
      (transition) => transition.action_code === "UPLOAD_TRANSACTION_PROOF",
    );
  const financeMetadata = isRecord(financeComplete?.metadata_json)
    ? financeComplete.metadata_json
    : undefined;
  let paymentTarget:
    | ReturnType<typeof travelAllowancePaymentTarget>
    | undefined;
  let paymentCalendarWarning: string | undefined;
  try {
    paymentTarget = travelAllowancePaymentTarget(
      snapshot.lines.map((line) => line.travelDate),
    );
  } catch (error) {
    paymentCalendarWarning =
      error instanceof Error ? error.message : "Payment target unavailable.";
  }

  return {
    ...snapshot,
    id: record.id,
    requestNumber:
      record.submission_number ?? `TA-DRAFT-${record.id.slice(-6)}`,
    requestType: "TRAVEL_ALLOWANCE",
    status: record.current_state_code as TravelAllowanceRecord["status"],
    totalAmount: Number(record.total_amount),
    paymentDueDate: paymentTarget?.dueDate ?? "",
    paymentDueAt: paymentTarget?.dueAt,
    paymentMadeAt: record.transitions
      .find((transition) => transition.action_code === "APPROVED_IN_BANK")
      ?.created_at.toISOString(),
    paymentCalendarWarning,

    managerReviewedAt: managerDecision?.created_at.toISOString(),
    managerReviewedById: managerDecision?.decided_by_user_id,
    managerReturnedAt: managerReturn?.created_at.toISOString(),
    managerReturnedById: managerReturn?.actor_user_id ?? undefined,
    managerReturnRemarks: managerReturn?.reason_text ?? undefined,
    directorReviewedAt: directorDecision?.created_at.toISOString(),
    directorReviewedById: directorDecision?.decided_by_user_id,
    directorReturnedAt: directorReturn?.created_at.toISOString(),
    directorReturnedById: directorReturn?.actor_user_id ?? undefined,
    directorReturnRemarks: directorReturn?.reason_text ?? undefined,
    financeVerifiedAt: financeComplete?.created_at.toISOString(),
    financeProcessedAt: financeProcessed?.created_at.toISOString(),
    financeProcessedById: financeProcessed?.actor_user_id ?? undefined,
    financeProofUploadedAt: financeComplete?.created_at.toISOString(),
    bankApprovedAt: [...record.transitions]
      .reverse()
      .find((transition) => transition.action_code === "APPROVED_IN_BANK")
      ?.created_at.toISOString(),
    bankApprovedById:
      [...record.transitions]
        .reverse()
        .find((transition) => transition.action_code === "APPROVED_IN_BANK")
        ?.actor_user_id ?? undefined,
    financeVerifiedById: financeComplete?.actor_user_id ?? undefined,
    financeReturnedAt: financeReturn?.created_at.toISOString(),
    financeReturnedById: financeReturn?.actor_user_id ?? undefined,
    financeReturnRemarks: financeReturn?.reason_text ?? undefined,
    financePaymentDate: record.travel_detail?.paid_at
      ?.toISOString()
      .slice(0, 10),
    financePaymentReference: record.travel_detail?.paid_reference ?? undefined,
    financeTransactionProof: isRecord(financeMetadata?.transactionProof)
      ? (financeMetadata.transactionProof as unknown as PaymentRequestDocument)
      : undefined,
    financeRemarks:
      typeof financeMetadata?.financeRemarks === "string"
        ? financeMetadata.financeRemarks
        : undefined,
    createdAt: record.created_at.toISOString(),
    updatedAt: record.updated_at.toISOString(),
  };
}

async function nextTravelAllowanceNumber(
  transaction: Prisma.TransactionClient,
  organizationId: string,
  now: Date,
) {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;
  const shortYear = String(year).slice(-2);
  const sequence = await transaction.documentSequence.upsert({
    where: {
      organization_id_payment_type_year_month: {
        organization_id: organizationId,
        payment_type: PaymentType.TRAVEL_ALLOWANCE,
        year,
        month,
      },
    },
    create: {
      organization_id: organizationId,
      payment_type: PaymentType.TRAVEL_ALLOWANCE,
      year,
      month,
      prefix: "TA",
      last_sequence: 1,
    },
    update: { last_sequence: { increment: 1 } },
  });

  return `TA${shortYear}-${String(month).padStart(2, "0")}-${String(sequence.last_sequence).padStart(2, "0")}`;
}

type TravelAllowanceViewer = {
  organizationId: string;
  role: SessionBetaRole;
  userId: string;
};

async function managedTravelProjects(viewer: TravelAllowanceViewer) {
  const now = new Date();
  const projects =
    viewer.role === "manager"
      ? await prisma.project.findMany({
          where: {
            organization_id: viewer.organizationId,
            is_active: true,
            is_archived: false,
            manager_assignments: {
              some: {
                is_active: true,
                effective_from: { lte: now },
                OR: [
                  { effective_until: null },
                  { effective_until: { gt: now } },
                ],
                membership: {
                  organization_id: viewer.organizationId,
                  user_id: viewer.userId,
                  is_active: true,
                  membership_status: "ACTIVE",
                },
              },
            },
          },
          select: { id: true, code: true },
        })
      : [];
  return {
    ids: new Set(projects.map((project) => project.id)),
    codes: new Set(
      projects.map((project) => project.code.trim().toUpperCase()),
    ),
  };
}

function canViewTravelAllowance(
  record: StoredTravelAllowance,
  viewer: TravelAllowanceViewer,
  projects: Awaited<ReturnType<typeof managedTravelProjects>>,
) {
  if (record.organization_id !== viewer.organizationId) return false;
  if (viewer.role === "finance" || record.submitted_by_id === viewer.userId)
    return true;
  if (viewer.role === "director")
    return record.travel_detail?.director_user_id === viewer.userId;

  const snapshot = readSnapshot(record);
  if (snapshot.lines.some((line) => line.employeeId === viewer.userId))
    return true;
  if (viewer.role !== "manager") return false;
  if (
    record.current_state_code === "PENDING_MANAGER_REVIEW" &&
    record.current_assignee_id === viewer.userId
  )
    return true;
  if (
    record.lines.some(
      (line) => line.project_id && projects.ids.has(line.project_id),
    )
  )
    return true;

  const linkedLineNumbers = new Set(
    record.lines
      .filter((line) => line.project_id)
      .map((line) => line.line_number),
  );
  return snapshot.lines.some(
    (line, index) =>
      !line.isOtherProject &&
      !linkedLineNumbers.has(index + 1) &&
      projects.codes.has(line.projectName.trim().toUpperCase()),
  );
}

async function visibleTravelAllowances(scope: TravelAllowanceViewer) {
  const [records, projects] = await Promise.all([
    prisma.submission.findMany({
      where: {
        payment_type: PaymentType.TRAVEL_ALLOWANCE,
        organization_id: scope.organizationId,
      },
      include: travelAllowanceInclude,
      orderBy: { updated_at: "desc" },
    }),
    managedTravelProjects(scope),
  ]);
  return records.filter((record) =>
    canViewTravelAllowance(record, scope, projects),
  );
}

export async function listManagerTravelAllowanceSummaries(
  scope: TravelAllowanceViewer,
): Promise<DashboardSummaryRecord[]> {
  const visible = await visibleTravelAllowances(scope);
  return visible.map((record) => {
    const snapshot = readSnapshot(record);
    const project = record.lines.find((line) => line.project)?.project;
    const savedCode = snapshot.lines.find(
      (line) => !line.isOtherProject,
    )?.projectName;
    return {
      id: record.id,
      reference: record.submission_number ?? `TA-DRAFT-${record.id.slice(-6)}`,
      paymentType: "TRAVEL_ALLOWANCE",
      requesterId: record.submitted_by_id,
      requesterName: snapshot.requesterName,
      status: record.current_state_code,
      amount: Number(record.total_amount),
      purpose: record.description ?? "",
      submittedAt: record.created_at.toISOString(),
      updatedAt: record.updated_at.toISOString(),
      projectCode: project?.code ?? savedCode,
      projectName: project?.name ?? savedCode,
      currentAssigneeId: record.current_assignee_id ?? undefined,
      approverIds: record.approval_steps.flatMap((step) =>
        step.assigned_user_id ? [step.assigned_user_id] : [],
      ),
      managerViewed: false,
      claimManagerPreviewed: false,
      claimDirectorPreviewed: false,
      recipientLinkIssued: false,
    };
  });
}

export async function listTravelAllowancesFromDatabase(
  scope: TravelAllowanceViewer & {
    month?: string;
    includeAll?: boolean;
    approvalOnly?: boolean;
  },
) {
  const visible = await visibleTravelAllowances(scope);
  if (scope.role === "manager" && scope.approvalOnly) {
    return Promise.all(
      visible
        .filter(
          (record) =>
            record.current_state_code === "PENDING_MANAGER_REVIEW" &&
            record.current_assignee_id === scope.userId,
        )
        .map(mapTravelAllowance),
    );
  }
  const mapped = await Promise.all(visible.map(mapTravelAllowance));
  if (scope.role === "finance") {
    return mapped.filter((record) => {
      if (scope.includeAll) return true;
      const visibleToFinance =
        record.status === "PENDING_FINANCE_VERIFICATION" ||
        [
          "PAYMENT_PROCESSED",
          "APPROVED_IN_BANK",
          "TRANSACTION_PROOF_UPLOADED",
        ].includes(record.status) ||
        record.status === "COMPLETED" ||
        Boolean(record.financeReturnedAt);
      const matchesMonth =
        !scope.month ||
        record.lines.some((line) => line.travelDate.startsWith(scope.month!));
      return visibleToFinance && matchesMonth;
    });
  }

  if (scope.role === "director") {
    return mapped.filter(
      (record) =>
        record.status !== "PENDING_MANAGER_REVIEW" &&
        !(
          record.status === "RETURNED_TO_STAFF" &&
          record.managerReturnedAt &&
          !record.directorReturnedAt
        ),
    );
  }
  return mapped;
}

export async function getTravelAllowanceFromDatabase(
  id: string,
  viewer: TravelAllowanceViewer,
) {
  const [record, projects] = await Promise.all([
    prisma.submission.findFirst({
      where: {
        payment_type: PaymentType.TRAVEL_ALLOWANCE,
        organization_id: viewer.organizationId,
        OR: [{ id }, { submission_number: id }],
      },
      include: travelAllowanceInclude,
    }),
    managedTravelProjects(viewer),
  ]);
  return record && canViewTravelAllowance(record, viewer, projects)
    ? mapTravelAllowance(record)
    : null;
}

export async function createTravelAllowanceInDatabase(
  rawInput: CreateTravelAllowanceInput,
) {
  const totalAmount = rawInput.lines.reduce(
    (sum, line) =>
      sum +
      line.meals.reduce(
        (mealTotal, meal) => mealTotal + (meal === "BREAKFAST" ? 10 : 20),
        0,
      ) +
      line.specialAllowance,
    0,
  );
  if (totalAmount <= 0) {
    throw new Error("Travel Allowance total must be greater than RM 0.00.");
  }

  const startDate = [...rawInput.lines]
    .map((line) => line.travelDate)
    .sort()[0];
  const endDate =
    [...rawInput.lines]
      .map((line) => line.travelDate)
      .sort()
      .at(-1) ?? startDate;
  const now = new Date();

  return prisma.$transaction(async (transaction) => {
    const managerApproverId = await singleProgrammeManagerId(
      transaction,
      rawInput.organizationId,
      rawInput.lines.map((line) => line.projectName),
    );
    const [organization, requester, director, profile] = await Promise.all([
      transaction.organization.findUnique({
        where: { id: rawInput.organizationId },
        select: { id: true },
      }),
      transaction.user.findUnique({
        where: { id: rawInput.requesterId },
        select: { id: true },
      }),
      transaction.user.findUnique({
        where: { id: rawInput.projectDirectorId },
        select: { id: true },
      }),
      findActiveRequesterProfile(
        transaction,
        rawInput.organizationId,
        rawInput.requesterId,
      ),
    ]);

    if (!organization)
      throw new Error("Travel Allowance organization was not found.");
    if (!requester)
      throw new Error("The Staff requester was not found in PostgreSQL.");
    if (!director)
      throw new Error("The assigned Director was not found in PostgreSQL.");
    const input = {
      ...rawInput,
      requesterPosition:
        profile?.position?.trim() || rawInput.requesterPosition,
      managerApproverId,
      managerApproverIds: [managerApproverId],
    };

    const projectCodes = [
      ...new Set(input.lines.map((line) => line.projectName)),
    ];
    const projects = await transaction.project.findMany({
      where: {
        organization_id: input.organizationId,
        code: { in: projectCodes },
      },
      select: { id: true, code: true },
    });
    const projectIdByCode = new Map(
      projects.map((project) => [project.code, project.id]),
    );
    const requestNumber = await nextTravelAllowanceNumber(
      transaction,
      input.organizationId,
      new Date(`${input.requestDate}T12:00:00Z`),
    );

    const initialState = "PENDING_DIRECTOR_APPROVAL";
    const initialAssigneeId = input.projectDirectorId;

    const record = await transaction.submission.create({
      data: {
        organization_id: input.organizationId,
        payment_type: PaymentType.TRAVEL_ALLOWANCE,
        current_state_code: initialState,
        current_state_group: StateGroup.IN_REVIEW,
        current_assignee_id: initialAssigneeId,
        submission_number: requestNumber,
        submitted_by_id: input.requesterId,
        submitted_at: now,
        total_amount: new Prisma.Decimal(totalAmount.toFixed(2)),
        currency: "MYR",
        description: `Travel Allowance for ${input.lines.length} travel ${input.lines.length === 1 ? "entry" : "entries"}`,
        travel_detail: {
          create: {
            purpose_text: input.remarks,
            travel_start_date: new Date(`${startDate}T12:00:00Z`),
            travel_end_date: new Date(`${endDate}T12:00:00Z`),
            manager_user_id: input.managerApproverId,
            director_user_id: input.projectDirectorId,
          },
        },
        lines: {
          create: input.lines.map((line, index) => ({
            line_number: index + 1,
            description: line.reason,
            amount: new Prisma.Decimal(
              (
                line.meals.reduce(
                  (sum, meal) => sum + (meal === "BREAKFAST" ? 10 : 20),
                  0,
                ) + line.specialAllowance
              ).toFixed(2),
            ),
            project_id: projectIdByCode.get(line.projectName),
          })),
        },
        approval_steps: {
          create: [
            {
              step_number: 1,
              required_role: "MANAGER",
              assigned_user_id: input.managerApproverId,
              status_code: "BYPASSED",
            },
            {
              step_number: 2,
              required_role: "DIRECTOR",
              assigned_user_id: input.projectDirectorId,
              status_code: "ACTIVE",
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
            metadata_json: { snapshot: input } as Prisma.InputJsonValue,
          },
        },
      },
      include: travelAllowanceInclude,
    });

    await transaction.auditEvent.create({
      data: {
        organization_id: input.organizationId,
        submission_id: record.id,
        event_type: "travel_allowance.submitted",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: input.requesterId,
        payload_json: {
          requestNumber,
          totalAmount: totalAmount.toFixed(2),
          managerId: input.managerApproverId,
          directorId: input.projectDirectorId,
          requesterRole: input.requesterRole,
        },
      },
    });

    return mapTravelAllowance(record);
  });
}

export async function resubmitTravelAllowanceInDatabase(
  id: string,
  rawInput: CreateTravelAllowanceInput,
) {
  const totalAmount = rawInput.lines.reduce(
    (sum, line) =>
      sum +
      line.meals.reduce(
        (mealTotal, meal) => mealTotal + (meal === "BREAKFAST" ? 10 : 20),
        0,
      ) +
      line.specialAllowance,
    0,
  );
  if (totalAmount <= 0)
    throw new Error("Travel Allowance total must be greater than RM 0.00.");

  const startDate = [...rawInput.lines]
    .map((line) => line.travelDate)
    .sort()[0];
  const endDate =
    [...rawInput.lines]
      .map((line) => line.travelDate)
      .sort()
      .at(-1) ?? startDate;

  return prisma.$transaction(
    async (transaction) => {
      const current = await transaction.submission.findFirst({
        where: { id, payment_type: PaymentType.TRAVEL_ALLOWANCE },
        include: { approval_steps: true },
      });
      if (!current) throw new Error("Travel Allowance could not be found.");
      if (current.current_state_code !== "RETURNED_TO_STAFF")
        throw new Error(
          "Only a Travel Allowance returned for correction can be edited.",
        );
      if (current.submitted_by_id !== rawInput.requesterId)
        throw new Error(
          "Only the original requester can edit this Travel Allowance.",
        );

      const managerApproverId = await singleProgrammeManagerId(
        transaction,
        current.organization_id,
        rawInput.lines.map((line) => line.projectName),
      );
      const [director, profile] = await Promise.all([
        transaction.user.findUnique({
          where: { id: rawInput.projectDirectorId },
          select: { id: true },
        }),
        findActiveRequesterProfile(
          transaction,
          current.organization_id,
          current.submitted_by_id,
        ),
      ]);
      if (!director)
        throw new Error("The assigned Director was not found in PostgreSQL.");
      const input = {
        ...rawInput,
        requesterPosition:
          profile?.position?.trim() || rawInput.requesterPosition,
        managerApproverId,
        managerApproverIds: [managerApproverId],
      };

      const projectCodes = [
        ...new Set(input.lines.map((line) => line.projectName)),
      ];
      const projects = await transaction.project.findMany({
        where: {
          organization_id: current.organization_id,
          code: { in: projectCodes },
        },
        select: { id: true, code: true },
      });
      const projectIdByCode = new Map(
        projects.map((project) => [project.code, project.id]),
      );
      const nextState = "PENDING_DIRECTOR_APPROVAL";
      const nextAssignee = input.projectDirectorId;

      const stepIds = current.approval_steps.map((step) => step.id);
      await transaction.approvalDecision.deleteMany({
        where: { approval_step_id: { in: stepIds } },
      });
      const managerStep = current.approval_steps.find(
        (step) => step.required_role === "MANAGER",
      );
      const directorStep = current.approval_steps.find(
        (step) => step.required_role === "DIRECTOR",
      );
      if (!managerStep || !directorStep)
        throw new Error("Travel Allowance approval steps are incomplete.");
      await transaction.approvalStep.update({
        where: { id: managerStep.id },
        data: {
          assigned_user_id: input.managerApproverId,
          status_code: "BYPASSED",
        },
      });
      await transaction.approvalStep.update({
        where: { id: directorStep.id },
        data: {
          assigned_user_id: input.projectDirectorId,
          status_code: "ACTIVE",
        },
      });

      await transaction.travelAllowanceDetail.update({
        where: { submission_id: id },
        data: {
          purpose_text: input.remarks,
          travel_start_date: new Date(`${startDate}T12:00:00Z`),
          travel_end_date: new Date(`${endDate}T12:00:00Z`),
          manager_user_id: input.managerApproverId,
          director_user_id: input.projectDirectorId,
          paid_at: null,
          paid_reference: null,
        },
      });
      await transaction.submissionLine.deleteMany({
        where: { submission_id: id },
      });
      await transaction.submissionLine.createMany({
        data: input.lines.map((line, index) => ({
          submission_id: id,
          line_number: index + 1,
          description: line.reason,
          amount: new Prisma.Decimal(
            (
              line.meals.reduce(
                (sum, meal) => sum + (meal === "BREAKFAST" ? 10 : 20),
                0,
              ) + line.specialAllowance
            ).toFixed(2),
          ),
          project_id: projectIdByCode.get(line.projectName),
        })),
      });
      await transaction.submissionTransition.create({
        data: {
          submission_id: id,
          from_state_code: "RETURNED_TO_STAFF",
          action_code: "RESUBMIT",
          to_state_code: nextState,
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: input.requesterId,
          metadata_json: { snapshot: input } as Prisma.InputJsonValue,
        },
      });
      await transaction.submission.update({
        where: { id },
        data: {
          current_state_code: nextState,
          current_state_group: StateGroup.IN_REVIEW,
          current_assignee_id: nextAssignee,
          total_amount: new Prisma.Decimal(totalAmount.toFixed(2)),
          description: `Travel Allowance for ${input.lines.length} travel ${input.lines.length === 1 ? "entry" : "entries"}`,
          submitted_at: new Date(),
          closed_at: null,
        },
      });
      await transaction.auditEvent.create({
        data: {
          organization_id: current.organization_id,
          submission_id: id,
          event_type: "travel_allowance.resubmitted",
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: input.requesterId,
          payload_json: {
            requestNumber: current.submission_number,
            totalAmount: totalAmount.toFixed(2),
            managerId: input.managerApproverId,
            directorId: input.projectDirectorId,
          },
        },
      });
      return mapTravelAllowance(
        await transaction.submission.findUniqueOrThrow({
          where: { id },
          include: travelAllowanceInclude,
        }),
      );
    },
    { timeout: 15_000 },
  );
}

export async function reviewTravelAllowanceByManagerInDatabase(
  id: string,
  managerId: string,
  organizationId: string,
) {
  return prisma.$transaction(async (transaction) => {
    const current = await transaction.submission.findFirst({
      where: {
        id,
        organization_id: organizationId,
        payment_type: PaymentType.TRAVEL_ALLOWANCE,
      },
      include: { travel_detail: true, approval_steps: true },
    });
    if (!current) throw new Error("Travel Allowance could not be found.");
    if (current.current_state_code !== "PENDING_MANAGER_REVIEW") {
      throw new Error(
        "This Travel Allowance is no longer awaiting Manager review.",
      );
    }
    if (current.current_assignee_id !== managerId) {
      throw new Error("This Travel Allowance is assigned to another Manager.");
    }
    const directorId = current.travel_detail?.director_user_id;
    if (!directorId)
      throw new Error("The assigned Project Director is missing.");
    const managerStep = current.approval_steps.find(
      (step) => step.required_role === "MANAGER",
    );
    const directorStep = current.approval_steps.find(
      (step) => step.required_role === "DIRECTOR",
    );
    if (!managerStep || !directorStep) {
      throw new Error("Travel Allowance approval steps are incomplete.");
    }

    await transaction.approvalDecision.create({
      data: {
        approval_step_id: managerStep.id,
        decision_code: "APPROVED",
        decided_by_user_id: managerId,
      },
    });
    await transaction.approvalStep.update({
      where: { id: managerStep.id },
      data: { status_code: "COMPLETE" },
    });
    await transaction.approvalStep.update({
      where: { id: directorStep.id },
      data: { status_code: "ACTIVE", assigned_user_id: directorId },
    });
    await transaction.submissionTransition.create({
      data: {
        submission_id: current.id,
        from_state_code: current.current_state_code,
        action_code: "REVIEW_BY_MANAGER",
        to_state_code: "PENDING_DIRECTOR_APPROVAL",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: managerId,
      },
    });
    await transaction.submission.update({
      where: { id: current.id },
      data: {
        current_state_code: "PENDING_DIRECTOR_APPROVAL",
        current_assignee_id: directorId,
      },
    });
    await transaction.auditEvent.create({
      data: {
        organization_id: current.organization_id,
        submission_id: current.id,
        event_type: "travel_allowance.manager_reviewed",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: managerId,
        payload_json: { directorId },
      },
    });

    const updated = await transaction.submission.findUniqueOrThrow({
      where: { id: current.id },
      include: travelAllowanceInclude,
    });
    return mapTravelAllowance(updated);
  });
}

export async function returnTravelAllowanceByManagerInDatabase(
  id: string,
  managerId: string,
  organizationId: string,
  reason: string,
) {
  const cleanReason = reason.trim();
  if (cleanReason.length < 5) {
    throw new Error("Enter a clear reason for returning the request.");
  }

  return prisma.$transaction(async (transaction) => {
    const current = await transaction.submission.findFirst({
      where: {
        id,
        organization_id: organizationId,
        payment_type: PaymentType.TRAVEL_ALLOWANCE,
      },
      include: { approval_steps: true },
    });
    if (!current) throw new Error("Travel Allowance could not be found.");
    if (current.current_state_code !== "PENDING_MANAGER_REVIEW") {
      throw new Error(
        "This Travel Allowance is no longer awaiting Manager review.",
      );
    }
    if (current.current_assignee_id !== managerId) {
      throw new Error("This Travel Allowance is assigned to another Manager.");
    }
    const managerStep = current.approval_steps.find(
      (step) => step.required_role === "MANAGER",
    );
    if (!managerStep) throw new Error("The Manager approval step is missing.");

    await transaction.approvalDecision.create({
      data: {
        approval_step_id: managerStep.id,
        decision_code: "REJECTED",
        decided_by_user_id: managerId,
        reason_text: cleanReason,
      },
    });
    await transaction.approvalStep.update({
      where: { id: managerStep.id },
      data: { status_code: "COMPLETE" },
    });
    await transaction.submissionTransition.create({
      data: {
        submission_id: current.id,
        from_state_code: current.current_state_code,
        action_code: "RETURN_BY_MANAGER",
        to_state_code: "RETURNED_TO_STAFF",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: managerId,
        reason_text: cleanReason,
      },
    });
    await transaction.submission.update({
      where: { id: current.id },
      data: {
        current_state_code: "RETURNED_TO_STAFF",
        current_state_group: StateGroup.REJECTED,
        current_assignee_id: current.submitted_by_id,
      },
    });
    await transaction.auditEvent.create({
      data: {
        organization_id: current.organization_id,
        submission_id: current.id,
        event_type: "travel_allowance.returned_by_manager",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: managerId,
        payload_json: { reason: cleanReason },
      },
    });

    const updated = await transaction.submission.findUniqueOrThrow({
      where: { id: current.id },
      include: travelAllowanceInclude,
    });
    return mapTravelAllowance(updated);
  });
}

export async function approveTravelAllowanceByDirectorInDatabase(
  id: string,
  directorId: string,
) {
  return prisma.$transaction(async (transaction) => {
    const current = await transaction.submission.findFirst({
      where: { id, payment_type: PaymentType.TRAVEL_ALLOWANCE },
      include: { approval_steps: true },
    });
    if (!current) throw new Error("Travel Allowance could not be found.");
    if (current.current_state_code !== "PENDING_DIRECTOR_APPROVAL") {
      throw new Error(
        "This Travel Allowance is no longer awaiting Director approval.",
      );
    }
    if (current.current_assignee_id !== directorId) {
      throw new Error("This Travel Allowance is assigned to another Director.");
    }
    const directorStep = current.approval_steps.find(
      (step) => step.required_role === "DIRECTOR",
    );
    if (!directorStep)
      throw new Error("The Director approval step is missing.");

    await transaction.approvalDecision.create({
      data: {
        approval_step_id: directorStep.id,
        decision_code: "APPROVED",
        decided_by_user_id: directorId,
      },
    });
    await transaction.approvalStep.update({
      where: { id: directorStep.id },
      data: { status_code: "COMPLETE" },
    });
    await transaction.submissionTransition.create({
      data: {
        submission_id: current.id,
        from_state_code: current.current_state_code,
        action_code: "APPROVE_BY_DIRECTOR",
        to_state_code: "PENDING_FINANCE_VERIFICATION",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: directorId,
      },
    });
    await transaction.submission.update({
      where: { id: current.id },
      data: {
        current_state_code: "PENDING_FINANCE_VERIFICATION",
        current_state_group: StateGroup.PENDING_VERIFICATION,
        current_assignee_id: null,
      },
    });
    await transaction.auditEvent.create({
      data: {
        organization_id: current.organization_id,
        submission_id: current.id,
        event_type: "travel_allowance.director_approved",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: directorId,
      },
    });

    const updated = await transaction.submission.findUniqueOrThrow({
      where: { id: current.id },
      include: travelAllowanceInclude,
    });
    return mapTravelAllowance(updated);
  });
}

export async function returnTravelAllowanceByDirectorInDatabase(
  id: string,
  directorId: string,
  reason: string,
) {
  const cleanReason = reason.trim();
  if (cleanReason.length < 5) {
    throw new Error("Enter a clear reason for returning the request.");
  }

  return prisma.$transaction(async (transaction) => {
    const current = await transaction.submission.findFirst({
      where: { id, payment_type: PaymentType.TRAVEL_ALLOWANCE },
      include: { approval_steps: true },
    });
    if (!current) throw new Error("Travel Allowance could not be found.");
    if (current.current_state_code !== "PENDING_DIRECTOR_APPROVAL") {
      throw new Error(
        "This Travel Allowance is no longer awaiting Director approval.",
      );
    }
    if (current.current_assignee_id !== directorId) {
      throw new Error("This Travel Allowance is assigned to another Director.");
    }
    const directorStep = current.approval_steps.find(
      (step) => step.required_role === "DIRECTOR",
    );
    if (!directorStep)
      throw new Error("The Director approval step is missing.");

    await transaction.approvalDecision.create({
      data: {
        approval_step_id: directorStep.id,
        decision_code: "REJECTED",
        decided_by_user_id: directorId,
        reason_text: cleanReason,
      },
    });
    await transaction.approvalStep.update({
      where: { id: directorStep.id },
      data: { status_code: "COMPLETE" },
    });
    await transaction.submissionTransition.create({
      data: {
        submission_id: current.id,
        from_state_code: current.current_state_code,
        action_code: "RETURN_BY_DIRECTOR",
        to_state_code: "RETURNED_TO_STAFF",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: directorId,
        reason_text: cleanReason,
      },
    });
    await transaction.submission.update({
      where: { id: current.id },
      data: {
        current_state_code: "RETURNED_TO_STAFF",
        current_state_group: StateGroup.REJECTED,
        current_assignee_id: current.submitted_by_id,
      },
    });
    await transaction.auditEvent.create({
      data: {
        organization_id: current.organization_id,
        submission_id: current.id,
        event_type: "travel_allowance.returned_by_director",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: directorId,
        payload_json: { reason: cleanReason },
      },
    });

    const updated = await transaction.submission.findUniqueOrThrow({
      where: { id: current.id },
      include: travelAllowanceInclude,
    });
    return mapTravelAllowance(updated);
  });
}

export async function completeTravelAllowanceByFinanceInDatabase(
  id: string,
  financeId: string,
  paymentDate: string,
  paymentReference: string,
  transactionProof?: PaymentRequestDocument,
  remarks?: string,
) {
  const cleanReference = paymentReference.trim();
  if (!paymentDate || !cleanReference) {
    throw new Error("Payment date and payment reference are required.");
  }

  return bankTransaction(async (transaction) => {
    await assertBankReservation(transaction, id);
    const current = await transaction.submission.findFirst({
      where: { id, payment_type: PaymentType.TRAVEL_ALLOWANCE },
    });
    if (!current) throw new Error("Travel Allowance could not be found.");
    if (
      ![
        "PENDING_FINANCE_VERIFICATION",
        "APPROVED_IN_BANK",
        "TRANSACTION_PROOF_UPLOADED",
      ].includes(current.current_state_code)
    ) {
      throw new Error(
        "This Travel Allowance is no longer awaiting Finance verification.",
      );
    }

    if (current.current_state_code === "TRANSACTION_PROOF_UPLOADED") {
      await transaction.submissionTransition.create({
        data: {
          submission_id: current.id,
          from_state_code: "TRANSACTION_PROOF_UPLOADED",
          action_code: "COMPLETE",
          to_state_code: "COMPLETED",
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: financeId,
        },
      });
      await transaction.submission.update({
        where: { id: current.id },
        data: {
          current_state_code: "COMPLETED",
          current_state_group: StateGroup.COMPLETE,
          current_assignee_id: null,
          closed_at: new Date(),
        },
      });
      await transaction.auditEvent.create({
        data: {
          organization_id: current.organization_id,
          submission_id: current.id,
          event_type: "travel_allowance.finance_completed",
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: financeId,
          payload_json: { paymentDate, paymentReference: cleanReference },
        },
      });
      const updated = await transaction.submission.findUniqueOrThrow({
        where: { id: current.id },
        include: travelAllowanceInclude,
      });
      return mapTravelAllowance(updated);
    }

    if (current.current_state_code === "APPROVED_IN_BANK") {
      if (!transactionProof?.dataUrl)
        throw new Error(
          "Upload the payment transaction proof before continuing.",
        );
      await transaction.submissionTransition.create({
        data: {
          submission_id: current.id,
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
      await transaction.submission.update({
        where: { id: current.id },
        data: {
          current_state_code: "TRANSACTION_PROOF_UPLOADED",
          current_state_group: StateGroup.PENDING_VERIFICATION,
          current_assignee_id: financeId,
        },
      });
      await transaction.auditEvent.create({
        data: {
          organization_id: current.organization_id,
          submission_id: current.id,
          event_type: "travel_allowance.transaction_proof_uploaded",
          actor_type: ActorType.INTERNAL_USER,
          actor_user_id: financeId,
          payload_json: { paymentDate, paymentReference: cleanReference },
        },
      });
      const updated = await transaction.submission.findUniqueOrThrow({
        where: { id: current.id },
        include: travelAllowanceInclude,
      });
      return mapTravelAllowance(updated);
    }

    await transaction.travelAllowanceDetail.update({
      where: { submission_id: current.id },
      data: {
        paid_at: new Date(`${paymentDate}T12:00:00Z`),
        paid_reference: cleanReference,
      },
    });
    await transaction.submissionTransition.create({
      data: {
        submission_id: current.id,
        from_state_code: current.current_state_code,
        action_code: "PAYMENT_PROCESSED",
        to_state_code: "PAYMENT_PROCESSED",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: financeId,
        metadata_json: {
          paymentDate,
          paymentReference: cleanReference,
          financeRemarks: remarks?.trim() || null,
        } as Prisma.InputJsonValue,
      },
    });
    await transaction.submission.update({
      where: { id: current.id },
      data: {
        current_state_code: "PAYMENT_PROCESSED",
        current_state_group: StateGroup.IN_REVIEW,
        current_assignee_id: financeId,
      },
    });
    await transaction.auditEvent.create({
      data: {
        organization_id: current.organization_id,
        submission_id: current.id,
        event_type: "travel_allowance.payment_recorded",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: financeId,
        payload_json: { paymentDate, paymentReference: cleanReference },
      },
    });

    const updated = await transaction.submission.findUniqueOrThrow({
      where: { id: current.id },
      include: travelAllowanceInclude,
    });
    return mapTravelAllowance(updated);
  });
}

export async function decideTravelAllowanceInBankInDatabase(
  id: string,
  directorId: string,
  decision: "APPROVED_IN_BANK" | "RETURN_TO_FINANCE",
  reason?: string,
) {
  return prisma.$transaction(async (transaction) => {
    const current = await transaction.submission.findFirst({
      where: { id, payment_type: PaymentType.TRAVEL_ALLOWANCE },
      include: travelAllowanceInclude,
    });
    if (!current || current.current_state_code !== "PAYMENT_PROCESSED") {
      throw new Error(
        "Only a payment waiting for bank approval can be decided.",
      );
    }
    const snapshot = readSnapshot(current);
    if (snapshot.projectDirectorId !== directorId) {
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
        : "PENDING_FINANCE_VERIFICATION";
    const financeActor = [...current.transitions]
      .reverse()
      .find(
        (transition) => transition.action_code === "PAYMENT_PROCESSED",
      )?.actor_user_id;
    await transaction.submissionTransition.create({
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
    await transaction.submission.update({
      where: { id },
      data: {
        current_state_code: nextState,
        current_state_group: StateGroup.IN_REVIEW,
        current_assignee_id: financeActor ?? null,
      },
    });
    await transaction.auditEvent.create({
      data: {
        organization_id: current.organization_id,
        submission_id: id,
        event_type: `travel_allowance.${decision.toLowerCase()}`,
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: directorId,
        payload_json: { reason: reason?.trim() ?? null },
      },
    });
    return mapTravelAllowance(
      await transaction.submission.findUniqueOrThrow({
        where: { id },
        include: travelAllowanceInclude,
      }),
    );
  });
}

export async function returnTravelAllowanceByFinanceInDatabase(
  id: string,
  financeId: string,
  reason: string,
) {
  const cleanReason = reason.trim();
  if (cleanReason.length < 5) {
    throw new Error("Enter a clear reason for returning the request.");
  }

  return prisma.$transaction(async (transaction) => {
    const current = await transaction.submission.findFirst({
      where: { id, payment_type: PaymentType.TRAVEL_ALLOWANCE },
    });
    if (!current) throw new Error("Travel Allowance could not be found.");
    if (current.current_state_code !== "PENDING_FINANCE_VERIFICATION") {
      throw new Error(
        "This Travel Allowance is no longer awaiting Finance verification.",
      );
    }

    await transaction.submissionTransition.create({
      data: {
        submission_id: current.id,
        from_state_code: current.current_state_code,
        action_code: "RETURN_BY_FINANCE",
        to_state_code: "RETURNED_TO_STAFF",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: financeId,
        reason_text: cleanReason,
      },
    });
    await transaction.submission.update({
      where: { id: current.id },
      data: {
        current_state_code: "RETURNED_TO_STAFF",
        current_state_group: StateGroup.REJECTED,
        current_assignee_id: current.submitted_by_id,
      },
    });
    await transaction.auditEvent.create({
      data: {
        organization_id: current.organization_id,
        submission_id: current.id,
        event_type: "travel_allowance.returned_by_finance",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: financeId,
        payload_json: { reason: cleanReason },
      },
    });

    const updated = await transaction.submission.findUniqueOrThrow({
      where: { id: current.id },
      include: travelAllowanceInclude,
    });
    return mapTravelAllowance(updated);
  });
}
