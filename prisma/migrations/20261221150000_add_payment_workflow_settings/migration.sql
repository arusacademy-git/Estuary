-- NULL means all Manager approval settings default OFF. Existing submissions are not changed.
ALTER TABLE "organizations" ADD COLUMN "payment_workflow_settings" JSONB;
