import type { ReactNode } from "react";
import {
  elapsedMinutesBetween,
  formatElapsedDuration,
  formatTimelineTimestamp,
} from "./payment-progress-duration";
import type {
  BusinessCalendar,
  PaymentProgressStage,
  PaymentProgressSummary,
} from "./payment-progress-types";

import styles from "./payment-progress-timeline.module.css";

type PaymentProgressTimelineProps = {
  stages: readonly PaymentProgressStage[];
  summaries?: readonly PaymentProgressSummary[];
  beforeSummaries?: ReactNode;
  deadlines?: readonly {
    label: string;
    dueAt: string;
    achievedAt?: string | null;
    startedAt?: string | Date | null;
    startedBy?: string;
    targetMinutes?: number;
    /** @deprecated Interpreted as elapsed minutes. */
    targetBusinessMinutes?: number;
    note?: string;
  }[];
  calendar?: BusinessCalendar;
  now?: string | Date;
  title?: string;
  variant?: "default" | "approval";
};

function formatDeadline(value: string) {
  return new Intl.DateTimeFormat("en-MY", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Kuala_Lumpur",
  }).format(new Date(value));
}

function formatApprovalDeadline(value: string) {
  return new Intl.DateTimeFormat("en-MY", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Kuala_Lumpur",
  }).format(new Date(value));
}

function durationRows(stage: PaymentProgressStage, now: string | Date) {
  if (!stage.receivedAt || (stage.state !== "current" && !stage.completedAt))
    return [];
  const stageEnd = stage.completedAt ?? now;
  const rows: Array<{ label: string; value: string; late?: boolean }> = [];

  if (stage.actionStartedAt) {
    const waiting = elapsedMinutesBetween(
      stage.receivedAt,
      stage.actionStartedAt,
    );
    rows.push({
      label: "Waiting",
      value: formatElapsedDuration(waiting),
    });
    const action = elapsedMinutesBetween(stage.actionStartedAt, stageEnd);
    rows.push({
      label: "Action",
      value: formatElapsedDuration(action),
    });
  } else if (stage.state !== "pending") {
    const processing = elapsedMinutesBetween(stage.receivedAt, stageEnd);
    rows.push({
      label: stage.state === "current" ? "Waiting" : "Stage duration",
      value: formatElapsedDuration(processing),
      late:
        stage.state === "current" &&
        Boolean(
          (stage.targetMinutes ?? stage.targetBusinessMinutes) &&
          processing >
            (stage.targetMinutes ?? stage.targetBusinessMinutes ?? Infinity),
        ),
    });
  }

  return rows;
}

