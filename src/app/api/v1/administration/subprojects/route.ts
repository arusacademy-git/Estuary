import { Prisma } from "@prisma/client";
import { z } from "zod";

import { auth } from "@/auth";
import {
  SUBPROJECT_NAME_MAX_LENGTH,
  SUBPROJECT_SUFFIX_MAX_LENGTH,
  SUBPROJECT_SUFFIX_PATTERN,
} from "@/features/administration/subprojects";
import {
  asSubproject,
  audit,
  errorResponse,
  forbidden,
  hiddenProjectCodes,
  loadSubprojectDirectory,
  loadInvoiceSubprojects,
  resolveParent,
  SubprojectError,
  withParent,
} from "@/lib/administration/subproject-directory";
import { dataResponse } from "@/lib/api/response";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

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
export async function GET(request?: Request) {
  const actor = (await auth())?.user;
  const query = request ? new URL(request.url).searchParams : null;
  if (query?.get("routing") === "1") {
    if (!actor)
      return Response.json({ message: "Sign in required." }, { status: 401 });
    const projectCode = z
      .string()
      .trim()
      .min(1)
      .max(200)
      .safeParse(query.get("projectCode"));
    if (!projectCode.success)
      return Response.json(
        { message: "Choose a project first." },
        { status: 400 },
      );
    try {
      const membership = await prisma.userOrgMembership.findFirst({
        where: {
          organization_id: actor.organizationId,
          user_id: actor.userId,
          is_active: true,
          membership_status: "ACTIVE",
        },
        select: { id: true },
      });
      if (!membership)
        return Response.json(
          { message: "Active organization membership required." },
          { status: 403 },
        );
      return dataResponse(
        await loadInvoiceSubprojects(
          prisma,
          actor.organizationId,
          projectCode.data,
        ),
      );
    } catch (error) {
      return errorResponse(error);
    }
  }
  if (!actor?.isAdministrator) return forbidden();

  try {
    return dataResponse(
      await loadSubprojectDirectory(prisma, actor.organizationId),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
async function findSubproject(
  tx: Prisma.TransactionClient,
  organizationId: string,
  id: string,
) {
  const item = await tx.subproject.findFirst({
    where: { id, project: { organization_id: organizationId } },
    include: withParent,
  });
  if (!item) throw new SubprojectError("Subproject not found.", 404);
  return item;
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
          "Choose a project, enter a subproject name, and use only letters and numbers in the code suffix.",
      },
      { status: 400 },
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
            "Choose a project that has not been removed.",
            400,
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
          existing ? "updated" : "created",
          saved,
          existing ? asSubproject(existing) : null,
          saved,
        );
        return saved;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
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
      { message: "Choose a subproject to delete." },
      { status: 400 },
    );
  }
  try {
    await prisma.$transaction(
      async (tx) => {
        const row = await findSubproject(
          tx,
          actor.organizationId,
          parsed.data.id,
        );
        await tx.subproject.delete({ where: { id: row.id } });
        const item = asSubproject(row);
        await audit(tx, actor, "deleted", item, item, null);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return new Response(null, { status: 204 });
  } catch (error) {
    return errorResponse(error);
  }
}
