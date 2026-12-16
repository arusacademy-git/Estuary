import { Prisma } from '@prisma/client';
import { z } from 'zod';

import { auth } from '@/auth';
import {
  SUBPROJECT_NAME_MAX_LENGTH,
  SUBPROJECT_SUFFIX_MAX_LENGTH,
  SUBPROJECT_SUFFIX_PATTERN,
  subprojectCode,
  type AdminSubproject,
  type SubprojectDirectoryData,
  type SubprojectParent,
} from '@/features/administration/subprojects';
import {
  adminAuditRow,
  changedFields,
  writeAdminAudit,
} from '@/lib/administration/audit';
import { dataResponse } from '@/lib/api/response';
import type { EstuarySessionUser } from '@/lib/auth/types';
import { prisma } from '@/lib/db/prisma';
import { DIVISION_OPTIONS } from '@/shared/constants/payment-options';

export const dynamic = 'force-dynamic';

const hiddenProjectCodes = ['GENERAL', 'PROGRAMME'];
const identifier = z.string().trim().min(1).max(200);
const inputSchema = z.object({
  id: identifier.optional(),
  projectId: identifier,
  suffix: z
    .string()
    .trim()
    .toUpperCase()
    .max(SUBPROJECT_SUFFIX_MAX_LENGTH)
    .regex(new RegExp(`^${SUBPROJECT_SUFFIX_PATTERN}$`)),
  name: z.string().trim().min(1).max(SUBPROJECT_NAME_MAX_LENGTH),
  active: z.boolean(),
});
const deleteSchema = z.object({ id: identifier });
const projectSelect = {
  id: true,
  code: true,
  name: true,
  is_archived: true,
} as const;
const withParent = { project: { select: projectSelect } } as const;
type SubprojectRow = Prisma.SubprojectGetPayload<{
  include: typeof withParent;
}>;

class SubprojectError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

function asSubproject(row: SubprojectRow): AdminSubproject {
  return {
    id: row.id,
    code: subprojectCode(row.project.code, row.suffix),
    suffix: row.suffix,
    name: row.name,
    active: row.is_active,
    project: row.project,
  };
}

function fallbackProjects(organizationId: string): SubprojectParent[] {
  // The beta Projects directory shows these codes even before a Project row exists.
  if (organizationId !== 'beta-arus-org') return [];
  return DIVISION_OPTIONS.map((code) => ({
    id: `programme-${code}`,
    code,
    name: code,
    is_archived: false,
  }));
}

async function resolveParent(
  tx: Prisma.TransactionClient,
  organizationId: string,
  projectId: string
): Promise<SubprojectParent> {
  const project = await tx.project.findFirst({
    where: { id: projectId, organization_id: organizationId },
    select: projectSelect,
  });
  if (project) return project;

  const fallback = fallbackProjects(organizationId).find(
    (entry) => entry.id === projectId
  );
  if (fallback) {
    return tx.project.upsert({
      where: {
        organization_id_code: {
          organization_id: organizationId,
          code: fallback.code,
        },
      },
      create: {
        organization_id: organizationId,
        code: fallback.code,
        name: fallback.name,
      },
      update: {},
      select: projectSelect,
    });
  }

  throw new SubprojectError('Choose a project from this organization.', 400);
}

function errorResponse(error: unknown) {
  if (error instanceof SubprojectError) {
    return Response.json({ message: error.message }, { status: error.status });
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      return Response.json(
        { message: 'That subproject code already exists under this project.' },
        { status: 409 }
      );
    }
    if (error.code === 'P2034') {
      return Response.json(
        {
          message: 'The directory changed while saving. Reload and try again.',
        },
        { status: 409 }
      );
    }
  }
  console.error('Subproject directory request failed.', error);
  return Response.json(
    { message: 'The subproject directory could not be updated or loaded.' },
    { status: 503 }
  );
}

function forbidden() {
  return Response.json(
    { message: 'Administrator access required.' },
    { status: 403 }
  );
}

