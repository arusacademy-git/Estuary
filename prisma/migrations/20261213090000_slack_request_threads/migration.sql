CREATE TABLE "slack_request_threads" (
    "submission_id" TEXT NOT NULL,
    "channel_id" TEXT NOT NULL,
    "message_ts" TEXT,
    "payment_notified_at" TIMESTAMP(3),
    "completion_notified_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "slack_request_threads_pkey" PRIMARY KEY ("submission_id")
);

ALTER TABLE "slack_request_threads" ADD CONSTRAINT "slack_request_threads_submission_id_fkey"
FOREIGN KEY ("submission_id") REFERENCES "submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "slack_request_status_deliveries" (
    "transition_id" TEXT NOT NULL,
    "submission_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "slack_request_status_deliveries_pkey" PRIMARY KEY ("transition_id")
);

CREATE INDEX "slack_request_status_deliveries_submission_id_idx"
ON "slack_request_status_deliveries"("submission_id");
