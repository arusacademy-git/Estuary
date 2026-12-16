import ExcelJS from 'exceljs';
const maximumWorkbookBytes = 5_000_000;
const maximumRows = 2_001;

function spreadsheetId(value: unknown) {
  if (typeof value !== 'string') throw new Error('Paste a Google Sheets link.');
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error('Enter a valid Google Sheets link.');
  }
  if (url.protocol !== 'https:' || url.hostname !== 'docs.google.com') {
    throw new Error('Use a https://docs.google.com/spreadsheets link.');
  }
  const match = url.pathname.match(
    /^\/spreadsheets\/d\/([a-zA-Z0-9_-]+)(?:\/|$)/
  );
  if (!match) throw new Error('Use a standard Google Sheets sharing link.');
  return match[1];
}

export function cellText(cell: ExcelJS.Cell) {
  const value = cell.value;
  if (value === null || value === undefined) return '';
  if (typeof value === 'object' && 'formula' in value) {
    throw new Error(
      'Formula cells are not supported in the bulk edit sheet. Paste values instead.'
    );
  }
  return cell.text.trim();
}

export function worksheetCsv(
  workbook: ExcelJS.Workbook,
  name: string,
  width = 4
) {
  const sheet = workbook.getWorksheet(name);
  if (!sheet) throw new Error(`The workbook needs a tab named "${name}".`);
  if (sheet.rowCount > maximumRows)
    throw new Error(`The ${name} tab is too long (maximum 2,000 data rows).`);

  const rows: string[] = [];
  for (let rowNumber = 1; rowNumber <= sheet.rowCount; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const cells = Array.from({ length: width }, (_, index) =>
      cellText(row.getCell(index + 1))
    );
    if (cells.every((cell) => !cell) && rowNumber > 1) continue;
    rows.push(cells.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(','));
  }
  return rows.join('\n');
}

export async function readGoogleWorkbook(url: unknown) {
  const id = spreadsheetId(url);
  const response = await fetch(
    `https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx`,
    {
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    }
  );
  if (!response.ok || !response.body) {
    throw new Error(
      'Google could not export this workbook. Give anyone with the link Viewer access, then try again.'
    );
  }
  if (response.headers.get('content-type')?.includes('text/html')) {
    throw new Error(
      'Google returned a sign-in page. Give anyone with the link Viewer access, then try again.'
    );
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytesRead = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytesRead += value.byteLength;
    if (bytesRead > maximumWorkbookBytes) {
      await reader.cancel();
      throw new Error('The workbook is too large (maximum 5 MB).');
    }
    chunks.push(value);
  }
  const bytes = Buffer.concat(chunks);
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(
      bytes as unknown as Parameters<typeof workbook.xlsx.load>[0]
    );
  } catch {
    throw new Error(
      'Google did not return a readable workbook. Check the sharing settings and try again.'
    );
  }
  return workbook;
}
