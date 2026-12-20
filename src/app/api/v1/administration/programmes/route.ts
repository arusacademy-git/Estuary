import { z } from "zod";
import { auth } from "@/auth";

import {
  createDefaultAdminSettings,
  type AdminProgramme,
} from "@/features/administration/admin-settings";
import { dataResponse } from "@/lib/api/response";
import { adminAuditRow, changedFields, writeAdminAudit } from '@/lib/administration/audit';
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

const betaOrganizationId = "beta-arus-org";
const hiddenSeedCodes = new Set(["GENERAL", "PROGRAMME"]);
const programmeSchema = z.object({
  id: z.string().trim().min(1),
  code: z.string().trim().min(1),
  name: z.string().trim().min(1),
  managerId: z.string().trim(),
  active: z.boolean(),
});
const updateSchema = z.object({
  programmes: z.array(programmeSchema).min(1).max(200),
});

const projectInclude = {
  manager_assignments: {
    where: { is_active: true },
    include: { membership: { include: { user: { select: { name: true } } } } },
  },
} as const;

async function directory(showManagerNames: boolean, routing = false): Promise<AdminProgramme[]> {
  const rows = await prisma.project.findMany({
    where: {
      organization_id: betaOrganizationId,
      code: { notIn: [...hiddenSeedCodes] },
    },
    orderBy: { code: "asc" },
    include: projectInclude,
  });
  const now = new Date();
  const byCode = new Map(rows.map((row) => [row.code, row]));
  const toProgramme = (row: (typeof rows)[number]): AdminProgramme => {
    const assignments = row.manager_assignments.filter(
      (assignment) =>
        assignment.effective_from <= now &&
        (!assignment.effective_until || assignment.effective_until > now) &&
        assignment.membership.organization_id === betaOrganizationId &&
        assignment.membership.is_active &&
        assignment.membership.membership_status === "ACTIVE",
    );
    const manager = routing
      ? (assignments.length === 1 ? assignments[0].membership : undefined)
      : row.manager_assignments[0]?.membership;
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      managerId: manager?.user_id ?? "",
      managerName: showManagerNames ? manager?.user.name : undefined,
      active: row.is_active,
    };
  };
  const defaults = createDefaultAdminSettings().programmes;
  const listed = defaults.flatMap((item) => {
    const row = byCode.get(item.code);
    return row?.is_archived ? [] : [row ? toProgramme(row) : item];
  });
  const defaultCodes = new Set(defaults.map((item) => item.code));
  return [
    ...listed,
    ...rows
      .filter((row) => !row.is_archived && !defaultCodes.has(row.code))
      .map(toProgramme),
  ];
}

export async function GET(request: Request) {
  try {
    const session = await auth();
    const routing = new URL(request.url).searchParams.get("routing") === "1";
    return dataResponse(await directory(session?.user?.organizationId === betaOrganizationId, routing));
  } catch {
    return Response.json(
      { message: "Project settings could not be loaded." },
      { status: 503 },
    );
  }
}

