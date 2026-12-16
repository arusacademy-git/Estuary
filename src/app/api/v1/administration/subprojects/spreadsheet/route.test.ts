import ExcelJS from 'exceljs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { auth, project, subproject, transaction, writeAudit } = vi.hoisted(
  () => ({
    auth: vi.fn(),
    project: { findMany: vi.fn(), findFirst: vi.fn() },
    subproject: { findMany: vi.fn(), create: vi.fn(), update: vi.fn() },
    transaction: vi.fn(),
    writeAudit: vi.fn(),
  })
);
vi.mock('@/auth', () => ({ auth }));
vi.mock('@/lib/db/prisma', () => ({
  prisma: { project, subproject, $transaction: transaction },
}));

import { SUBPROJECT_SHEET_HEADERS } from '@/features/administration/subproject-spreadsheet';
import { POST, PUT } from './route';

const endpoint =
  'http://localhost/api/v1/administration/subprojects/spreadsheet';
const actor = {
  userId: 'admin-1',
  organizationId: 'org-1',
  isAdministrator: true,
};
const parent = {
  id: 'project-1',
  code: 'N-AOC-UNDP',
  name: 'UNDP project',
  is_archived: false,
};
const current = {
  id: 'sub-1',
  suffix: 'C1',
  name: 'Cohort 1',
  is_active: true,
  project: parent,
};
const newRow = ['N-AOC-UNDP-C2', 'Cohort 2', 'N-AOC-UNDP', 'Yes'];
const updateRow = ['N-AOC-UNDP-C1', 'Cohort 1 updated', 'N-AOC-UNDP', 'No'];

async function previewSheet(rows: string[][]) {
  const workbook = new ExcelJS.Workbook();
  workbook
    .addWorksheet('Programmes & Managers')
    .addRow(['Project Code', 'Project Name', 'Manager Email', 'Active']);
  workbook
    .addWorksheet('Accounting Codes')
    .addRow(['Accounting Code', 'Account Name', 'Description', 'Active']);
  workbook
    .addWorksheet('Subprojects')
    .addRows([[...SUBPROJECT_SHEET_HEADERS], ...rows]);
  const bytes = await workbook.xlsx.writeBuffer();
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response(new Uint8Array(bytes)))
  );
  return POST(
    new Request(endpoint, {
      method: 'POST',
      body: JSON.stringify({
        url: 'https://docs.google.com/spreadsheets/d/example/edit',
      }),
    })
  );
}
function apply(data: unknown) {
  return PUT(
    new Request(endpoint, { method: 'PUT', body: JSON.stringify(data) })
  );
}

describe('subproject spreadsheet import', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    auth.mockResolvedValue({ user: actor });
    project.findMany.mockResolvedValue([parent]);
    project.findFirst.mockResolvedValue(parent);
    subproject.findMany.mockResolvedValue([current]);
    subproject.create.mockResolvedValue({
      ...current,
      id: 'sub-2',
      suffix: 'C2',
      name: 'Cohort 2',
    });
    subproject.update.mockResolvedValue({
      ...current,
      name: 'Cohort 1 updated',
      is_active: false,
    });
    transaction.mockImplementation((callback) =>
      callback({
        project,
        subproject,
        auditEvent: { createMany: writeAudit },
      })
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('restricts preview and apply to administrators', async () => {
    auth.mockResolvedValue({ user: { ...actor, isAdministrator: false } });
    expect((await POST(new Request(endpoint, { method: 'POST' }))).status).toBe(
      403
    );
    expect((await apply({})).status).toBe(403);
    expect(project.findMany).not.toHaveBeenCalled();
  });

  it('shows matching rows with no edits as unchanged', async () => {
    const preview = await previewSheet([
      ['N-AOC-UNDP-C1', 'Cohort 1', 'N-AOC-UNDP', 'Yes'],
    ]);
    expect((await preview.json()).data).toMatchObject({
      created: 0,
      updated: 0,
      unchanged: 1,
    });
  });
  it('previews a Google Sheets link and applies the reviewed additions and edits', async () => {
    const response = await previewSheet([updateRow, newRow]);
    const { data } = await response.json();
    expect(data).toMatchObject({ created: 1, updated: 1, unchanged: 0 });
    expect(subproject.update).not.toHaveBeenCalled();
    expect(subproject.create).not.toHaveBeenCalled();
    expect((await apply(data)).status).toBe(200);
    expect(subproject.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'sub-1' },
        data: { name: 'Cohort 1 updated', is_active: false },
      })
    );
    expect(subproject.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          project_id: parent.id,
          suffix: 'C2',
          name: 'Cohort 2',
          is_active: true,
        },
      })
    );
    expect(writeAudit).toHaveBeenCalledTimes(2);
  });

  it('rejects invalid parent codes, duplicates, and changes made after preview', async () => {
    expect(
      (await previewSheet([['UNKNOWN-C1', 'Example', 'UNKNOWN', 'Yes']])).status
    ).toBe(400);
    expect((await previewSheet([newRow, newRow])).status).toBe(400);
    const response = await previewSheet([updateRow]);
    const { data } = await response.json();
    subproject.findMany.mockResolvedValue([
      { ...current, name: 'Changed by another administrator' },
    ]);
    expect((await apply(data)).status).toBe(409);
    expect(subproject.update).not.toHaveBeenCalled();
  });
});
