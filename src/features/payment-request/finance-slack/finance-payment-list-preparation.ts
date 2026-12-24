import { Prisma, type PaymentType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { EstuaryIdentity } from "@/lib/auth/types";
import { financeBankSlackConfiguration } from "./finance-payment-list";

export type PaymentListKey = {
  key: string;
  type: "PV" | "INV" | "TA" | "CA" | "PC" | "CL";
};
const TEST_DIRECTOR_ID = "estuary-developer-director";
const types = {
  PV: "PAYMENT_VOUCHER",
  INV: "INVOICE_PAYMENT",
  TA: "TRAVEL_ALLOWANCE",
  CA: "CASH_ADVANCE",
  PC: "PETTY_CASH_TOPUP",
};
export function matchesFinancePaymentType(
  type: PaymentListKey["type"],
  paymentType: PaymentType,
) {
  return type === "CL"
    ? [
        "EXPENSE_CLAIM",
        "INTERNET_COMMUTE_CLAIM",
        "MEDICAL_CLAIM",
        "MILEAGE_CLAIM",
        "PD_CLAIM",
        "TECH_CLAIM",
      ].includes(paymentType)
    : types[type] === paymentType;
}
const object = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === "object" && !Array.isArray(value));
function submissionId(item: PaymentListKey) {
  if (
    !item.key.startsWith(`${item.type}:`) ||
    !item.key.slice(item.type.length + 1)
  )
    throw new Error("Invalid payment key.");
  return item.key.slice(item.type.length + 1);
}
const directorField = (type: PaymentListKey["type"]) =>
  type === "PV"
    ? "directorId"
    : type === "TA"
      ? "projectDirectorId"
      : "directorApproverId";
