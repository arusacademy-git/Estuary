import type { Prisma } from '@prisma/client';

export async function programmeManagersByCode(
  tx: Prisma.TransactionClient,
  organizationId: string,
  programmeCodes: string[],
  { allowUnassigned = false }: { allowUnassigned?: boolean } = {},
) {
  const codes = [...new Set(programmeCodes.map((code) => code.trim().toUpperCase()))];
  if (!codes.length || codes.some((code) => !code)) {
    throw new Error('Choose a project code for every request item.');
  }
  const now = new Date();
  const programmes = await tx.project.findMany({
    where: { organization_id: organizationId, code: { in: codes }, is_active: true, is_archived: false },
    select: {
      code: true,
      manager_assignments: {
        where: {
          is_active: true,
          effective_from: { lte: now },
          OR: [{ effective_until: null }, { effective_until: { gt: now } }],
        },
        select: {
          membership: { select: { user_id: true, organization_id: true, is_active: true, membership_status: true } },
        },
      },
    },
  });
  const byCode = new Map(programmes.map((programme) => [
    programme.code,
    programme.manager_assignments
      .filter((assignment) => assignment.membership.organization_id === organizationId && assignment.membership.is_active && assignment.membership.membership_status === 'ACTIVE')
      .map((assignment) => assignment.membership.user_id),
  ]));
  const managerByCode = new Map<string, string>();
  for (const code of codes) {
    const assigned = byCode.get(code);
    if (!assigned?.length) {
      if (allowUnassigned) continue;
      throw new Error(`Assign a Manager to project ${code} in Administration before submitting.`);
    }
    if (assigned.length !== 1) throw new Error(`Project ${code} must have exactly one active Manager.`);
    managerByCode.set(code, assigned[0]);
  }
  return managerByCode;
}

export async function programmeManagerIds(
  tx: Prisma.TransactionClient,
  organizationId: string,
  programmeCodes: string[],
  options?: { allowUnassigned?: boolean },
) {
  const managerByCode = await programmeManagersByCode(tx, organizationId, programmeCodes, options);
  return [...new Set(managerByCode.values())];
}

export async function singleProgrammeManagerId(
  tx: Prisma.TransactionClient,
  organizationId: string,
  projectCodes: string[],
) {
  const [managerId, ...otherManagers] = await programmeManagerIds(tx, organizationId, projectCodes);
  if (otherManagers.length) {
    throw new Error('The selected projects have different Managers. Submit a separate request for each Manager.');
  }
  return managerId;
}

export async function paymentProgrammeManagerIds(
  tx: Prisma.TransactionClient,
  organizationId: string,
  programmeCodes: string[],
  options: { requesterId: string; approvalRequired: boolean },
) {
  const managerIds = await programmeManagerIds(tx, organizationId, programmeCodes, {
    allowUnassigned: !options.approvalRequired,
  });
  if (options.approvalRequired && managerIds.includes(options.requesterId)) {
    throw new Error('Assign another Manager to the project in Administration before submitting. A requester cannot approve their own payment.');
  }
  return managerIds.filter((id) => id !== options.requesterId);
}

export function requireSameManagerIds(assigned: string[], submitted: string[]) {
  const actual = new Set(submitted);
  if (actual.size !== assigned.length || assigned.some((id) => !actual.has(id))) {
    throw new Error('The programme Manager assignment changed. Reload the form and submit again.');
  }
}