export function PaymentProgressTimeline({
  stages,
  summaries = [],
  beforeSummaries,
  deadlines = [],
  now = new Date(),
  title = "Payment progress",
  variant = "default",
}: PaymentProgressTimelineProps) {
  const requiredStages = stages.filter((stage) => !stage.informational);
  const allDone =
    requiredStages.length > 0 &&
    requiredStages.every((stage) => stage.state === "complete");
  const completedCount = stages.filter((stage) =>
    ["complete", "returned", "rejected"].includes(stage.state),
  ).length;
  const currentIndex = stages.findIndex(
    (stage) => stage.state === "current" && !stage.informational,
  );
  const displayedStep = Math.min(
    stages.length,
    currentIndex >= 0 ? currentIndex + 1 : Math.max(1, completedCount),
  );
  const displayedSummaries =
    deadlines.length && variant !== "approval"
      ? []
      : summaries.length > 2
        ? summaries.slice(-2)
        : summaries;
  const finalDeadline = deadlines.at(-1);
  const displayedDeadlines = finalDeadline?.achievedAt
    ? [finalDeadline]
    : deadlines;
  const nowTime = new Date(now).getTime();

  return (
    <section
      className={`${styles.timeline} ${variant === "approval" ? styles.approval : ""}`}
      aria-label={title}
    >
      <header className={styles.header}>
        <p>{title}</p>
        <span data-complete={allDone || undefined}>
          {allDone
            ? `${requiredStages.length} of ${requiredStages.length} done`
            : `Step ${displayedStep} of ${stages.length}`}
        </span>
      </header>

      {beforeSummaries}

      {displayedSummaries.length > 0 && (
        <div className={styles.summaryGrid}>
          {displayedSummaries.map((summary) => (
            <div data-tone={summary.tone ?? "neutral"} key={summary.label}>
              <span>{summary.label}</span>
              <strong>{summary.value}</strong>
            </div>
          ))}
        </div>
      )}

      {displayedDeadlines.length > 0 && (
        <div className={styles.deadlineGrid}>
          {displayedDeadlines.map((deadline) => {
            const dueTime = new Date(deadline.dueAt).getTime();
            const achievedTime = deadline.achievedAt
              ? new Date(deadline.achievedAt).getTime()
              : null;
            const completed = achievedTime !== null;
            const late = completed ? achievedTime > dueTime : nowTime > dueTime;
            const targetMinutes = Math.max(
              1,
              deadline.targetMinutes ??
                deadline.targetBusinessMinutes ??
                (deadline.startedAt
                  ? elapsedMinutesBetween(deadline.startedAt, deadline.dueAt)
                  : 24 * 60),
            );
            const usedMinutes = deadline.startedAt
              ? elapsedMinutesBetween(
                  deadline.startedAt,
                  deadline.achievedAt ?? now,
                )
              : 0;
            const remainingMinutes = Math.max(0, targetMinutes - usedMinutes);
            const progress = Math.min(
              100,
              Math.max(3, (usedMinutes / targetMinutes) * 100),
            );

            if (variant === "approval") {
              return (
                <div
                  className={styles.approvalDeadline}
                  data-state={
                    completed
                      ? late
                        ? "late"
                        : "complete"
                      : late
                        ? "overdue"
                        : "pending"
                  }
                  key={`${deadline.label}-${deadline.dueAt}`}
                >
                  <div className={styles.approvalDeadlineHeading}>
                    <span className={styles.deadlineIcon}>
                      <img
                        alt=""
                        src="/assets/icons/in-progress-clock-icon.png"
                      />
                    </span>
                    <div>
                      <span>{deadline.label}</span>
                      <strong>
                        {completed && deadline.achievedAt
                          ? `Completed ${formatApprovalDeadline(deadline.achievedAt)}`
                          : formatApprovalDeadline(deadline.dueAt)}
                      </strong>
                    </div>
                    <em>
                      {completed
                        ? late
                          ? "Completed late"
                          : "Completed on time"
                        : late
                          ? "Overdue"
                          : "On track"}
                    </em>
                  </div>
                  <div className={styles.deadlineProgress}>
                    <i style={{ width: `${progress}%` }} />
                  </div>
                  <p>
                    {formatElapsedDuration(usedMinutes)} used of{" "}
                    {formatElapsedDuration(targetMinutes)} ·{" "}
                    {formatElapsedDuration(remainingMinutes)} left.
                  </p>
                  <small>
                    {deadline.note ??
                      `The clock started when ${deadline.startedBy ?? "the requester"} submitted.`}
                  </small>
                </div>
              );
            }

            return (
              <div
                data-state={
                  completed
                    ? late
                      ? "late"
                      : "complete"
                    : late
                      ? "overdue"
                      : "pending"
                }
                key={`${deadline.label}-${deadline.dueAt}`}
              >
                <span>{deadline.label}</span>
                <strong>
                  {completed && deadline.achievedAt
                    ? `Completed ${formatDeadline(deadline.achievedAt)} MYT`
                    : `Due ${formatDeadline(deadline.dueAt)} MYT`}
                </strong>
                <small>
                  {completed
                    ? late
                      ? "Completed after deadline"
                      : "Completed on time"
                    : late
                      ? "Overdue"
                      : "Pending completion"}
                </small>
              </div>
            );
          })}
        </div>
      )}

      <ol className={styles.steps}>
        {stages.map((stage) => {
          const timestamp = formatTimelineTimestamp(
            stage.completedAt ?? stage.actionStartedAt ?? stage.receivedAt,
          );
          const durations = durationRows(stage, now);
          return (
            <li data-state={stage.state} key={stage.id}>
              <i aria-hidden="true">
                {stage.state === "complete"
                  ? "✓"
                  : stage.state === "returned"
                    ? "↩"
                    : stage.state === "rejected"
                      ? "×"
                      : ""}
              </i>
              <div className={styles.stageBody}>
                <div className={styles.stageHeading}>
                  <strong>{stage.title}</strong>
                  {stage.informational && <em>Informational</em>}
                  {stage.badge && <em>{stage.badge}</em>}
                  {timestamp && <time>{timestamp}</time>}
                </div>
                {(stage.actorName || stage.actorRole) && (
                  <span className={styles.actor}>
                    {[stage.actorName, stage.actorRole]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                )}
                {stage.description && <small>{stage.description}</small>}
                {durations.length > 0 && (
                  <div className={styles.durations}>
                    {durations.map((duration) => (
                      <span
                        data-late={duration.late || undefined}
                        key={duration.label}
                      >
                        {duration.label}: <b>{duration.value}</b>
                      </span>
                    ))}
                    {(stage.targetMinutes ?? stage.targetBusinessMinutes) &&
                    stage.state === "current" ? (
                      <span>
                        Target:{" "}
                        <b>
                          {formatElapsedDuration(
                            stage.targetMinutes ??
                              stage.targetBusinessMinutes ??
                              0,
                          )}
                        </b>
                      </span>
                    ) : null}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
