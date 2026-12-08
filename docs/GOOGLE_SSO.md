# Google SSO setup

Estuary uses Auth.js with Google OAuth. Google proves the email address; Estuary
then loads authorization from PostgreSQL. A sign-in is accepted only when all of
the following are true:

- Google reports the email as verified.
- The email belongs to `ESTUARY_GOOGLE_ALLOWED_DOMAIN`.
- `users.email` matches the Google email (case-insensitively).
- The user has an active `UserOrgMembership`.
- The membership belongs to an active organization.

Unknown Google accounts are not automatically created.

## Google Cloud configuration

Create an OAuth 2.0 Client ID with application type **Web application**. Add:

- Authorized JavaScript origin: `https://estuary.arus.cc`
- Authorized redirect URI:
  `https://estuary.arus.cc/api/auth/callback/google`

For local development, add these only when needed:

- Origin: `http://localhost:3000`
- Redirect URI: `http://localhost:3000/api/auth/callback/google`

If Arus uses Google Workspace, prefer an Internal OAuth consent screen. Never
commit the generated client secret.

## Environment

Set these in `.env.server` on Penang:

```ini
AUTH_URL=https://estuary.arus.cc
AUTH_TRUST_HOST=true
AUTH_SECRET=<output of openssl rand -base64 32>
AUTH_GOOGLE_ID=<Google web client ID>
AUTH_GOOGLE_SECRET=<Google web client secret>
ESTUARY_GOOGLE_ALLOWED_DOMAIN=arusacademy.org.my
ESTUARY_DEFAULT_ORGANIZATION_ID=beta-arus-org
ESTUARY_ADMIN_EMAILS=<optional comma-separated administrator emails>
ESTUARY_BOOTSTRAP_ADMIN_USER_ID=<existing placeholder user ID for first login>
```

`ESTUARY_GOOGLE_ALLOWED_DOMAIN` is enforced server-side in addition to Google's
Internal audience setting. `ESTUARY_DEFAULT_ORGANIZATION_ID` makes organization selection deterministic
until the organization switcher is implemented. `OWNER` members automatically
receive administration access; `ESTUARY_ADMIN_EMAILS` is a temporary explicit
allow-list for beta administration.

For the first administrator only, set `ESTUARY_ADMIN_EMAILS` to that person's
real Google email and set `ESTUARY_BOOTSTRAP_ADMIN_USER_ID` to their existing
placeholder user ID. On the first verified sign-in, Estuary replaces only that
placeholder `.example` email. Remove `ESTUARY_BOOTSTRAP_ADMIN_USER_ID` after the
first successful login. All later employee emails and access are managed in
Administration > Employees.

## Employee preparation

Before a person signs in, update that person's existing `User.email` to their
real Google email and confirm that their organization membership is `ACTIVE`
and `is_active = true`. Roles remain database-controlled. Project Manager
access comes from active `ProjectManagerAssignment` records rather than an
organization-wide Manager login role.

## Security boundary

This change replaces the demo account picker with a signed server session and
protects beta pages. Some legacy `/api/v1` routes still accept actor IDs from
request payloads or query strings. Those routes require a separate authorization
pass before the public deployment can be considered production-secure. Keep
router port forwarding disabled until that pass and Caddy configuration are
complete.
