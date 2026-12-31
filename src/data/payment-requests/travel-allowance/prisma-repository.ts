import { loadInvoiceSubprojects as loadTravelSubprojects } from "@/lib/administration/subproject-directory";
import { validateInvoiceSubproject as validateTravelSubproject } from "@/features/administration/subprojects";
import {
  bankTransaction,
  assertBankReservation,
} from "@/features/payment-request/finance-slack/finance-bank-reservation";
import { ActorType, PaymentType, Prisma, StateGroup } from "@prisma/client";

import type { DashboardSummaryRecord } from "@/domain/dashboard/types";
import { findActiveRequesterProfile } from "@/data/employees/requester-profile";
import { paymentProgrammeManagerIds } from "@/data/payment-requests/shared/programme-managers";
import type { SessionBetaRole } from "@/lib/auth/types";
import { prisma } from "@/lib/db/prisma";
import { travelAllowancePaymentTarget } from "@/domain/payment-requests/travel-allowance/payment-timing";
import type {
  CreateTravelAllowanceInput,
  PaymentRequestDocument,
  TravelAllowanceRecord,
  TravelAllowanceLine,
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
    status: (record.current_state_code === "RETURNED_TO_STAFF"
      ? "REJECTED"
      : record.current_state_code) as TravelAllowanceRecord["status"],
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
  const snapshot = readSnapshot(record);
  if (snapshot.lines.some((line) => line.employeeId === viewer.userId))
    return true;
  if (viewer.role === "director")
    return record.travel_detail?.director_user_id === viewer.userId;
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

export async function readTravelAllowanceForAdminExport(id: string, organizationId: string) {
  const record = await prisma.submission.findFirst({
    where: { id, organization_id: organizationId, payment_type: PaymentType.TRAVEL_ALLOWANCE },
    include: travelAllowanceInclude,
  });
  return record ? mapTravelAllowance(record) : null;
}

/** Keep persisted line amounts subject to the same required rules as the form. */
function assertTravelAllowanceLines(lines: TravelAllowanceLine[]) {
  if (!Array.isArray(lines) || !lines.length || lines.length > 100)
    throw new Error("Add between 1 and 100 Travel Allowance entries.");
  for (const [index, line] of lines.entries()) {
    const label = `Travel entry ${index + 1}`;
    if (
      !line ||
      !line.id?.trim() ||
      !line.employeeId?.trim() ||
      !line.employeeName?.trim() ||
      !line.projectName?.trim()
    )
      throw new Error(`${label}: choose an employee and project.`);
    if (
      typeof line.travelDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(line.travelDate)
    )
      throw new Error(`${label}: enter a valid travel date.`);
    const date = new Date(`${line.travelDate}T12:00:00Z`);
    if (
      !Number.isFinite(date.getTime()) ||
      date.toISOString().slice(0, 10) !== line.travelDate
    )
      throw new Error(`${label}: enter a valid travel date.`);
    if (!line.reason?.trim())
      throw new Error(`${label}: enter the reason for the allowance.`);
    if (
      !Array.isArray(line.meals) ||
      line.meals.some(
        (meal) => !["BREAKFAST", "LUNCH", "DINNER"].includes(meal),
      ) ||
      new Set(line.meals).size !== line.meals.length
    )
      throw new Error(`${label}: choose each meal at most once.`);
    if (
      typeof line.specialAllowance !== "number" ||
      !Number.isFinite(line.specialAllowance) ||
      line.specialAllowance < 0
    )
      throw new Error(
        `${label}: enter a valid non-negative special allowance.`,
      );
    if (!line.meals.length && line.specialAllowance <= 0)
      throw new Error(`${label}: select a meal or enter a special allowance.`);
    if (line.specialAllowance > 0 && !line.specialAllowanceReason?.trim())
      throw new Error(`${label}: enter the special allowance reason.`);
  }
}

/** Validate the actual attachment representation, not caller-declared metadata alone. */
function assertTravelTransactionProof(proof: PaymentRequestDocument) {
  const maxBytes = 2.5 * 1024 * 1024;
  const invalid = () =>
    new Error(
      "Upload a valid PDF, PNG or JPEG transaction proof (maximum 2.5 MB).",
    );
  if (
    !proof ||
    typeof proof.dataUrl !== "string" ||
    typeof proof.id !== "string" ||
    !proof.id.trim() ||
    typeof proof.fileName !== "string" ||
    !proof.fileName.trim()
  )
    throw invalid();
  const match =
    /^data:(application\/pdf|image\/png|image\/jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(
      proof.dataUrl,
    );
  if (!match || match[1] !== proof.mimeType) throw invalid();
  const encoded = match[2];
  if (encoded.length > 4 * Math.ceil(maxBytes / 3) || encoded.length % 4 !== 0)
    throw invalid();
  const bytes = Buffer.from(encoded, "base64");
  if (
    !bytes.length ||
    bytes.length > maxBytes ||
    bytes.length !== proof.size ||
    bytes.toString("base64") !== encoded
  )
    throw invalid();
  const valid =
    proof.mimeType === "application/pdf"
      ? /\.pdf$/i.test(proof.fileName) &&
        bytes.subarray(0, 5).toString("ascii") === "%PDF-" &&
        bytes.subarray(-1024).includes(Buffer.from("%%EOF"))
      : proof.mimeType === "image/png"
        ? /\.png$/i.test(proof.fileName) &&
          bytes
            .subarray(0, 8)
            .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
          bytes.subarray(-8, -4).toString("ascii") === "IEND"
        : /\.jpe?g$/i.test(proof.fileName) &&
          bytes[0] === 255 &&
          bytes[1] === 216 &&
          bytes[2] === 255 &&
          bytes[bytes.length - 2] === 255 &&
          bytes[bytes.length - 1] === 217;
  if (!valid) throw invalid();
}

export async function createTravelAllowanceInDatabase(
  rawInput: CreateTravelAllowanceInput,
) {
  assertTravelAllowanceLines(rawInput.lines);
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
    await requireTravelManager(
      transaction,
      rawInput.organizationId,
      rawInput.requesterId,
    );
    if (rawInput.projectDirectorId === rawInput.requesterId)
      throw Error(
        "Choose another Director. You cannot approve your own request.",
      );
    await requireTravelRole(
      transaction,
      rawInput.organizationId,
      rawInput.projectDirectorId,
      "DIRECTOR",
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
    const directories = await Promise.all(
      [
        ...new Set(
          rawInput.lines.map((line) => line.projectName.trim().toUpperCase()),
        ),
      ].map((code) =>
        loadTravelSubprojects(transaction, rawInput.organizationId, code),
      ),
    );
    const lines = rawInput.lines.map((line) => {
      const directory = directories.find(
        (entry) =>
          entry.projectCode.toUpperCase() ===
          line.projectName.trim().toUpperCase(),
      )!;
      const projectSubproject = validateTravelSubproject(
        directory,
        line.projectSubCode,
      );
      return {
        ...line,
        projectName: projectSubproject.projectCode,
        projectSubCode: projectSubproject.suffix,
        projectSubproject,
      };
    });
    const managerApproverIds = await paymentProgrammeManagerIds(
      transaction,
      rawInput.organizationId,
      lines.map((line) => line.projectName),
      { requesterId: rawInput.requesterId, approvalRequired: false },
    );
    const [managerApproverId] = managerApproverIds;
    const input = {
      ...rawInput,
      lines,
      requesterRole: "manager" as const,
      requesterPosition:
        profile?.position?.trim() || rawInput.requesterPosition,
      managerApproverId,
      managerApproverIds,
    };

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
            manager_user_id: managerApproverId ?? null,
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
            project_id: line.projectSubproject.projectId,
          })),
        },
        approval_steps: {
          create: [
            {
              step_number: 1,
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

    if (input.managerApproverIds.length) {
      await transaction.inAppNotification.createMany({
        data: input.managerApproverIds.map((managerId) => ({
          id: `ta:${record.id}:information:${managerId}`,
          recipient_id: managerId,
          actor_id: input.requesterId,
          type: "TRAVEL_ALLOWANCE_MANAGER_INFORMATION",
          entity_type: "TRAVEL_ALLOWANCE",
          entity_id: record.id,
          reference_number: requestNumber,
          title: "Travel Allowance for your project",
          message: "The request has been submitted for Director approval.",
          href: `/payment-records/travel-allowances/${record.id}`,
        })),
      });
    }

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
          managerIds: input.managerApproverIds,
          directorId: input.projectDirectorId,
          requesterRole: input.requesterRole,
        },
      },
    });

    return mapTravelAllowance(record);
  });
}

