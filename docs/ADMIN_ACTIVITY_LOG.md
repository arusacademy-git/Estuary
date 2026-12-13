# Administrator activity log

Administration → Activity log shows who changed a shared setting, the Malaysia
time of the change, the item, and its before/after values. Only an active
Administrator session can read it. Records are stored in the existing
`audit_events` table for the session's organization.

From this release, successful in-app changes to programmes and assigned
Managers, accounting codes, employee access, employee Slack links, project
budgets, and Claim entitlements write an audit event in the same transaction as
the change. Google Sheet import is read-only; saving imported data goes through
the audited programme and accounting endpoints. The log does not reconstruct
earlier changes, record failed attempts, or capture server `.env.server` edits
such as `ESTUARY_ADMIN_EMAILS`.

Claim entitlements now live in `organizations.claim_policy` rather than each
administrator's browser. Existing organizations begin with the current policy
defaults. A previously saved browser-only override cannot be recovered from
other administrators' browsers and is not migrated automatically. The saved
policy is read by the Claim context and validation paths for future Claims;
existing payment records keep their recorded values.
An Administrator can set an employee's employment start date in Administration
→ Employees. The date is stored on the organization membership and changes are
audited. Medical and PD annual limits are prorated from that date when the
proration switch is enabled. A missing date uses the full annual limit;
membership creation time is not used as a substitute.

Administration → Claim entitlements now supports employee-specific exceptions.
Each field left blank inherits the organization policy. Exceptions are stored
on `user_org_memberships.claim_policy_override` and applied before Medical/PD
proration and the other Claim limit checks. Saving or clearing an exception
records the changed fields in the Activity log. Existing browser-only values
are not imported; an Administrator must re-enter any intended exceptions.

Deployment requires applying
`prisma/migrations/20261211090000_organization_claim_policy/migration.sql`
and `prisma/migrations/20261211093000_employment_start_date/migration.sql`
before building or starting the new app image. No existing financial rows are
rewritten by this migration.

For the employee exception release, also apply
`prisma/migrations/20261213090000_employee_claim_policy_override/migration.sql`
before starting the new app image. Existing memberships default to no exception.
