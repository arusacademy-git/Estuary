import { z } from 'zod';
import { after } from 'next/server';

import {
  openFinanceReturnModal,
  reportFinanceSlackDecision,
  verifySlackSignature,
} from '@/features/payment-request/finance-slack/finance-payment-list';
import {
  decideFinanceSlackBatch,
  directorForSlackUser,
} from '@/features/payment-request/finance-slack/finance-slack-batch';

const actionValue = z.object({ batchId: z.string().startsWith('PL-') });
const payloadSchema = z.object({
  type: z.string().optional(),
  actions: z
    .array(z.object({ action_id: z.string(), value: z.string().optional() }))
    .optional(),
  trigger_id: z.string().optional(),
  response_url: z.string().url().optional(),
  user: z.object({ id: z.string() }),
  view: z
    .object({
      callback_id: z.string(),
      private_metadata: z.string(),
      state: z.object({
        values: z.record(
          z.string(),
          z.record(
            z.string(),
            z.object({ value: z.string().nullable().optional() })
          )
        ),
      }),
    })
    .optional(),
});

const errorResponse = (message: string, status: number) =>
  Response.json({ response_type: 'ephemeral', text: message }, { status });
export const maxDuration = 120;

function scheduleDecision(
  batchId: string,
  directorId: string,
  slackUserId: string,
  decision: 'APPROVED_IN_BANK' | 'RETURN_TO_FINANCE',
  reason?: string,
  responseUrl?: string
) {
  after(async () => {
    let message: string;
    try {
      const result = await decideFinanceSlackBatch(
        batchId,
        directorId,
        decision,
        slackUserId,
        reason
      );
      message = result.alreadyApplied
        ? `${batchId} was already ${decision === 'APPROVED_IN_BANK' ? 'approved in bank' : 'returned to Finance'}.`
        : `${batchId}: ${result.count} payments ${decision === 'APPROVED_IN_BANK' ? 'approved in bank' : 'returned to Finance'} in Estuary.`;
    } catch (error) {
      message = `${batchId}: Estuary could not save the bank decision: ${error instanceof Error ? error.message : 'unknown error'}`;
    }
    try {
      await reportFinanceSlackDecision(message, slackUserId, responseUrl);
    } catch (error) {
      console.error('Finance Slack decision reply failed', error);
    }
  });
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  if (
    !verifySlackSignature(
      rawBody,
      request.headers.get('x-slack-request-timestamp'),
      request.headers.get('x-slack-signature')
    )
  ) {
    return errorResponse('Invalid Slack signature.', 401);
  }
  const payloadText = new URLSearchParams(rawBody).get('payload');
  if (!payloadText) return errorResponse('Missing Slack payload.', 400);
  let json: unknown;
  try {
    json = JSON.parse(payloadText);
  } catch {
    return errorResponse('Invalid Slack payload.', 400);
  }
  const parsed = payloadSchema.safeParse(json);
  if (!parsed.success) return errorResponse('Invalid Slack action.', 400);
  const payload = parsed.data;
  const action = payload.actions?.[0];
  let selectedBatchId = payload.view?.private_metadata;
  if (!selectedBatchId && action?.value) {
    try {
      const value = actionValue.safeParse(JSON.parse(action.value));
      selectedBatchId = value.success ? value.data.batchId : undefined;
    } catch {
      return errorResponse('Invalid payment-list ID.', 400);
    }
  }
  const directorId = await directorForSlackUser(payload.user.id, selectedBatchId ?? '');
  if (!directorId)
    return errorResponse(
      'Your Slack user is not linked to an Estuary Director account.',
      403
    );

  try {
    if (
      payload.type === 'view_submission' &&
      payload.view?.callback_id === 'finance_return_payment_list'
    ) {
      const reason =
        payload.view.state.values.return_reason?.reason?.value?.trim() ?? '';
      if (reason.length < 5)
        return Response.json({
          response_action: 'errors',
          errors: {
            return_reason: 'Enter a reason of at least five characters.',
          },
        });
      scheduleDecision(
        payload.view.private_metadata,
        directorId,
        payload.user.id,
        'RETURN_TO_FINANCE',
        reason
      );
      return Response.json({ response_action: 'clear' });
    }

    const action = payload.actions?.[0];
    let rawValue: unknown;
    try {
      rawValue = action?.value ? JSON.parse(action.value) : null;
    } catch {
      return errorResponse('Invalid payment-list ID.', 400);
    }
    const value = actionValue.safeParse(rawValue);
    if (!action || !value.success)
      return errorResponse('Missing or invalid payment-list ID.', 400);
    if (action.action_id === 'finance_return_to_finance') {
      if (!payload.trigger_id)
        return errorResponse('Slack did not provide a modal trigger.', 400);
      await openFinanceReturnModal(payload.trigger_id, value.data.batchId);
      return new Response(null, { status: 200 });
    }
    if (action.action_id !== 'finance_approved_in_bank')
      return errorResponse('Unsupported Slack action.', 400);
    scheduleDecision(
      value.data.batchId,
      directorId,
      payload.user.id,
      'APPROVED_IN_BANK',
      undefined,
      payload.response_url
    );
    return Response.json({
      response_type: 'ephemeral',
      text: 'Recording the bank decision in Estuary. A result will follow shortly.',
    });
  } catch (error) {
    return errorResponse(
      error instanceof Error
        ? error.message
        : 'The bank decision could not be saved.',
      409
    );
  }
}
