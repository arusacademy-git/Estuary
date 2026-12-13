import { z } from 'zod';
import { returnClaimByFinanceInDatabase } from '@/data/payment-requests/claims/prisma-repository';
import { dataResponse } from '@/lib/api/response';
import { scheduleSlackRequestNotice } from '@/lib/slack/request-thread';
type Context = { params: Promise<{ id: string }> };
export async function POST(request: Request, context: Context) {
  const parsed = z.object({ financeId: z.string().min(1), reason: z.string().trim().min(3) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ message: 'Finance user and correction remarks are required.' }, { status: 400 });
  try { const { id } = await context.params; const record = await returnClaimByFinanceInDatabase(decodeURIComponent(id), parsed.data.financeId, parsed.data.reason); scheduleSlackRequestNotice(record.id, 'status'); return dataResponse(record); }
  catch (error) { return Response.json({ message: error instanceof Error ? error.message : 'The Claim could not be returned.' }, { status: 500 }); }
}