export async function resubmitTravelAllowanceInDatabase(
  _id: string,
  _input: CreateTravelAllowanceInput,
): Promise<TravelAllowanceRecord> {
  void _id;
  void _input;
  throw Error(
    "Rejected Travel Allowances are closed and cannot be amended. Submit a new form.",
  );
}
export async function reviewTravelAllowanceByManagerInDatabase(
  _id: string,
  _managerId: string,
): Promise<TravelAllowanceRecord> {
  void _id;
  void _managerId;
  throw Error("Travel Allowance has no Manager approval stage.");
}
export async function returnTravelAllowanceByManagerInDatabase(
  _id: string,
  _managerId: string,
  _reason: string,
): Promise<TravelAllowanceRecord> {
  void _id;
  void _managerId;
  void _reason;
  throw Error("Travel Allowance has no Manager rejection stage.");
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
    await requireTravelRole(
      transaction,
      current.organization_id,
      directorId,
      "DIRECTOR",
    );
    if (current.submitted_by_id === directorId)
      throw Error(
        "Another reviewer must handle this request. You cannot act on your own request.",
      );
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
    throw new Error("Enter a clear reason for rejecting the request.");
  }

  return prisma.$transaction(async (transaction) => {
    const current = await transaction.submission.findFirst({
      where: { id, payment_type: PaymentType.TRAVEL_ALLOWANCE },
      include: { approval_steps: true },
    });
    if (!current) throw new Error("Travel Allowance could not be found.");
    await requireTravelRole(
      transaction,
      current.organization_id,
      directorId,
      "DIRECTOR",
    );
    if (current.submitted_by_id === directorId)
      throw Error(
        "Another reviewer must handle this request. You cannot act on your own request.",
      );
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
        to_state_code: "REJECTED",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: directorId,
        reason_text: cleanReason,
      },
    });
    await transaction.submission.update({
      where: { id: current.id },
      data: {
        current_state_code: "REJECTED",
        current_state_group: StateGroup.REJECTED,
        current_assignee_id: null,
        closed_at: new Date(),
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
    await requireTravelRole(
      transaction,
      current.organization_id,
      financeId,
      "FINANCE_ADMIN",
    );
    if (current.submitted_by_id === financeId)
      throw Error(
        "Another Finance user must process this request. You cannot process your own request.",
      );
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
      const stored = await transaction.submission.findUniqueOrThrow({
        where: { id: current.id },
        include: travelAllowanceInclude,
      });
      const metadata = [...stored.transitions]
        .reverse()
        .find(
          (transition) => transition.action_code === "UPLOAD_TRANSACTION_PROOF",
        )?.metadata_json;
      if (!isRecord(metadata) || !isRecord(metadata.transactionProof))
        throw new Error(
          "The stored transaction proof is missing. Finance must restore valid payment evidence before completion.",
        );
      assertTravelTransactionProof(
        metadata.transactionProof as unknown as PaymentRequestDocument,
      );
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
      assertTravelTransactionProof(transactionProof);
      await transaction.submissionTransition.create({
        data: {
          submission_id: current.id,
          from_state_code: "APPROVED_IN_BANK",
          action_code: "UPLOAD_TRANSACTION_PROOF",
          to_state_code: "COMPLETED",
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
    await requireTravelRole(
      transaction,
      current.organization_id,
      directorId,
      "DIRECTOR",
    );
    if (current.submitted_by_id === directorId)
      throw Error("You cannot approve your own request.");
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
    throw new Error("Enter a clear reason for rejecting the request.");
  }

  return prisma.$transaction(async (transaction) => {
    const current = await transaction.submission.findFirst({
      where: { id, payment_type: PaymentType.TRAVEL_ALLOWANCE },
    });
    if (!current) throw new Error("Travel Allowance could not be found.");
    await requireTravelRole(
      transaction,
      current.organization_id,
      financeId,
      "FINANCE_ADMIN",
    );
    if (current.submitted_by_id === financeId)
      throw Error(
        "Another reviewer must handle this request. You cannot act on your own request.",
      );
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
        to_state_code: "REJECTED",
        actor_type: ActorType.INTERNAL_USER,
        actor_user_id: financeId,
        reason_text: cleanReason,
      },
    });
    await transaction.submission.update({
      where: { id: current.id },
      data: {
        current_state_code: "REJECTED",
        current_state_group: StateGroup.REJECTED,
        current_assignee_id: null,
        closed_at: new Date(),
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

async function requireTravelRole(
  tx: Prisma.TransactionClient,
  organizationId: string,
  userId: string,
  role: "DIRECTOR" | "FINANCE_ADMIN",
) {
  const member = await tx.userOrgMembership.findFirst({
    where: {
      organization_id: organizationId,
      user_id: userId,
      is_active: true,
      membership_status: "ACTIVE",
      roles: { some: { role } },
    },
    select: { id: true },
  });
  if (!member)
    throw Error(`An active ${role} in this organization is required.`);
}
async function requireTravelManager(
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
    throw Error("Only an active project Manager can request Travel Allowance.");
}
export async function assertTravelAllowanceActionAccess(
  id: string,
  actorId: string,
  role: "DIRECTOR" | "FINANCE_ADMIN",
  organizationId: string,
) {
  const record = await prisma.submission.findFirst({
    where: {
      id,
      payment_type: PaymentType.TRAVEL_ALLOWANCE,
      organization_id: organizationId,
    },
    select: { id: true },
  });
  if (!record)
    throw Error("Travel Allowance could not be found in this organization.");
  await requireTravelRole(prisma, organizationId, actorId, role);
}
