import { pettyCashWorkflow } from "@/domain/payment-requests/petty-cash/policy";
import { cashAdvanceWorkflow } from "@/domain/payment-requests/cash-advance/policy";
import {
  invoiceStatus,
  invoiceWorkflow,
} from "@/domain/payment-requests/invoice-payment/workflow";
import { PaymentType, Prisma } from "@prisma/client";

import type {
  DashboardSummaryPaymentType,
  DashboardSummaryRecord,
} from "@/domain/dashboard/types";
import { claimUsesProject } from "@/domain/payment-requests/claims/policy";
import type { ClaimType } from "@/domain/payment-requests/claims/types";
import { prisma } from "@/lib/db/prisma";

type DashboardScope = {
  role: "staff" | "manager" | "director" | "finance";
  userId: string;
  view?: "ROLE" | "ORGANIZATION" | "ORGANIZATION_COMPLETED";
};

const supportedTypes = [
  PaymentType.PAYMENT_VOUCHER,
  PaymentType.INVOICE_PAYMENT,
  PaymentType.TRAVEL_ALLOWANCE,
  PaymentType.CASH_ADVANCE,
  PaymentType.PETTY_CASH_TOPUP,
  PaymentType.EXPENSE_CLAIM,
  PaymentType.INTERNET_COMMUTE_CLAIM,
  PaymentType.MEDICAL_CLAIM,
  PaymentType.MILEAGE_CLAIM,
  PaymentType.PD_CLAIM,
  PaymentType.TECH_CLAIM,
];

const claimTypes: PaymentType[] = [
  PaymentType.EXPENSE_CLAIM,
  PaymentType.INTERNET_COMMUTE_CLAIM,
  PaymentType.MEDICAL_CLAIM,
  PaymentType.MILEAGE_CLAIM,
  PaymentType.PD_CLAIM,
  PaymentType.TECH_CLAIM,
];

const select = {
  id: true,
  organization_id: true,
  submission_number: true,
  payment_type: true,
  current_state_code: true,
  current_assignee_id: true,
  submitted_by_id: true,
  total_amount: true,
  description: true,
  created_at: true,
  updated_at: true,
  submitted_by: { select: { name: true } },
  lines: {
    select: {
      project: { select: { code: true, name: true } },
    },
  },
  approval_steps: {
    select: { assigned_user_id: true, required_role: true, status_code: true },
  },
  transitions: {
    where: {
      action_code: {
        in: [
          "MANAGER_PREVIEW",
          "APPROVE_BY_MANAGER",
          "FORWARD_BY_DIRECTOR",
          "ISSUE_RECIPIENT_LINK",
          "RETURN_SIGNED_PV",
          "CREATE",
          "RESUBMIT",
          "SAVE_DRAFT",
          "SUBMIT_DRAFT",
        ],
      },
    },
    select: { action_code: true, created_at: true, metadata_json: true },
  },
} satisfies Prisma.SubmissionSelect;

type StoredSummary = Prisma.SubmissionGetPayload<{ select: typeof select }>;

function normalizedType(type: PaymentType): DashboardSummaryPaymentType {
  if (type === PaymentType.PETTY_CASH_TOPUP) return "PETTY_CASH";
  if (claimTypes.includes(type)) return "EXPENSE_CLAIM";
  return type as DashboardSummaryPaymentType;
}

