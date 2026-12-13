import { createCashAdvanceSchema, cashAdvanceError } from '@/data/payment-requests/cash-advance/cash-advance-validation';
import { createCashAdvanceInDatabase, listCashAdvancesFromDatabase } from '@/data/payment-requests/cash-advance/prisma-cash-advance-repository';
import { dataResponse } from '@/lib/api/response';
import { scheduleSlackRequestNotice } from '@/lib/slack/request-thread';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const role = url.searchParams.get('role');
    const userId = url.searchParams.get('userId');
    if (!userId || !['staff', 'manager', 'director', 'finance'].includes(role ?? '')) {
      return Response.json({ error: 'INVALID_SCOPE', message: 'A valid role and user are required.' }, { status: 400 });
    }
    return dataResponse(await listCashAdvancesFromDatabase({
      role: role as 'staff' | 'manager' | 'director' | 'finance',
      userId,
      month: url.searchParams.get('month') ?? undefined,
      includeAll: url.searchParams.get('includeAll') === '1',
    }));
  } catch (error) {
    return cashAdvanceError(error, 'Cash Advances could not be loaded.');
  }
}

export async function POST(request: Request) {
  const parsed = createCashAdvanceSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: 'INVALID_CASH_ADVANCE', message: 'Check the highlighted Cash Advance information.', details: parsed.error.flatten() }, { status: 400 });
  try {
    const record = await createCashAdvanceInDatabase(parsed.data);
    scheduleSlackRequestNotice(record.id, 'submitted');
    return dataResponse(record, { status: 201 });
  } catch (error) {
    return cashAdvanceError(error, 'The Cash Advance could not be created.');
  }
}
