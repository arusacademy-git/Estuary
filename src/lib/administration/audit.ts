import { ActorType, Prisma } from '@prisma/client';

import type { EstuarySessionUser } from '@/lib/auth/types';

export type AuditValue = string | number | boolean | null;
export type AdminChange = { field: string; before: AuditValue; after: AuditValue };

export function changedFields<T extends object>(
  before: T,
  after: T,
): AdminChange[] {
  const oldValues = before as Record<string, AuditValue>;
  const newValues = after as Record<string, AuditValue>;
  return Object.keys(after).flatMap((field) =>
    oldValues[field] === newValues[field]
      ? []
      : [{ field, before: oldValues[field] ?? null, after: newValues[field] }],
  );
}

export function adminAuditRow(input: {
  actor: EstuarySessionUser;
  action: string;
  subjectId: string;
  subject: string;
  changes: AdminChange[];
}): Prisma.AuditEventCreateManyInput {
  return {
    organization_id: input.actor.organizationId,
    event_type: `administration.${input.action}`,
    actor_type: ActorType.INTERNAL_USER,
    actor_user_id: input.actor.developer?.signedInUserId ?? input.actor.userId,
    payload_json: {
      subjectId: input.subjectId,
      subject: input.subject,
      changes: input.changes,
      ...(input.actor.developer ? { actingAs: input.actor.developer.persona } : {}),
    },
  };
}

export async function writeAdminAudit(
  tx: Prisma.TransactionClient,
  rows: Prisma.AuditEventCreateManyInput[],
) {
  if (rows.length) await tx.auditEvent.createMany({ data: rows });
}
