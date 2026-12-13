# Slack notification pilot

## Request threads (issue #287)

After migration `20261213090000_slack_request_threads`, new submitted requests of every payment type create one root message in `SLACK_TEST_CHANNEL_ID`. Drafts do not post. If the submitter's organization membership has a linked Slack ID, the root mentions that person; otherwise it shows their name. The bot includes the request reference and a link to the signed-in Estuary record, without payment amounts, bank details, or proof attachments.

Director approval, Director return, Finance return, and bank decisions add status replies without publishing private remarks. Finance proof upload adds a reply with the actual elapsed time from submission. Cash Advance and Petty Cash say payment was made and reconciliation remains; Finance's final reconciliation adds a separate completion reply. Slack message timestamps and notification flags are stored in `slack_request_threads`; `slack_request_status_deliveries` suppresses repeated status replies. The payment transaction succeeds even if Slack fails. A later lifecycle notice can retry a failed root message, but automatic retries of an isolated failed Slack call are not yet available.

`ESTUARY_SLACK_BASE_URL` defaults to `https://estuary.arus.cc`. Set it to another stable HTTPS host only if Penang uses a different canonical address. Apply the migration before restarting the app. The Finance payment-list approval channel and actions remain separate from these request threads.

Issue: [#215](https://github.com/arusacademy-git/Estuary/issues/215)

The first pilot sends an internal message to Arus's Estuary test channel after a Payment Voucher is submitted for Director approval. It covers both direct submission and submission of an existing draft. Creating a draft does not send a message. The message contains only the voucher reference and approval status. Approvals remain in Estuary.

## Slack setup

The Estuary Slack app needs the `chat:write` bot scope, installation in the Arus workspace, and membership in channel `C0CLK9839N0`. The app is already installed and invited according to the workspace owner; verify the scope before testing.

In Penang's `/opt/estuary-app/.env.server`, set:

```dotenv
SLACK_BOT_TOKEN="<bot token from Slack OAuth & Permissions>"
SLACK_TEST_CHANNEL_ID="C0CLK9839N0"
```

The token stays in `.env.server` or a secret store. Do not put it in GitHub or a `NEXT_PUBLIC_*` variable.

Optionally set `ESTUARY_SLACK_BASE_URL` to a **stable HTTPS** Estuary address to include a request link. Leave it empty while using a temporary `trycloudflare.com` URL; those URLs can expire.

## Connection test

After deploying the image, run this on Penang:

```bash
cd /opt/estuary-app
sudo docker compose --env-file .env.server -f compose.server.yaml exec -T app node scripts/test-slack-connection.mjs
```

The command posts one clearly labeled test message and prints success or Slack's error code. It never prints the token. A successful test confirms the app can send to the channel. Then submit one test Payment Voucher and check for its reference in Slack. Notification delivery runs after the voucher response, so Slack latency does not hold up submission. If Slack is unavailable, the voucher submission still succeeds; the app logs the delivery error. This pilot does not yet retry failed Slack messages.

This pilot does not send DMs, read Slack messages, or accept approval actions from Slack. External recipients remain on the email-only channel.

## Finance payment-list integration

Issue: [#248](https://github.com/arusacademy-git/Estuary/issues/248)

The Finance queue can send processed payments as a PDF to Slack. Estuary partitions the list by organization and assigned Director, stores each batch in `ExportBatch` with item snapshots, then uploads the PDF and posts bank decision buttons. The signed Slack actions update every payment in that batch through its existing bank-decision transition. Return to Finance opens a modal that requires a reason. Results are reported back to Slack after the button or modal is acknowledged.

Configure the Slack app with `chat:write` and `files:write`, invite it to the approval channel, enable Interactivity, and set its Request URL to `https://<estuary-host>/api/v1/finance/payment-lists/slack/actions`. In the server secret environment set:

```dotenv
SLACK_BOT_TOKEN="<bot token>"
SLACK_SIGNING_SECRET="<signing secret>"
SLACK_FINANCE_APPROVAL_CHANNEL_ID="<channel ID>"
SLACK_DIRECTOR_USER_MAP='{"<Slack user ID>":"<Estuary director user ID>"}'
```

`ESTUARY_SLACK_MODE=mock` disables delivery for local checks. Otherwise delivery is live. Do not expose these values to the browser or commit them. A linked Slack user must have an active Director membership in the payment's organization and be the assigned Director for every item in that batch. A failed batch decision records progress per item and can be retried with the same action.

## Link employee accounts

The employee directory in Administration can match Slack users by their exact
Google email, set a Slack member ID manually, or unlink an account. Use
**Match all Slack accounts** to look up active employees who are not linked.
Each organization stores a unique Slack member ID per employee. A Director's
linked ID identifies their Slack bank approval actions. The legacy
`SLACK_DIRECTOR_USER_MAP` remains a fallback while existing Directors are
being linked; remove it from the server environment after confirming all
Director links.

To enable email matching, add the **bot** scope `users:read.email` to the
Estuary Slack app and reinstall the app to the workspace. Keep `chat:write`.
The bot token in `SLACK_BOT_TOKEN` must be the updated token. Then apply the
`20261209060000_add_membership_slack_user_id` Prisma migration before starting
the updated application. Matching requires access to Slack's API from Penang.
