import { auth } from '@/auth';
import {
  readGoogleWorkbook,
  worksheetCsv,
} from '@/lib/administration/sheet-workbook';

export const dynamic = 'force-dynamic';
export async function POST(request: Request) {
  if (!(await auth())?.user?.isAdministrator) {
    return Response.json(
      { message: 'Administrator access required.' },
      { status: 403 }
    );
  }
  try {
    const body = (await request.json()) as { url?: unknown };
    const workbook = await readGoogleWorkbook(body.url);
    return Response.json({
      data: {
        programmeCsv: worksheetCsv(workbook, 'Programmes & Managers'),
        accountCsv: worksheetCsv(workbook, 'Accounting Codes'),
      },
    });
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error
            ? error.message
            : 'The Google Sheet could not be read.',
      },
      { status: 400 }
    );
  }
}
