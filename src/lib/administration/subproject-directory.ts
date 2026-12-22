import { Prisma } from "@prisma/client";
import {
  subprojectCode,
  invoiceSubprojectChoices,
  type InvoiceSubprojectChoices,
  type AdminSubproject,
  type SubprojectDirectoryData,
  type SubprojectParent,
} from "@/features/administration/subprojects";
import {
  adminAuditRow,
  changedFields,
  writeAdminAudit,
} from "@/lib/administration/audit";
import type { EstuarySessionUser } from "@/lib/auth/types";
import { DIVISION_OPTIONS } from "@/shared/constants/payment-options";

export const hiddenProjectCodes = ["GENERAL", "PROGRAMME"];
const projectSelect = {
  id: true,
  code: true,
  name: true,
  is_archived: true,
} as const;
export const withParent = { project: { select: projectSelect } } as const;
type SubprojectRow = Prisma.SubprojectGetPayload<{
  include: typeof withParent;
}>;

export class SubprojectError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export function asSubproject(row: SubprojectRow): AdminSubproject {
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
  if (organizationId !== "beta-arus-org") return [];
  return DIVISION_OPTIONS.map((code) => ({
    id: `programme-${code}`,
    code,
    name: code,
    is_archived: false,
  }));
}

export async function resolveParent(
  tx: Prisma.TransactionClient,
  organizationId: string,
  projectId: string,
): Promise<SubprojectParent> {
  const project = await tx.project.findFirst({
    where: { id: projectId, organization_id: organizationId },
    select: projectSelect,
  });
  if (project) return project;

  const fallback = fallbackProjects(organizationId).find(
    (entry) => entry.id === projectId,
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

  throw new SubprojectError("Choose a project from this organization.", 400);
}

export function errorResponse(error: unknown) {
  if (error instanceof SubprojectError) {
    return Response.json({ message: error.message }, { status: error.status });
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return Response.json(
        { message: "That subproject code already exists under this project." },
        { status: 409 },
      );
    }
    if (error.code === "P2034") {
      return Response.json(
        {
          message: "The directory changed while saving. Reload and try again.",
        },
        { status: 409 },
      );
    }
  }
  console.error("Subproject directory request failed.", error);
  return Response.json(
    { message: "The subproject directory could not be updated or loaded." },
    { status: 503 },
  );
}

export function forbidden() {
  return Response.json(
    { message: "Administrator access required." },
    { status: 403 },
  );
}

export async function loadSubprojectDirectory(
  client: Prisma.TransactionClient,
  organizationId: string,
): Promise<SubprojectDirectoryData> {
  const [projects, subprojects] = await Promise.all([
    client.project.findMany({
      where: {
        organization_id: organizationId,
        code: { notIn: hiddenProjectCodes },
      },
      select: projectSelect,
    }),
    client.subproject.findMany({
      where: { project: { organization_id: organizationId } },
      include: withParent,
      orderBy: [{ project: { code: "asc" } }, { suffix: "asc" }],
    }),
  ]);
  const storedCodes = new Set(projects.map((item) => item.code));
  const visibleProjects = [
    ...projects.filter((item) => !item.is_archived),
    ...fallbackProjects(organizationId).filter(
      (item) => !storedCodes.has(item.code),
    ),
  ].sort((a, b) => a.code.localeCompare(b.code));
  return {
    projects: visibleProjects,
    subprojects: subprojects.map(asSubproject),
  };
}

function auditValues(item: AdminSubproject | null) {
  return {
    code: item?.code ?? null,
    name: item?.name ?? null,
    project: item ? `${item.project.code} — ${item.project.name}` : null,
    active: item?.active ?? null,
  };
}

export async function audit(
  tx: Prisma.TransactionClient,
  actor: EstuarySessionUser,
  action: "created" | "updated" | "deleted",
  subject: AdminSubproject,
  before: AdminSubproject | null,
  after: AdminSubproject | null,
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

// Requester-safe options: compute fallback from ALL project rows, then expose active rows only.
export async function loadInvoiceSubprojects(
  client: Pick<Prisma.TransactionClient, "project" | "subproject">,
  organizationId: string,
  projectCode: string,
): Promise<InvoiceSubprojectChoices> {
  const code = projectCode.trim().toUpperCase();
  const project = await client.project.findFirst({
    where: {
      organization_id: organizationId,
      code: { equals: code, mode: "insensitive" },
      is_active: true,
      is_archived: false,
      NOT: { code: { in: hiddenProjectCodes } },
    },
    select: { id: true, code: true },
  });
  if (!project)
    throw new SubprojectError(
      "Choose an active project from your organization.",
      404,
    );
  const rows = await client.subproject.findMany({
    where: {
      project_id: project.id,
      project: { organization_id: organizationId },
    },
    select: { id: true, suffix: true, name: true, is_active: true },
    orderBy: { suffix: "asc" },
  });
  return invoiceSubprojectChoices(project, rows);
}
