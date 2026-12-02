# Slack notification pilot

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
