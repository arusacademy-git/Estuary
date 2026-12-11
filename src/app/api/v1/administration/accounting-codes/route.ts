import { z } from 'zod';

import { auth } from '@/auth';
import { createDefaultAdminSettings } from '@/features/administration/admin-settings';
import { dataResponse } from '@/lib/api/response';
import { adminAuditRow, changedFields, writeAdminAudit } from '@/lib/administration/audit';
import { prisma } from '@/lib/db/prisma';

export const dynamic = 'force-dynamic';

const organizationId = () => process.env.ESTUARY_DEFAULT_ORGANIZATION_ID?.trim() || 'beta-arus-org';
const codeSchema = z.object({
  id: z.string().trim().min(1),
  code: z.string().trim().min(1),
  name: z.string().trim().min(1),
  description: z.string(),
  active: z.boolean(),
});
const updateSchema = z.object({ accountingCodes: z.array(codeSchema).max(2000) });

export async function accountingDirectory() {
  const rows = await prisma.glAccount.findMany({
    where: { organization_id: organizationId() },
    orderBy: { code: 'asc' },
  });
  const byCode = new Map(rows.map((row) => [row.code.toUpperCase(), row]));
  const defaults = createDefaultAdminSettings().accountingCodes;
  return [
    ...defaults.map((item) => {
      const row = byCode.get(item.code.toUpperCase());
      return row ? { id: row.id, code: row.code, name: row.name, description: row.description ?? '', active: row.is_active } : item;
    }),
    ...rows.filter((row) => !defaults.some((item) => item.code.toUpperCase() === row.code.toUpperCase()))
      .map((row) => ({ id: row.id, code: row.code, name: row.name, description: row.description ?? '', active: row.is_active })),
  ];
}

export async function GET() {
  try {
    return dataResponse(await accountingDirectory());
  } catch {
    return Response.json({ message: 'Accounting codes could not be loaded.' }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  const actor = (await auth())?.user;
  if (!actor?.isAdministrator || actor.organizationId !== organizationId()) {
    return Response.json({ message: 'Administrator access required.' }, { status: 403 });
  }
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ message: 'The accounting directory is invalid.' }, { status: 400 });
  const items = parsed.data.accountingCodes;
  const codes = items.map((item) => item.code.toUpperCase());
  if (new Set(codes).size !== codes.length) {
    return Response.json({ message: 'Accounting codes must be unique.' }, { status: 400 });
  }
  try {
    const org = organizationId();
    const existing = await prisma.glAccount.findMany({ where: { organization_id: org } });
    const byCode = new Map(existing.map((row) => [row.code.toUpperCase(), row]));
    const defaultByCode = new Map(createDefaultAdminSettings().accountingCodes.map((item) => [item.code.toUpperCase(), item]));
    const auditRows = items.flatMap((item) => {
      const code = item.code.toUpperCase();
      const old = byCode.get(code);
      const defaultItem = defaultByCode.get(code);
      const before = old
        ? { name: old.name, description: old.description ?? '', active: old.is_active }
        : defaultItem
          ? { name: defaultItem.name, description: defaultItem.description, active: defaultItem.active }
          : { name: null, description: null, active: null };
      const after = { name: item.name, description: item.description, active: item.active };
      const changes = changedFields(before, after);
      return changes.length ? [adminAuditRow({
        actor,
        action: old || defaultItem ? 'accounting_code.updated' : 'accounting_code.created',
        subjectId: code,
        subject: `${code} — ${item.name}`,
        changes,
      })] : [];
    });
    for (const row of existing) {
      if (codes.includes(row.code.toUpperCase()) || !row.is_active) continue;
      auditRows.push(adminAuditRow({
        actor,
        action: 'accounting_code.deactivated',
        subjectId: row.code,
        subject: `${row.code} — ${row.name}`,
        changes: [{ field: 'active', before: true, after: false }],
      }));
    }
    await prisma.$transaction(async (transaction) => {
      await transaction.glAccount.updateMany({
        where: { organization_id: org, code: { notIn: codes } },
        data: { is_active: false },
      });
      for (const item of createDefaultAdminSettings().accountingCodes) {
        if (codes.includes(item.code.toUpperCase())) continue;
        await transaction.glAccount.upsert({
          where: { organization_id_code: { organization_id: org, code: item.code } },
          update: { is_active: false },
          create: { organization_id: org, code: item.code, name: item.name, description: item.description, is_active: false },
        });
      }
      for (const item of items) {
        const code = item.code.toUpperCase();
        await transaction.glAccount.upsert({
          where: { organization_id_code: { organization_id: org, code } },
          update: { name: item.name, description: item.description, is_active: item.active },
          create: { organization_id: org, code, name: item.name, description: item.description, is_active: item.active },
        });
      }
      await writeAdminAudit(transaction, auditRows);
    });
    return dataResponse(await accountingDirectory());
  } catch {
    return Response.json({ message: 'Accounting codes could not be saved.' }, { status: 503 });
  }
}