function latestSnapshot(
  transitions: Array<{
    id: string;
    action_code: string;
    metadata_json: unknown;
  }>,
  type: PaymentListKey["type"],
) {
  return transitions.find(
    (item) =>
      (type === "CL" || ["CREATE", "RESUBMIT"].includes(item.action_code)) &&
      object(item.metadata_json) &&
      object(item.metadata_json.snapshot),
  );
}
async function requireFinance(
  db: Prisma.TransactionClient,
  identity: EstuaryIdentity,
) {
  const member = await db.userOrgMembership.findFirst({
    where: {
      organization_id: identity.organizationId,
      user_id: identity.userId,
      is_active: true,
      membership_status: "ACTIVE",
      roles: { some: { role: "FINANCE_ADMIN" } },
    },
    select: { id: true },
  });
  if (!member) throw new Error("An active Finance membership is required.");
}
export async function prepareFinancePaymentList(
  identity: EstuaryIdentity,
  items: PaymentListKey[],
) {
  await requireFinance(prisma, identity);
  const ids = items.map(submissionId);
  if (new Set(ids).size !== ids.length)
    throw new Error("Duplicate payment keys.");
  const [records, directors] = await Promise.all([
    prisma.submission.findMany({
      where: { organization_id: identity.organizationId, id: { in: ids } },
      select: {
        id: true,
        payment_type: true,
        current_state_code: true,
        approval_steps: {
          where: { required_role: "DIRECTOR" },
          orderBy: { step_number: "desc" },
          take: 1,
          select: {
            assigned_user_id: true,
            status_code: true,
            decision: { select: { id: true } },
          },
        },
        transitions: {
          orderBy: { created_at: "desc" },
          select: { id: true, action_code: true, metadata_json: true },
        },
      },
    }),
    prisma.user.findMany({
      where: {
        ...(identity.developer
          ? {}
          : { NOT: { email: { endsWith: "@estuary.invalid" } } }),
        memberships: {
          some: {
            organization_id: identity.organizationId,
            is_active: true,
            membership_status: "ACTIVE",
            roles: { some: { role: "DIRECTOR" } },
          },
        },
      },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);
  return {
    channelId: financeBankSlackConfiguration().channel || "",
    directors,
    items: items.map((item) => {
      const record = records.find((record) => record.id === submissionId(item));
      if (
        !record ||
        !matchesFinancePaymentType(item.type, record.payment_type) ||
        record.current_state_code !== "PAYMENT_PROCESSED"
      )
        return {
          key: item.key,
          issue: "This payment is no longer waiting for bank approval.",
          needsAssignment: false,
          directorId: "",
        };
      const transition = latestSnapshot(record.transitions, item.type),
        metadata = transition?.metadata_json;
      const snapshot =
        object(metadata) && object(metadata.snapshot)
          ? metadata.snapshot
          : undefined;
      const saved = snapshot?.[directorField(item.type)];
      const snapshotId = typeof saved === "string" ? saved : "";
      const stepId = record.approval_steps[0]?.assigned_user_id || "";
      const step = record.approval_steps[0];
      const testDirectorId =
        identity.developer &&
        (!stepId || !snapshotId) &&
        !step?.decision &&
        step?.status_code !== "COMPLETE" &&
        directors.some((person) => person.id === TEST_DIRECTOR_ID)
          ? TEST_DIRECTOR_ID
          : undefined;
      return {
        key: item.key,
        directorId: stepId || snapshotId,
        needsAssignment: !stepId || !snapshotId,
        issue:
          stepId && snapshotId && stepId !== snapshotId
            ? "Director assignment conflicts with request details; repair the request first."
            : undefined,
        lockedDirectorId: stepId || snapshotId,
        testDirectorId,
      };
    }),
  };
}
export async function assignMissingPaymentDirector(
  identity: EstuaryIdentity,
  item: PaymentListKey,
  directorId: string,
) {
  return prisma.$transaction(
    async (tx) => {
      await requireFinance(tx, identity);
      const record = await tx.submission.findFirst({
        where: {
          id: submissionId(item),
          organization_id: identity.organizationId,
        },
        include: {
          approval_steps: {
            orderBy: { step_number: "asc" },
            include: { decision: true },
          },
          transitions: { orderBy: { created_at: "desc" } },
        },
      });
      if (
        !record ||
        !matchesFinancePaymentType(item.type, record.payment_type) ||
        record.current_state_code !== "PAYMENT_PROCESSED"
      )
        throw new Error(
          "Only a payment waiting for bank approval can be assigned here.",
        );
      const director = await tx.userOrgMembership.findFirst({
        where: {
          organization_id: identity.organizationId,
          user_id: directorId,
          is_active: true,
          membership_status: "ACTIVE",
          roles: { some: { role: "DIRECTOR" } },
        },
        select: { user: { select: { email: true } } },
      });
      if (
        !director ||
        (!identity.developer &&
          director.user.email?.endsWith("@estuary.invalid"))
      )
        throw new Error("Choose an active Director in this organization.");
      const steps = record.approval_steps.filter(
        (step) => step.required_role === "DIRECTOR",
      );
      const existing = steps[steps.length - 1];
      const transition = latestSnapshot(record.transitions, item.type);
      if (
        !transition ||
        !object(transition.metadata_json) ||
        !object(transition.metadata_json.snapshot)
      )
        throw new Error(
          "Request details are missing; repair this request before assigning a Director.",
        );
      const metadata = transition.metadata_json,
        snapshot = metadata.snapshot as Record<string, unknown>,
        field = directorField(item.type);
      const developerTestRepair = Boolean(
        identity.developer &&
        directorId === TEST_DIRECTOR_ID &&
        (!existing?.assigned_user_id || !snapshot[field]) &&
        !steps.some((step) => step.decision || step.status_code === "COMPLETE"),
      );
      if (
        !developerTestRepair &&
        steps.some(
          (step) =>
            step.assigned_user_id && step.assigned_user_id !== directorId,
        )
      )
        throw new Error(
          "An existing Director cannot be reassigned from this dialog.",
        );
      if (
        !developerTestRepair &&
        existing?.assigned_user_id &&
        existing.assigned_user_id !== directorId
      )
        throw new Error(
          "An existing Director cannot be reassigned from this dialog.",
        );
      if (
        !developerTestRepair &&
        snapshot[field] &&
        snapshot[field] !== directorId
      )
        throw new Error("Use the Director already recorded on this request.");
      if (existing?.assigned_user_id && snapshot[field] === directorId)
        return { key: item.key, directorId };
      if (
        existing &&
        !existing.assigned_user_id &&
        (existing.decision || existing.status_code === "COMPLETE")
      )
        throw new Error(
          "A completed approval step must be repaired separately.",
        );
      if (existing && (!existing.assigned_user_id || developerTestRepair))
        await tx.approvalStep.update({
          where: { id: existing.id },
          data: { assigned_user_id: directorId },
        });
      else if (!existing)
        await tx.approvalStep.create({
          data: {
            submission_id: record.id,
            step_number:
              Math.max(
                0,
                ...record.approval_steps.map((step) => step.step_number),
              ) + 1,
            required_role: "DIRECTOR",
            assigned_user_id: directorId,
            status_code: "PENDING",
          },
        });
      if (!snapshot[field] || developerTestRepair)
        await tx.submissionTransition.update({
          where: { id: transition.id },
          data: {
            metadata_json: {
              ...metadata,
              snapshot: { ...snapshot, [field]: directorId },
            } as Prisma.InputJsonValue,
          },
        });
      await tx.auditEvent.create({
        data: {
          organization_id: identity.organizationId,
          submission_id: record.id,
          event_type: "finance.bank_director_assigned",
          actor_type: "INTERNAL_USER",
          actor_user_id: identity.userId,
          payload_json: {
            directorId,
            previousDirectorId: existing?.assigned_user_id ?? null,
            source: "payment_list_preparation",
            developerTestRepair,
            previousSnapshotDirectorId:
              typeof snapshot[field] === "string" ? snapshot[field] : null,
          },
        },
      });
      return { key: item.key, directorId };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}
