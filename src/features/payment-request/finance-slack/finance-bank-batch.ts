import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { EstuaryIdentity } from "@/lib/auth/types";
import {
  matchesFinancePaymentType,
  type PaymentListKey,
} from "./finance-payment-list-preparation";
import {
  BANK_GROUP_TYPE,
  bankObject,
  bankReadyStates,
  withBankReservation,
} from "./finance-bank-reservation";
import { processClaimByFinanceInDatabase } from "@/data/payment-requests/claims/prisma-repository";
import { processInvoicePaymentByFinanceInDatabase } from "@/data/payment-requests/invoice-payment/prisma-repository";
import { completeTravelAllowanceByFinanceInDatabase } from "@/data/payment-requests/travel-allowance/prisma-repository";
import { payCashAdvanceByFinanceInDatabase } from "@/data/payment-requests/cash-advance/prisma-cash-advance-repository";
import { verifyPettyCashByFinanceInDatabase } from "@/data/payment-requests/petty-cash/prisma-repository";
import {
  startPaymentVoucherFinanceProcessingInDatabase,
  savePaymentVoucherFinanceInformationInDatabase,
  markPaymentVoucherPaymentProcessedInDatabase,
} from "@/data/payment-vouchers/prisma-payment-voucher-repository";

export type PreparedBankPayment = PaymentListKey & {
  paymentDate: string;
  paymentReference: string;
  notes?: string;
  beneficiaryName?: string;
  bankName?: string;
  bankAccountNumber?: string;
  identificationNumber?: string;
  expectedUpdatedAt: string;
};
const include = { items: { orderBy: { created_at: "asc" as const } } };
async function requireFinance(
  db: Prisma.TransactionClient,
  identity: EstuaryIdentity,
) {
  if (
    !(await db.userOrgMembership.findFirst({
      where: {
        organization_id: identity.organizationId,
        user_id: identity.userId,
        is_active: true,
        membership_status: "ACTIVE",
        roles: { some: { role: "FINANCE_ADMIN" } },
      },
      select: { id: true },
    }))
  )
    throw new Error("An active Finance membership is required.");
}
function idOf(item: PaymentListKey) {
  if (
    !item.key.startsWith(`${item.type}:`) ||
    !item.key.slice(item.type.length + 1)
  )
    throw new Error("Invalid payment key.");
  return item.key.slice(item.type.length + 1);
}
async function lockPayments(tx: Prisma.TransactionClient, ids: string[]) {
  if (ids.length)
    await tx.$queryRaw(
      Prisma.sql`SELECT id FROM submissions WHERE id IN (${Prisma.join([...ids].sort())}) ORDER BY id FOR UPDATE`,
    );
}
export async function listBankGroups(identity: EstuaryIdentity) {
  await requireFinance(prisma, identity);
  const groups = await prisma.exportBatch.findMany({
    where: {
      organization_id: identity.organizationId,
      export_type: BANK_GROUP_TYPE,
    },
    include,
    orderBy: { created_at: "desc" },
    take: 500,
  });
  const records = await prisma.submission.findMany({
    where: {
      organization_id: identity.organizationId,
      id: { in: groups.flatMap((g) => g.items.map((i) => i.submission_id)) },
    },
    select: {
      id: true,
      current_state_code: true,
      approval_steps: {
        where: { required_role: "DIRECTOR" },
        orderBy: { step_number: "desc" },
        take: 1,
        select: { assigned_user_id: true },
      },
    },
  });
  const directorIds = [
    ...new Set(
      records.flatMap((record) =>
        record.approval_steps?.[0]?.assigned_user_id
          ? [record.approval_steps[0].assigned_user_id]
          : [],
      ),
    ),
  ];
  const directors = directorIds.length
    ? await prisma.user.findMany({
      where: {
        id: { in: directorIds },
        memberships: { some: { organization_id: identity.organizationId } },
      },
      select: { id: true, name: true },
    })
    : [];
  const directorNames = new Map(
    directors.map((person) => [person.id, person.name]),
  );
  const states = new Map(records.map((r) => [r.id, r.current_state_code]));
  const namesBySubmission = new Map(
    records.map((record) => [
      record.id,
      directorNames.get(record.approval_steps?.[0]?.assigned_user_id || "") ||
      "",
    ]),
  );
  return groups.map((g) => ({
    id: g.id,
    status: g.status,
    method: bankObject(g.filter_json).method,
    createdAt: g.created_at.toISOString(),
    items: g.items.map((i) => ({
      ...bankObject(i.snapshot_json),
      status: states.get(i.submission_id) ?? "UNAVAILABLE",
      directorName: namesBySubmission.get(i.submission_id) || "",
    })),
  }));
}
export async function reserveBankGroup(
  identity: EstuaryIdentity,
  method: "individual" | "bulk",
  items: PreparedBankPayment[],
  requestKey: string,
) {
  const ids = items.map(idOf);
  if (!ids.length || ids.length > 100 || new Set(ids).size !== ids.length)
    throw new Error("Choose 1-100 different payments.");
  return prisma.$transaction(
    async (tx) => {
      await requireFinance(tx, identity);
      await lockPayments(tx, ids);
      // Client-generated operation ID makes an interrupted Reserve safely retryable.
      const prior = await tx.exportBatch.findFirst({
        where: {
          organization_id: identity.organizationId,
          export_type: BANK_GROUP_TYPE,
          requested_by_id: identity.userId,
          filter_json: { path: ["requestKey"], equals: requestKey },
        },
        include,
      });
      if (prior) return { id: prior.id, status: prior.status };
      const records = await tx.submission.findMany({
        where: { id: { in: ids }, organization_id: identity.organizationId },
        include: { submitted_by: { select: { name: true } } },
      });
      const reservations = await tx.exportBatchItem.findMany({
        where: {
          submission_id: { in: ids },
          export_batch: {
            export_type: BANK_GROUP_TYPE,
            status: { not: "CANCELLED" },
          },
        },
      });
      for (const old of reservations) {
        const snapshot = bankObject(old.snapshot_json),
          record = records.find((r) => r.id === old.submission_id);
        if (
          snapshot.bankAccepted &&
          record &&
          bankReadyStates[String(snapshot.type)]?.includes(
            record.current_state_code,
          )
        ) {
          await tx.exportBatchItem.update({
            where: { id: old.id },
            data: {
              snapshot_json: {
                ...snapshot,
                released: true,
                returnedForReprocessing: true,
              } as Prisma.InputJsonValue,
            },
          });
          snapshot.released = true;
          old.snapshot_json = snapshot as Prisma.JsonObject;
        }
      }
      if (reservations.some((i) => !bankObject(i.snapshot_json).released))
        throw new Error(
          "A selected payment already belongs to a bank group. Resume it in By batch.",
        );
      let cents = 0;
      const snapshots = items.map((item) => {
        const r = records.find((r) => r.id === idOf(item));
        if (
          !r ||
          !matchesFinancePaymentType(item.type, r.payment_type) ||
          !bankReadyStates[item.type]?.includes(r.current_state_code)
        )
          throw new Error(
            "A payment is no longer ready for Finance processing. Refresh and review it again.",
          );
        if (r.updated_at.toISOString() !== item.expectedUpdatedAt)
          throw new Error(
            `${r.submission_number ?? r.id} changed. Refresh and verify it again.`,
          );
        if (
          !/^\d{4}-\d{2}-\d{2}$/.test(item.paymentDate) ||
          !Number.isFinite(Date.parse(item.paymentDate)) ||
          new Date(`${item.paymentDate}T00:00:00Z`)
            .toISOString()
            .slice(0, 10) !== item.paymentDate ||
          !item.paymentReference.trim()
        )
          throw new Error("A valid payment date and reference are required.");
        if (item.type === "CL") {
          const day = Number(item.paymentDate.slice(8)),
            month = Number(item.paymentDate.slice(5, 7));
          const last = new Date(
            Date.UTC(Number(item.paymentDate.slice(0, 4)), month, 0),
          ).getUTCDate();
          if (day !== 15 && day !== (month === 2 ? last : 30))
            throw new Error(
              "Claims must use the 15th or 30th run (February: month-end).",
            );
        }
        const amount = Number(r.total_amount);
        cents += Math.round(amount * 100);
        if (
          !Number.isFinite(amount) ||
          amount <= 0 ||
          (method === "bulk" && amount < 1)
        )
          throw new Error(
            "Check payment amounts before preparing the bank group.",
          );
        return {
          submission_id: r.id,
          snapshot_json: {
            ...item,
            amount,
            reference: r.submission_number || r.id,
            requester: r.submitted_by.name || "Requester",
            projectName: "",
            purpose: r.description || "",
            released: false,
          } as Prisma.InputJsonValue,
        };
      });
      if (method === "bulk" && cents > 25000000)
        throw new Error(
          "The supplied Maybank template allows up to RM250,000 per group.",
        );
      const group = await tx.exportBatch.create({
        data: {
          organization_id: identity.organizationId,
          export_type: BANK_GROUP_TYPE,
          status: "RESERVED",
          requested_by_id: identity.userId,
          filter_json: { method, requestKey },
          items: { create: snapshots },
        },
      });
      return { id: group.id, status: group.status };
    },
    { timeout: 30000 },
  );
}
export async function cancelBankGroup(identity: EstuaryIdentity, id: string) {
  return prisma.$transaction(async (tx) => {
    await requireFinance(tx, identity);
    const group = await tx.exportBatch.findFirst({
      where: {
        id,
        organization_id: identity.organizationId,
        export_type: BANK_GROUP_TYPE,
      },
      include,
    });
    if (!group) throw new Error("Bank group not found.");
    await lockPayments(
      tx,
      group.items.map((i) => i.submission_id),
    );
    const fresh = await tx.exportBatch.findUniqueOrThrow({ where: { id } });
    if (fresh.status === "CANCELLED") return;
    if (fresh.status !== "RESERVED")
      throw new Error(
        "Only a group not yet confirmed processed can be cancelled.",
      );
    await tx.exportBatch.update({
      where: { id },
      data: {
        status: "CANCELLED",
        reason_text:
          "Finance cancelled bank preparation; requests remain pending.",
        completed_at: new Date(),
      },
    });
  });
}
export async function confirmBankGroup(
  identity: EstuaryIdentity,
  id: string,
  acceptedKeys: string[],
  bankCount: number,
  bankTotalCents: number,
  rejectionReasons: Record<string, string> = {},
) {
  return prisma.$transaction(
    async (tx) => {
      await requireFinance(tx, identity);
      const group = await tx.exportBatch.findFirst({
        where: {
          id,
          organization_id: identity.organizationId,
          export_type: BANK_GROUP_TYPE,
        },
        include,
      });
      if (!group) throw new Error("Bank group not found.");
      await lockPayments(
        tx,
        group.items.map((i) => i.submission_id),
      );
      const fresh = await tx.exportBatch.findUniqueOrThrow({ where: { id } });
      if (
        [
          "PROCESSED",
          "PARTIALLY_PROCESSED",
          "SENT",
          "SENDING",
          "SEND_UNCERTAIN",
        ].includes(fresh.status)
      )
        return { id, status: fresh.status }; // retry without paying twice
      if (fresh.status !== "RESERVED")
        throw new Error("This bank group cannot be processed.");
      const chosen = new Set(acceptedKeys);
      const accepted = group.items.filter((i) =>
        chosen.has(String(bankObject(i.snapshot_json).key)),
      );
      const total = accepted.reduce(
        (n, i) =>
          n + Math.round(Number(bankObject(i.snapshot_json).amount) * 100),
        0,
      );
      if (
        !chosen.size ||
        accepted.length !== chosen.size ||
        bankCount !== accepted.length ||
        bankTotalCents !== total
      )
        throw new Error(
          "Accepted rows, bank count and bank total must match exactly.",
        );
      if (
        bankObject(group.filter_json).method !== "bulk" &&
        accepted.length !== group.items.length
      )
        throw new Error("Confirm every individual payment in this group.");
      // All accepted transitions and group updates commit together; any validation failure rolls them all back.
      await withBankReservation(id, tx, async () => {
        for (const entry of group.items) {
          const item = bankObject(entry.snapshot_json);
          if (!chosen.has(String(item.key))) {
            await tx.exportBatchItem.update({
              where: { id: entry.id },
              data: {
                snapshot_json: {
                  ...item,
                  released: true,
                  bankRejected: true,
                  bankRejectionReason:
                    rejectionReasons[String(item.key)]?.slice(0, 200) || "",
                } as Prisma.InputJsonValue,
              },
            });
            continue;
          }
          const r = await tx.submission.findUniqueOrThrow({
            where: { id: entry.submission_id },
          });
          if (
            !bankReadyStates[String(item.type)]?.includes(
              r.current_state_code,
            ) ||
            r.updated_at.toISOString() !== item.expectedUpdatedAt ||
            Number(r.total_amount) !== item.amount
          )
            throw new Error(
              `${String(item.reference)} changed after preparation. Cancel and verify the group again.`,
            );
          const date = String(item.paymentDate),
            reference = String(item.paymentReference),
            notes = typeof item.notes === "string" ? item.notes : undefined;
          switch (item.type) {
            case "PV":
              if (r.current_state_code === "APPROVED_FOR_PAYMENT")
                await startPaymentVoucherFinanceProcessingInDatabase(
                  r.id,
                  identity.userId,
                );
              await savePaymentVoucherFinanceInformationInDatabase(r.id, {
                financeId: identity.userId,
                paymentDate: date,
                paymentRemarks: notes,
              });
              await markPaymentVoucherPaymentProcessedInDatabase(
                r.id,
                identity.userId,
              );
              break;
            case "INV":
              await processInvoicePaymentByFinanceInDatabase(
                r.id,
                identity.userId,
                date,
                reference,
              );
              break;
            case "TA":
              await completeTravelAllowanceByFinanceInDatabase(
                r.id,
                identity.userId,
                date,
                reference,
                undefined,
                notes,
              );
              break;
            case "CA":
              await payCashAdvanceByFinanceInDatabase(
                r.id,
                identity.userId,
                date,
                reference,
              );
              break;
            case "PC":
              await verifyPettyCashByFinanceInDatabase(r.id, {
                financeId: identity.userId,
                paymentDate: date,
                paymentReference: reference,
                notes,
              });
              break;
            case "CL":
              await processClaimByFinanceInDatabase(r.id, identity.userId, {
                paymentDate: date,
                paymentReference: reference,
                notes,
              });
              break;
            default:
              throw new Error("Unsupported payment type.");
          }
          await tx.exportBatchItem.update({
            where: { id: entry.id },
            data: {
              snapshot_json: {
                ...item,
                bankAccepted: true,
              } as Prisma.InputJsonValue,
            },
          });
        }
      });
      const status =
        accepted.length === group.items.length
          ? "PROCESSED"
          : "PARTIALLY_PROCESSED";
      await tx.exportBatch.update({
        where: { id },
        data: { status, completed_at: new Date() },
      });
      return { id, status };
    },
    { timeout: 60000, maxWait: 10000 },
  );
}

