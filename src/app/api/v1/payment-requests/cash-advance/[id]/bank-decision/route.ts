import { z } from 'zod';
import { decideCashAdvanceInBankInDatabase } from '@/data/payment-requests/cash-advance/prisma-cash-advance-repository';
import { dataResponse } from '@/lib/api/response';

const schema = z.object({
  directorId: z.string().trim().min(1),
  decision: z.enum(['APPROVED_IN_BANK', 'RETURN_TO_FINANCE']),
  reason: z.string().trim().optional(),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ message: 'A Director and bank decision are required.' }, { status: 400 });
  try {
    const { id } = await context.params;
    return dataResponse(await decideCashAdvanceInBankInDatabase(decodeURIComponent(id), parsed.data.directorId, parsed.data.decision, parsed.data.reason));
  } catch (error) {
    return Response.json({ message: error instanceof Error ? error.message : 'Bank decision failed.' }, { status: 409 });
  }
}
