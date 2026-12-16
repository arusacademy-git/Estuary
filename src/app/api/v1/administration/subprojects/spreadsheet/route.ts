import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import type ExcelJS from 'exceljs';
import { z } from 'zod';

import { auth } from '@/auth';
import {
  MAX_SUBPROJECT_IMPORT_ROWS,
  SUBPROJECT_SHEET_HEADERS,
  SUBPROJECT_SHEET_NAME,
  type SubprojectSheetPreview,
  type SubprojectSheetRow,
} from '@/features/administration/subproject-spreadsheet';
import {
  SUBPROJECT_NAME_MAX_LENGTH,
  SUBPROJECT_SUFFIX_MAX_LENGTH,
  SUBPROJECT_SUFFIX_PATTERN,
  type SubprojectDirectoryData,
} from '@/features/administration/subprojects';
import {
  cellText,
  readGoogleWorkbook,
} from '@/lib/administration/sheet-workbook';
import {
  asSubproject,
  audit,
  errorResponse,
  forbidden,
  loadSubprojectDirectory,
  resolveParent,
  SubprojectError,
  withParent,
} from '@/lib/administration/subproject-directory';
import { dataResponse } from '@/lib/api/response';
import { prisma } from '@/lib/db/prisma';

export const dynamic = 'force-dynamic';

const rowSchema = z.object({
  row: z.number().int().min(2),
  code: z.string().trim().min(1).max(400).toUpperCase(),
  name: z.string().trim().min(1).max(SUBPROJECT_NAME_MAX_LENGTH),
  projectCode: z.string().trim().min(1).max(350).toUpperCase(),
  active: z.boolean(),
});
const applySchema = z.object({
  rows: z.array(rowSchema).min(1).max(MAX_SUBPROJECT_IMPORT_ROWS),
  revision: z.string().regex(/^[a-f0-9]{64}$/),
});
const validSuffix = new RegExp(`^${SUBPROJECT_SUFFIX_PATTERN}$`);

function readRows(workbook: ExcelJS.Workbook): SubprojectSheetRow[] {
  const sheet = workbook.getWorksheet(SUBPROJECT_SHEET_NAME);
  if (!sheet) throw new Error('The workbook needs a tab named "Subprojects".');
  if (sheet.rowCount > 2001)
    throw new Error(
      'Keep the data within the first 2,000 rows after the header.'
    );
  const headers = SUBPROJECT_SHEET_HEADERS.map((_, index) =>
    cellText(sheet.getRow(1).getCell(index + 1)).toLowerCase()
  );
  const columns = SUBPROJECT_SHEET_HEADERS.map(
    (name) => headers.indexOf(name.toLowerCase()) + 1
  );
  if (columns.includes(0)) {
    throw new Error(
      `Row 1 must contain ${SUBPROJECT_SHEET_HEADERS.join(', ')}.`
    );
  }

  const result: SubprojectSheetRow[] = [];
  for (let row = 2; row <= sheet.rowCount; row += 1) {
    const [code, name, projectCode, status] = columns.map((column) =>
      cellText(sheet.getRow(row).getCell(column))
    );
    if (!code && !name && !projectCode && !status) continue;
    const active = status.toLowerCase();
    if (
      !['yes', 'no', 'active', 'inactive', 'true', 'false'].includes(active)
    ) {
      throw new Error(`Row ${row}: Active must be Yes or No.`);
    }
    const parsed = rowSchema.safeParse({
      row,
      code,
      name,
      projectCode,
      active: ['yes', 'active', 'true'].includes(active),
    });
    if (!parsed.success)
      throw new Error(
        `Row ${row}: Enter both codes and a subproject name of up to ${SUBPROJECT_NAME_MAX_LENGTH} characters.`
      );
    result.push(parsed.data);
  }
  if (!result.length)
    throw new Error('Add at least one subproject below the headers.');
  if (result.length > MAX_SUBPROJECT_IMPORT_ROWS) {
    throw new Error(
      `Import up to ${MAX_SUBPROJECT_IMPORT_ROWS} rows at a time.`
    );
  }
  return result;
}