export async function PUT(request: Request) {
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { message: "The project directory is invalid." },
      { status: 400 },
    );
  }
  const { programmes } = parsed.data;
  const actor = (await auth())?.user;
  if (!actor?.isAdministrator || actor.organizationId !== betaOrganizationId) {
    return Response.json(
      { message: "Administrator access required." },
      { status: 403 },
    );
  }

  const ids = new Set(programmes.map((item) => item.id));
  const codes = new Set(programmes.map((item) => item.code.toUpperCase()));
  const invalidDirectory =
    ids.size !== programmes.length ||
    codes.size !== programmes.length ||
    programmes.some((item) => hiddenSeedCodes.has(item.code.toUpperCase()));
  if (invalidDirectory) {
    return Response.json(
      {
        message:
          "Project codes, IDs and Manager accounts must be valid and unique.",
      },
      { status: 400 },
    );
  }

  try {
    const managerIds = [
      ...new Set(programmes.map((item) => item.managerId).filter(Boolean)),
    ];
    const existingProjects = await prisma.project.findMany({
      where: { organization_id: betaOrganizationId },
      include: projectInclude,
    });

    const existingById = new Map(
      existingProjects.map((project) => [project.id, project]),
    );
    const existingByCode = new Map(
      existingProjects.map((project) => [project.code, project]),
    );
    const normalized = programmes.map((item) => {
      const code = item.code.toUpperCase();
      const existing = existingById.get(item.id) ?? existingByCode.get(code);
      return {
        ...item,
        code,
        projectId: existing?.id ?? item.id,
        existing,
      };
    });
    const newProjects = normalized.filter((item) => !item.existing);
    const changedProjects = normalized.filter(
      (item) =>
        item.existing &&
        (item.existing.code !== item.code ||
          item.existing.name !== item.name ||
          item.existing.is_active !== item.active ||
          item.existing.is_archived),
    );
    const changedManagers = normalized.filter((item) => {
      const currentManagerIds =
        item.existing?.manager_assignments.map(
          (assignment) => assignment.membership.user_id,
        ) ?? [];
      return item.managerId
        ? currentManagerIds.length !== 1 ||
            currentManagerIds[0] !== item.managerId
        : currentManagerIds.length > 0;
    });
    const changedManagerIds = [
      ...new Set(changedManagers.map((item) => item.managerId).filter(Boolean)),
    ];
    const memberships = changedManagerIds.length
      ? await prisma.userOrgMembership.findMany({
          where: {
            organization_id: betaOrganizationId,
            user_id: { in: changedManagerIds },
            is_active: true,
            membership_status: "ACTIVE",
            roles: { none: { role: { in: ["DIRECTOR", "OWNER", "FINANCE_ADMIN"] } } },
          },
          select: { id: true, user_id: true },
        })
      : [];
    const membershipByUser = new Map(
      memberships.map((membership) => [membership.user_id, membership.id]),
    );
    const invalidManager = changedManagers.find(
      (item) => item.managerId && !membershipByUser.has(item.managerId),
    );
    if (invalidManager) {
      return Response.json(
        { message: `Choose an active Staff account as the manager for ${invalidManager.code}.` },
        { status: 400 },
      );
    }

    const managerUsers = await prisma.user.findMany({
      where: { id: { in: [
        ...new Set([
          ...managerIds,
          ...existingProjects.flatMap((project) => project.manager_assignments.map((assignment) => assignment.membership.user_id)),
        ]),
      ] } },
      select: { id: true, name: true },
    });
    const managerName = new Map(managerUsers.map((user) => [user.id, user.name]));

    const beforeValues = (project: (typeof existingProjects)[number] | undefined) => ({
      code: project?.code ?? null,
      name: project?.name ?? null,
      manager: project?.manager_assignments[0]?.membership.user_id
        ? managerName.get(project.manager_assignments[0].membership.user_id) ?? project.manager_assignments[0].membership.user_id
        : null,
      active: project?.is_active ?? null,
      archived: project?.is_archived ?? null,
    });
    const defaultByCode = new Map(createDefaultAdminSettings().programmes.map((item) => [item.code, item]));
    const auditRows = normalized.flatMap((item) => {
      const defaultItem = defaultByCode.get(item.code);
      const before = item.existing
        ? beforeValues(item.existing)
        : defaultItem
          ? { code: defaultItem.code, name: defaultItem.name, manager: null, active: defaultItem.active, archived: false }
          : beforeValues(undefined);
      const after = {
        code: item.code,
        name: item.name,
        manager: item.managerId ? managerName.get(item.managerId) ?? item.managerId : null,
        active: item.active,
        archived: false,
      };
      const changes = changedFields(before, after);
      return changes.length ? [adminAuditRow({
        actor,
        action: item.existing || defaultItem ? 'programme.updated' : 'programme.created',
        subjectId: item.projectId,
        subject: `${item.code} — ${item.name}`,
        changes,
      })] : [];
    });
    for (const project of existingProjects) {
      if (project.is_archived || hiddenSeedCodes.has(project.code) || codes.has(project.code.toUpperCase())) continue;
      const before = beforeValues(project);
      const after = { ...before, active: false, archived: true };
      const changes = changedFields(before, after);
      if (changes.length) auditRows.push(adminAuditRow({
        actor,
        action: 'programme.removed',
        subjectId: project.id,
        subject: `${project.code} — ${project.name}`,
        changes,
      }));
    }
    const now = new Date();

    await prisma.$transaction(async (transaction) => {
      const omittedDefaults = createDefaultAdminSettings().programmes.filter(
        (item) => !codes.has(item.code.toUpperCase()),
      );
      if (omittedDefaults.length) {
        await transaction.project.createMany({
          data: omittedDefaults.map((item) => ({
            organization_id: betaOrganizationId,
            code: item.code,
            name: item.name,
            is_active: false,
            is_archived: true,
          })),
          skipDuplicates: true,
        });
      }
      await transaction.project.updateMany({
        where: {
          organization_id: betaOrganizationId,
          code: { notIn: [...codes, ...hiddenSeedCodes] },
          is_archived: false,
        },
        data: { is_archived: true, is_active: false },
      });

      if (newProjects.length) {
        await transaction.project.createMany({
          data: newProjects.map((item) => ({
            id: item.projectId,
            organization_id: betaOrganizationId,
            code: item.code,
            name: item.name,
            is_active: item.active,
            is_archived: false,
          })),
          skipDuplicates: true,
        });
      }

      for (const item of changedProjects) {
        await transaction.project.update({
          where: { id: item.projectId },
          data: {
            code: item.code,
            name: item.name,
            is_active: item.active,
            is_archived: false,
          },
        });
      }

      const managerProjectIds = changedManagers.map((item) => item.projectId);
      if (managerProjectIds.length) {
        await transaction.projectManagerAssignment.updateMany({
          where: {
            project_id: { in: managerProjectIds },
            is_active: true,
          },
          data: { is_active: false, effective_until: now },
        });
      }
      for (const item of changedManagers) {
        if (!item.managerId) continue;
        const membershipId = membershipByUser.get(item.managerId);
        if (!membershipId) continue;
        await transaction.projectManagerAssignment.upsert({
          where: {
            project_id_membership_id: {
              project_id: item.projectId,
              membership_id: membershipId,
            },
          },
          update: {
            is_active: true,
            effective_from: now,
            effective_until: null,
          },
          create: {
            project_id: item.projectId,
            membership_id: membershipId,
          },
        });
      }
      await writeAdminAudit(transaction, auditRows);
    });

    return dataResponse(await directory(true));
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "The project directory could not be saved.",
      },
      { status: 503 },
    );
  }
}
