ALTER TABLE "user_org_memberships" ADD COLUMN "slack_user_id" TEXT;

CREATE UNIQUE INDEX "user_org_memberships_organization_id_slack_user_id_key"
  ON "user_org_memberships"("organization_id", "slack_user_id");
