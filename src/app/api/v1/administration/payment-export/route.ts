import { z } from 'zod';

import { auth } from '@/auth';
import { createPaymentExport } from '@/data/administration/payment-export';
import {
  paymentExportTypes,
  type PaymentExportType,
} from '@/features/administration/payment-export-options';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const inputSchema = z
  .object({
    from: z.iso.date(),
    to: z.iso.date(),
    types: z
      .array(
        z.custom<PaymentExportType>(
          (value) =>
            typeof value === 'string' &&
            Object.hasOwn(paymentExportTypes, value)
        )
      )
      .min(1)
      .max(Object.keys(paymentExportTypes).length),
  })
  .refine(({ from, to }) => from <= to);

export async function GET(request: Request) {
  const actor = (await auth())?.user;
  if (!actor)
    return Response.json({ message: 'Sign in required.' }, { status: 401 });
  if (!actor.isAdministrator)
    return Response.json(
      { message: 'Administrator access required.' },
      { status: 403 }
    );

  const params = new URL(request.url).searchParams;
  const parsed = inputSchema.safeParse({
    from: params.get('from'),
    to: params.get('to'),
    types: params.getAll('type'),
  });
  if (!parsed.success)
    return Response.json(
      { message: 'Choose a valid date range and at least one payment type.' },
      { status: 400 }
    );

  const { from, to, types } = parsed.data;
  return new Response(
    createPaymentExport(
      actor.organizationId,
      from,
      to,
      [...new Set(types)],
      request.signal
    ),
    {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="Estuary-payments-${from}-to-${to}.zip"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    }
  );
}