function fallbackReference(record: StoredSummary) {
  const prefixes: Record<DashboardSummaryPaymentType, string> = {
    PAYMENT_VOUCHER: "PV",
    INVOICE_PAYMENT: "IV",
    TRAVEL_ALLOWANCE: "TA",
    CASH_ADVANCE: "CA",
    PETTY_CASH: "PC",
    EXPENSE_CLAIM: "CL",
  };
  return `${prefixes[normalizedType(record.payment_type)]}-DRAFT-${record.id.slice(-6)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function snapshotProjectReference(record: StoredSummary) {
  const transition = [...record.transitions]
    .reverse()
    .find(
      (item) =>
        item.action_code === "CREATE" || item.action_code === "RESUBMIT",
    );
  const metadata = transition?.metadata_json;
  if (!isRecord(metadata) || !isRecord(metadata.snapshot)) return undefined;
  const division = metadata.snapshot.division;
  return typeof division === "string" && division.trim()
    ? division.trim()
    : undefined;
}

const normalizeProject = (value: string) =>
  value.trim().toLocaleLowerCase().replace(/\s+/g, " ");

function roleWhere(scope: DashboardScope): Prisma.SubmissionWhereInput {
  if (scope.view === "ORGANIZATION") return {};
  if (scope.view === "ORGANIZATION_COMPLETED") {
    return {
      current_state_code: { in: ["COMPLETED", "COMPLETE", "CLOSED", "PAID"] },
    };
  }
  if (scope.role === "finance") return {};
  if (scope.role === "staff") return { submitted_by_id: scope.userId };
  return {
    OR: [
      { current_assignee_id: scope.userId },
      { approval_steps: { some: { assigned_user_id: scope.userId } } },
      { submitted_by_id: scope.userId },
      ...(scope.role === "manager"
        ? [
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
          ]
        : []),
      {
        transitions: {
          some: {
            metadata_json: {
              path: [
                "snapshot",
                scope.role === "manager"
                  ? "managerApproverId"
                  : "directorApproverId",
              ],
              equals: scope.userId,
            },
          },
        },
      },
    ],
  };
}

export async function listDashboardSummaryFromDatabase(scope: DashboardScope) {
  const records = await prisma.submission.findMany({
    where: {
      payment_type: { in: supportedTypes },
      ...roleWhere(scope),
    },
    select,
    orderBy: { updated_at: "desc" },
    take: 1000,
  });

  const projects = await prisma.project.findMany({
    where: {
      organization_id: {
        in: [...new Set(records.map((record) => record.organization_id))],
      },
      is_active: true,
    },
    select: { id: true, organization_id: true, code: true, name: true },
  });

  return records.flatMap((record): DashboardSummaryRecord[] => {
    const managerViewed = record.transitions.some(
      (transition) => transition.action_code === "MANAGER_PREVIEW",
    );
    const claimManagerPreviewed = record.transitions.some(
      (transition) => transition.action_code === "APPROVE_BY_MANAGER",
    );
    const claimDirectorPreviewed = record.transitions.some(
      (transition) => transition.action_code === "FORWARD_BY_DIRECTOR",
    );
    const latestLinkIssue = record.transitions
      .filter((transition) => transition.action_code === "ISSUE_RECIPIENT_LINK")
      .sort(
        (left, right) => right.created_at.getTime() - left.created_at.getTime(),
      )[0];
    const latestSignatureReturn = record.transitions
      .filter((transition) => transition.action_code === "RETURN_SIGNED_PV")
      .sort(
        (left, right) => right.created_at.getTime() - left.created_at.getTime(),
      )[0];
    const recipientLinkIssued = Boolean(
      latestLinkIssue &&
      (!latestSignatureReturn ||
        latestLinkIssue.created_at > latestSignatureReturn.created_at),
    );
    const linkedProject = record.lines.find((line) => line.project)?.project;
    const snapshotReference = snapshotProjectReference(record);
    const fallbackProject = snapshotReference
      ? projects.find(
          (project) =>
            project.organization_id === record.organization_id &&
            [project.id, project.code, project.name].some(
              (value) =>
                normalizeProject(value) === normalizeProject(snapshotReference),
            ),
        )
      : undefined;

    const metadata = [...record.transitions]
      .reverse()
      .find(
        (item) =>
          isRecord(item.metadata_json) && isRecord(item.metadata_json.snapshot),
      )?.metadata_json;
    const requestSnapshot =
      isRecord(metadata) && isRecord(metadata.snapshot)
        ? metadata.snapshot
        : {};
    if (
      scope.role === "manager" &&
      (!scope.view || scope.view === "ROLE") &&
      claimTypes.includes(record.payment_type) &&
      typeof requestSnapshot.claimType === "string" &&
      !claimUsesProject(requestSnapshot.claimType as ClaimType) &&
      record.submitted_by_id !== scope.userId &&
      requestSnapshot.managerApproverId !== scope.userId &&
      !(
        Array.isArray(requestSnapshot.managerApproverIds) &&
        requestSnapshot.managerApproverIds.includes(scope.userId)
      )
    ) {
      return [];
    }
    const routedType = [
      "INVOICE_PAYMENT",
      "CASH_ADVANCE",
      "PETTY_CASH",
      "EXPENSE_CLAIM",
    ].includes(normalizedType(record.payment_type));
    const legacyManagerHeld =
      routedType &&
      !(
        (record.payment_type === PaymentType.INVOICE_PAYMENT &&
          invoiceWorkflow(requestSnapshot).managerApprovalEnabled) ||
        (record.payment_type === PaymentType.CASH_ADVANCE &&
          cashAdvanceWorkflow(requestSnapshot).managerApprovalEnabled) ||
        (record.payment_type === PaymentType.PETTY_CASH_TOPUP &&
          pettyCashWorkflow(requestSnapshot).managerApprovalEnabled)
      ) &&
      ["PENDING_MANAGER_APPROVAL", "PENDING_MANAGER_REVIEW"].includes(
        record.current_state_code,
      );
    const claimFinanceHeld =
      normalizedType(record.payment_type) === "EXPENSE_CLAIM" &&
      ["PENDING_MANAGER_APPROVAL", "PENDING_DIRECTOR_APPROVAL"].includes(
        record.current_state_code,
      );
    const ownPettyCashStep =
      record.payment_type === PaymentType.PETTY_CASH_TOPUP &&
      scope.role === "manager" &&
      record.current_state_code === "PENDING_MANAGER_APPROVAL" &&
      pettyCashWorkflow(requestSnapshot).managerApprovalEnabled
        ? record.approval_steps.find(
            (step) =>
              step.required_role === "MANAGER" &&
              step.assigned_user_id === scope.userId,
          )
        : undefined;
    const status =
      ownPettyCashStep?.status_code === "COMPLETE"
        ? "PENDING_OTHER_MANAGER_APPROVAL"
        : record.payment_type === PaymentType.INVOICE_PAYMENT
          ? invoiceStatus(
              record.current_state_code,
              invoiceWorkflow(requestSnapshot),
            )
          : (record.payment_type === PaymentType.CASH_ADVANCE ||
                record.payment_type === PaymentType.PETTY_CASH_TOPUP) &&
              record.current_state_code === "RETURNED_TO_STAFF" &&
              !record.transitions.some(
                (t) => t.action_code === "RETURN_RECONCILIATION",
              )
            ? "REJECTED"
            : claimFinanceHeld
              ? "PENDING_FINANCE_VERIFICATION"
              : legacyManagerHeld
                ? "PENDING_DIRECTOR_APPROVAL"
                : record.current_state_code;
    const directorId =
      typeof requestSnapshot.directorApproverId === "string"
        ? requestSnapshot.directorApproverId
        : undefined;
    const summary: DashboardSummaryRecord = {
      id: record.id,
      reference: record.submission_number ?? fallbackReference(record),
      paymentType: normalizedType(record.payment_type),
      requesterId: record.submitted_by_id,
      requesterName: record.submitted_by.name,
      status,
      amount: Number(record.total_amount),
      purpose: record.description ?? "",
      submittedAt: record.created_at.toISOString(),
      updatedAt: record.updated_at.toISOString(),
      projectCode: linkedProject?.code ?? fallbackProject?.code,
      projectName: linkedProject?.name ?? fallbackProject?.name,
      currentAssigneeId:
        ownPettyCashStep?.status_code === "ACTIVE"
          ? scope.userId
          : claimFinanceHeld
            ? undefined
            : legacyManagerHeld
              ? directorId
              : (record.current_assignee_id ?? undefined),
      approverIds: [
        ...new Set(
          [
            ...record.approval_steps.map((step) => step.assigned_user_id),
            ...(routedType
              ? [
                  requestSnapshot.managerApproverId,
                  ...(Array.isArray(requestSnapshot.managerApproverIds)
                    ? requestSnapshot.managerApproverIds
                    : []),
                  directorId,
                ].filter((id): id is string => typeof id === "string")
              : []),
          ].filter((id): id is string => Boolean(id)),
        ),
      ],
      managerViewed,
      claimManagerPreviewed,
      claimDirectorPreviewed,
      recipientLinkIssued,
    };
    return [summary];
  });
}