// Invoked by the existing authenticated sender: the UI cannot remove a row from an exported group.
export async function claimBankGroupsForSlack(
  identity: EstuaryIdentity,
  items: PaymentListKey[],
) {
  return prisma.$transaction(async (tx) => {
    await requireFinance(tx, identity);
    const ids = items.map(idOf),
      keys = new Set(items.map((i) => i.key));
    await lockPayments(tx, ids);
    const members = await tx.exportBatchItem.findMany({
      where: {
        submission_id: { in: ids },
        export_batch: {
          organization_id: identity.organizationId,
          export_type: BANK_GROUP_TYPE,
          status: { not: "CANCELLED" },
        },
      },
      include: { export_batch: { include } },
    });
    if (
      members.some(
        (i) =>
          !bankObject(i.snapshot_json).released &&
          bankObject(i.snapshot_json).slackSent &&
          keys.has(String(bankObject(i.snapshot_json).key)),
      )
    )
      throw new Error("A selected bank payment was already sent to Slack.");
    const groups = [
      ...new Map(
        members
          .filter((i) => !bankObject(i.snapshot_json).released)
          .map((i) => [i.export_batch_id, i.export_batch]),
      ).values(),
    ];
    for (const g of groups) {
      if (!["PROCESSED", "PARTIALLY_PROCESSED"].includes(g.status))
        throw new Error(
          "A bank group is not ready or was already sent. Check By batch before sending again.",
        );
      const accepted = g.items.filter(
        (i) => bankObject(i.snapshot_json).bankAccepted,
      );
      if (
        bankObject(g.filter_json).method === "bulk" &&
        accepted.some((i) => !keys.has(String(bankObject(i.snapshot_json).key)))
      )
        throw new Error(
          "An exported bulk group must be sent together. Resume it from By batch.",
        );
      const changed = await tx.exportBatch.updateMany({
        where: { id: g.id, status: g.status },
        data: { status: "SENDING" },
      });
      if (changed.count !== 1)
        throw new Error("This group is already being sent.");
    }
    return groups.map((g) => g.id);
  });
}
export async function finishBankGroupSend(
  ids: string[],
  deliveredKeys: string[],
  uncertain: boolean,
) {
  const keys = new Set(deliveredKeys);
  for (const id of ids)
    await prisma.$transaction(async (tx) => {
      const group = await tx.exportBatch.findUniqueOrThrow({
        where: { id },
        include,
      });
      for (const i of group.items) {
        const item = bankObject(i.snapshot_json);
        if (keys.has(String(item.key)))
          await tx.exportBatchItem.update({
            where: { id: i.id },
            data: {
              snapshot_json: {
                ...item,
                slackSent: true,
                slackSentAt: new Date().toISOString(),
              } as Prisma.InputJsonValue,
            },
          });
      }
      const all = group.items
        .filter((i) => bankObject(i.snapshot_json).bankAccepted)
        .every(
          (i) =>
            keys.has(String(bankObject(i.snapshot_json).key)) ||
            bankObject(i.snapshot_json).slackSent,
        );
      await tx.exportBatch.update({
        where: { id },
        data: {
          status: all ? "SENT" : uncertain ? "SEND_UNCERTAIN" : "PROCESSED",
        },
      });
    });
}