export async function GET() {
  const actor = (await auth())?.user;
  if (!actor?.isAdministrator) return forbidden();

  try {
    const organizationId = actor.organizationId;
    const [projects, subprojects] = await Promise.all([
      prisma.project.findMany({
        where: {
          organization_id: organizationId,
          code: { notIn: hiddenProjectCodes },
        },
        select: projectSelect,
      }),
      prisma.subproject.findMany({
        where: { project: { organization_id: organizationId } },
        include: withParent,
        orderBy: [{ project: { code: 'asc' } }, { suffix: 'asc' }],
      }),
    ]);
    const storedCodes = new Set(projects.map((item) => item.code));
    const visibleProjects = [
      ...projects.filter((item) => !item.is_archived),
      ...fallbackProjects(organizationId).filter(
        (item) => !storedCodes.has(item.code)
      ),
    ].sort((a, b) => a.code.localeCompare(b.code));
    return dataResponse<SubprojectDirectoryData>({
      projects: visibleProjects,
      subprojects: subprojects.map(asSubproject),
    });
  } catch (error) {
    return errorResponse(error);
  }
}

async function findSubproject(
  tx: Prisma.TransactionClient,
  organizationId: string,
  id: string
) {
  const item = await tx.subproject.findFirst({
    where: { id, project: { organization_id: organizationId } },
    include: withParent,
  });
  if (!item) throw new SubprojectError('Subproject not found.', 404);
  return item;
}

function auditValues(item: AdminSubproject | null) {
  return {
    code: item?.code ?? null,
    name: item?.name ?? null,
    project: item ? `${item.project.code} — ${item.project.name}` : null,
    active: item?.active ?? null,
  };
}

async function audit(
  tx: Prisma.TransactionClient,
  actor: EstuarySessionUser,
  action: 'created' | 'updated' | 'deleted',
  subject: AdminSubproject,
  before: AdminSubproject | null,
  after: AdminSubproject | null
) {
  const changes = changedFields(auditValues(before), auditValues(after));
  if (!changes.length) return;
  await writeAdminAudit(tx, [
    adminAuditRow({
      actor,
      action: `subproject.${action}`,
      subjectId: subject.id,
      subject: `${subject.code} — ${subject.name}`,
      changes,
    }),
  ]);
}

async function save(request: Request, editing: boolean) {
  const actor = (await auth())?.user;
  if (!actor?.isAdministrator) return forbidden();

  const body: unknown = await request.json().catch(() => null);
  const parsed = inputSchema.safeParse(body);
  if (!parsed.success || (editing && !parsed.data.id)) {
    return Response.json(
      {
        message:
          'Choose a project, enter a subproject name, and use only letters and numbers in the code suffix.',
      },
      { status: 400 }
    );
  }
  const input = parsed.data;
  const id = editing ? input.id : undefined;

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const existing = id
          ? await findSubproject(tx, actor.organizationId, id)
          : null;
        const project =
          existing?.project_id === input.projectId
            ? existing.project
            : await resolveParent(tx, actor.organizationId, input.projectId);
        if (
          hiddenProjectCodes.includes(project.code) ||
          (project.is_archived && project.id !== existing?.project_id)
        ) {
          throw new SubprojectError(
            'Choose a project that has not been removed.',
            400
          );
        }
        const data = {
          project_id: project.id,
          suffix: input.suffix,
          name: input.name,
          is_active: input.active,
        };
        const row = existing
          ? await tx.subproject.update({
              where: { id: existing.id },
              data,
              include: withParent,
            })
          : await tx.subproject.create({ data, include: withParent });
        const saved = asSubproject(row);
        await audit(
          tx,
          actor,
          existing ? 'updated' : 'created',
          saved,
          existing ? asSubproject(existing) : null,
          saved
        );
        return saved;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
    return dataResponse(result, { status: editing ? 200 : 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

export function POST(request: Request) {
  return save(request, false);
}

export function PATCH(request: Request) {
  return save(request, true);
}

export async function DELETE(request: Request) {
  const actor = (await auth())?.user;
  if (!actor?.isAdministrator) return forbidden();

  const parsed = deleteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { message: 'Choose a subproject to delete.' },
      { status: 400 }
    );
  }
  try {
    await prisma.$transaction(
      async (tx) => {
        const row = await findSubproject(
          tx,
          actor.organizationId,
          parsed.data.id
        );
        await tx.subproject.delete({ where: { id: row.id } });
        const item = asSubproject(row);
        await audit(tx, actor, 'deleted', item, item, null);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
    return new Response(null, { status: 204 });
  } catch (error) {
    return errorResponse(error);
  }
}
