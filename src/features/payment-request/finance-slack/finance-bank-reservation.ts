import { AsyncLocalStorage } from "node:async_hooks";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

// Server-only context. A request body/header can never grant access to a reservation.
const context = new AsyncLocalStorage<{
  id: string;
  tx: Prisma.TransactionClient;
}>();
export const BANK_GROUP_TYPE = "BANK_PAYMENT_GROUP";
export const bankReadyStates: Record<string, string[]> = {
  PV: ["APPROVED_FOR_PAYMENT", "FINANCE_PROCESSING"],
  INV: ["PENDING_FINANCE_REVIEW"],
  TA: ["PENDING_FINANCE_VERIFICATION"],
  CA: ["PENDING_FINANCE_PROCESSING"],
  PC: ["PENDING_FINANCE_PAYMENT"],
  CL: [
    "PENDING_FINANCE_PROCESSING",
    "PENDING_FINANCE_VERIFICATION",
    "APPROVED_FOR_PAYMENT",
  ],
};
export function withBankReservation<T>(
  id: string,
  tx: Prisma.TransactionClient,
  fn: () => Promise<T>,
) {
  return context.run({ id, tx }, fn);
}
export function bankTransaction<T>(
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
  options?: { timeout?: number; maxWait?: number },
): Promise<T> {
  const existing = context.getStore();
  return existing ? fn(existing.tx) : prisma.$transaction(fn, options);
}
export const bankObject = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

export async function assertBankReservation(
  tx: Prisma.TransactionClient,
  id: string,
) {
  // Every reservation and legacy processing writer takes the same row lock before reading.
  const rows = await tx.$queryRaw<
    Array<{ id: string; current_state_code: string }>
  >(Prisma.sql`
    SELECT id, current_state_code FROM submissions
    WHERE id = ${id} OR submission_number = ${id} ORDER BY id FOR UPDATE
  `);
  const row = rows[0];
  if (
    !row ||
    !Object.values(bankReadyStates).flat().includes(row.current_state_code)
  )
    return;
  const reservations = await tx.exportBatchItem.findMany({
    where: {
      submission_id: row.id,
      export_batch: {
        export_type: BANK_GROUP_TYPE,
        status: { not: "CANCELLED" },
      },
    },
    select: { export_batch_id: true, snapshot_json: true },
  });
  if (
    reservations.some(
      (item) =>
        !bankObject(item.snapshot_json).released &&
        !bankObject(item.snapshot_json).bankAccepted &&
        item.export_batch_id !== context.getStore()?.id,
    )
  ) {
    throw new Error(
      "This payment belongs to a reserved bank group. Resume or cancel that group in By batch first.",
    );
  }
}
