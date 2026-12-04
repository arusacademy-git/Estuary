import { verifySlackSignature } from "@/features/payment-request/finance-slack/finance-payment-list";

type SlackActionPayload = {
  actions?: Array<{ action_id?: string; value?: string }>;
  user?: { id?: string; username?: string };
};

export async function POST(request: Request) {
  const rawBody = await request.text();
  if (
    !verifySlackSignature(
      rawBody,
      request.headers.get("x-slack-request-timestamp"),
      request.headers.get("x-slack-signature"),
    )
  ) {
    return Response.json(
      { message: "Invalid Slack signature." },
      { status: 401 },
    );
  }
  const payloadText = new URLSearchParams(rawBody).get("payload");
  if (!payloadText)
    return Response.json(
      { message: "Missing Slack payload." },
      { status: 400 },
    );
  const payload = JSON.parse(payloadText) as SlackActionPayload;
  const action = payload.actions?.[0];
  const value = action?.value
    ? (JSON.parse(action.value) as { batchId?: string })
    : {};
  if (!value.batchId)
    return Response.json(
      { message: "Missing payment-list ID." },
      { status: 400 },
    );

  // Integration handoff: Afiq should connect these action IDs to the existing
  // per-payment status transitions and persist the Slack user/audit timestamp.
  const decision =
    action?.action_id === "finance_approved_in_bank"
      ? "APPROVED_IN_BANK"
      : action?.action_id === "finance_return_to_finance"
        ? "RETURNED_TO_FINANCE"
        : null;
  if (!decision)
    return Response.json(
      { message: "Unsupported Slack action." },
      { status: 400 },
    );

  return Response.json({
    acknowledged: true,
    batchId: value.batchId,
    decision,
    integrationPending: true,
    slackUserId: payload.user?.id,
  });
}