function planImport(
  rows: SubprojectSheetRow[],
  directory: SubprojectDirectoryData
) {
  const projects = new Map(
    directory.projects.map((project) => [project.code.toUpperCase(), project])
  );
  const existingByCode = new Map(
    directory.subprojects.map((item) => [item.code.toUpperCase(), item])
  );
  const seen = new Set<string>();

  const plans = rows.map((input) => {
    if (seen.has(input.code))
      throw new SubprojectError(
        `Row ${input.row}: Duplicate subproject code ${input.code}.`,
        400
      );
    seen.add(input.code);
    const prefix = `${input.projectCode}-`;
    const suffix = input.code.startsWith(prefix)
      ? input.code.slice(prefix.length)
      : '';
    if (
      !validSuffix.test(suffix) ||
      suffix.length > SUBPROJECT_SUFFIX_MAX_LENGTH
    ) {
      throw new SubprojectError(
        `Row ${input.row}: The code must start with ${prefix} followed by a suffix such as C1.`,
        400
      );
    }
    const existing = existingByCode.get(input.code);
    const project = projects.get(input.projectCode) ?? existing?.project;
    if (!project || project.code.toUpperCase() !== input.projectCode) {
      throw new SubprojectError(
        `Row ${input.row}: Project ${input.projectCode} was not found.`,
        400
      );
    }
    if (existing && existing.project.id !== project.id) {
      throw new SubprojectError(
        `Row ${input.row}: The code belongs to a different project.`,
        400
      );
    }
    const action = !existing
      ? 'Add'
      : existing.name !== input.name || existing.active !== input.active
        ? 'Update'
        : 'Unchanged';
    return { input, suffix, project, existing, action } as const;
  });
  const preview: SubprojectSheetPreview = {
    rows,
    revision: createHash('sha256').update(JSON.stringify(plans)).digest('hex'),
    created: plans.filter((plan) => plan.action === 'Add').length,
    updated: plans.filter((plan) => plan.action === 'Update').length,
    unchanged: plans.filter((plan) => plan.action === 'Unchanged').length,
    changes: plans.flatMap(({ action, input }) =>
      action === 'Unchanged'
        ? []
        : [
            {
              action,
              code: input.code,
              name: input.name,
              active: input.active,
            },
          ]
    ),
  };
  return { plans, preview };
}

export async function POST(request: Request) {
  const actor = (await auth())?.user;
  if (!actor?.isAdministrator) return forbidden();

  let rows: SubprojectSheetRow[];
  try {
    const body = (await request.json()) as { url?: unknown };
    rows = readRows(await readGoogleWorkbook(body.url));
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error
            ? error.message
            : 'Could not read this Google Sheet.',
      },
      { status: 400 }
    );
  }
  try {
    const directory = await loadSubprojectDirectory(
      prisma,
      actor.organizationId
    );
    return dataResponse(planImport(rows, directory).preview);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request: Request) {
  const actor = (await auth())?.user;
  if (!actor?.isAdministrator) return forbidden();
  const parsed = applySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      { message: 'Preview a valid workbook before applying it.' },
      { status: 400 }
    );
  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const directory = await loadSubprojectDirectory(
          tx,
          actor.organizationId
        );
        const { plans, preview } = planImport(parsed.data.rows, directory);
        if (preview.revision !== parsed.data.revision) {
          throw new SubprojectError(
            'The directory changed after preview. Preview your workbook again.',
            409
          );
        }
        const parentIds = new Map<string, string>();
        for (const { action, existing, input, project, suffix } of plans) {
          if (action === 'Unchanged') continue;
          let parentId = parentIds.get(project.id);
          if (!parentId) {
            parentId = (
              await resolveParent(tx, actor.organizationId, project.id)
            ).id;
            parentIds.set(project.id, parentId);
          }
          const fields = { name: input.name, is_active: input.active };
          const row = existing
            ? await tx.subproject.update({
                where: { id: existing.id },
                data: fields,
                include: withParent,
              })
            : await tx.subproject.create({
                data: { ...fields, project_id: parentId, suffix },
                include: withParent,
              });
          const saved = asSubproject(row);
          await audit(
            tx,
            actor,
            existing ? 'updated' : 'created',
            saved,
            existing ?? null,
            saved
          );
        }
        return {
          created: preview.created,
          updated: preview.updated,
          directory: await loadSubprojectDirectory(tx, actor.organizationId),
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        timeout: 30_000,
      }
    );
    return dataResponse(result);
  } catch (error) {
    return errorResponse(error);
  }
}
