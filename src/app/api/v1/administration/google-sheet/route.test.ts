import ExcelJS from 'exceljs';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { auth } = vi.hoisted(() => ({ auth: vi.fn() }));
vi.mock('@/auth', () => ({ auth }));

import { POST } from './route';

const originalFetch = global.fetch;
afterEach(() => { global.fetch = originalFetch; auth.mockReset(); });

describe('administration Google Sheet reader', () => {
  it('requires administrator access', async () => {
    auth.mockResolvedValue(null);
    const response = await POST(new Request('http://localhost/api/v1/administration/google-sheet', {
      method: 'POST', body: JSON.stringify({ url: 'https://docs.google.com/spreadsheets/d/sample/edit' }),
    }));
    expect(response.status).toBe(403);
  });

  it('reads both tabs from one sharing link', async () => {
    auth.mockResolvedValue({ user: { isAdministrator: true } });
    const workbook = new ExcelJS.Workbook();
    workbook.addWorksheet('Programmes & Managers').addRows([
      ['Programme Code', 'Programme Name', 'Manager Email', 'Active'],
      ['P-ONE', 'Programme One', 'manager@arusacademy.org.my', 'Yes'],
    ]);
    workbook.addWorksheet('Accounting Codes').addRows([
      ['Accounting Code', 'Account Name', 'Description', 'Active'],
      ['600-001', 'Travel', 'Travel costs', 'Yes'],
    ]);
    workbook.addWorksheet('Subprojects').addRow(['Subproject Code', 'Subproject Name', 'Project Code', 'Active']);
    const bytes = await workbook.xlsx.writeBuffer();
    const fetchMock = vi.fn().mockResolvedValue(new Response(new Uint8Array(bytes)));
    global.fetch = fetchMock;
    const response = await POST(new Request('http://localhost/api/v1/administration/google-sheet', {
      method: 'POST', body: JSON.stringify({ url: 'https://docs.google.com/spreadsheets/d/sample/edit?gid=123' }),
    }));
    const body = await response.json() as { data: { programmeCsv: string; accountCsv: string } };
    expect(response.status).toBe(200);
    expect(body.data.programmeCsv).toContain('P-ONE');
    expect(body.data.accountCsv).toContain('600-001');
    expect(fetchMock).toHaveBeenCalledWith('https://docs.google.com/spreadsheets/d/sample/export?format=xlsx', expect.any(Object));
  });
});
