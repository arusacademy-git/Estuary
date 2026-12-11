# Developer test access

`estuarydev@arusacademy.org.my` signs in with the existing Google SSO flow. A
server-configured allowlist and active organization membership are required.
The account has a role selector above the beta header for Staff, Programme
Manager, Director, Finance, and Administrator. Regular accounts see no selector.

Each selection is a distinct, non-login test user. A signed, HttpOnly cookie is
bound to the Google account's user ID. The server resolves the selected user
from the database on each session read. The test users have `.invalid` email
addresses and cannot sign in through Google. Persona changes write an
`AuditEvent` with the real developer account as actor. Business actions retain
the selected test user's actor ID in the existing approval and transition
records. The test Manager is assigned only to `DEV-TEST`, so use that programme
when testing Manager approvals. Other programme assignments are untouched.

Test actions **write to the same Estuary database** and can trigger configured
notifications and payment workflows. The yellow banner makes this visible.
Use test recipients, amounts, and the `DEV-TEST` programme. This feature does
not provide a separate staging database or repair the broader API actor
authorization gap tracked in issue #254.

## Penang setup

1. Add `ESTUARY_DEVELOPER_EMAILS="estuarydev@arusacademy.org.my"` to
   `.env.server`. Keep the existing `AUTH_SECRET` stable. Never commit either
   value.
2. Pull the merged change. Build the `deps` image, then provision accounts:

   ```sh
   cd /opt/estuary-app
   sudo docker build --target deps --tag estuary-developer-setup:local .
   sudo bash -c 'set -a; source .env.server; set +a; docker run --rm --network estuary-db_default -e DATABASE_URL -e DIRECT_URL -e ESTUARY_DEFAULT_ORGANIZATION_ID -e ESTUARY_DEVELOPER_EMAILS -v /opt/estuary-app/scripts/provision-developer-access.ts:/app/scripts/provision-developer-access.ts:ro estuary-developer-setup:local corepack pnpm exec tsx scripts/provision-developer-access.ts'
   sudo docker compose --env-file .env.server -f compose.server.yaml up -d --build
   ```

3. Sign in as `estuarydev@arusacademy.org.my`. Change test role in the yellow
   banner. If provisioning or the database lookup fails, sign-in resolves to
   the base Staff account and the selector does not appear.

The provisioning script is idempotent. It refuses to reassign the developer
email if that email belongs to a different user ID, and it does not alter any
existing non-test programme Manager assignment.
