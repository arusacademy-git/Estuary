"use client";

import { useState } from "react";

import {
  travelLineTotal,
  type TravelAllowanceRecord,
} from "@/domain/payment-requests/travel-allowance/types";
import { betaAccounts } from "@/lib/auth/beta-accounts";
import { TravelAllowanceGroupedTable } from "../travel-allowance-grouped-table";

import styles from "@/features/payment-voucher/components/shared/payment-voucher-review-modal.module.css";

function accountName(id?: string) {
  return betaAccounts.find((account) => account.id === id)?.name ?? id ?? "";
}

function date(value: string) {
  const parsed = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-MY", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
}

function shortDate(value: string) {
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-MY", { day: "2-digit", month: "short" });
}

function travelDateSummary(dates: string[]) {
  if (dates.length === 0) return "—";
  if (dates.length <= 2) return dates.map(date).join(", ");
  return `${date(dates[0])} – ${date(dates.at(-1)!)} (${dates.length} dates)`;
}

function money(value: number) {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(value);
}

export function TravelAllowanceReviewDetails({
  record,
}: {
  record: TravelAllowanceRecord;
}) {
  const [groupBy, setGroupBy] = useState<"project" | "date">("date");
  const dates = [
    ...new Set(record.lines.map((line) => line.travelDate)),
  ].sort();
  const projects = [
    ...new Set(record.lines.map((line) => line.projectName)),
  ].sort();
  const employees = [...new Set(record.lines.map((line) => line.employeeId))];
  const managerName =
    accountName(record.managerApproverId) ||
    (record.requesterRole === "manager" ? record.requesterName : "—");
  const directorName = accountName(record.projectDirectorId);
  const projectTotals = projects.map((project) => ({
    project,
    dates: [
      ...new Set(
        record.lines
          .filter((line) => line.projectName === project)
          .map((line) => line.travelDate),
      ),
    ].sort(),
    total: record.lines
      .filter((line) => line.projectName === project)
      .reduce((sum, line) => sum + travelLineTotal(line), 0),
  }));

  return (
    <article className={`${styles.detailsCard} ${styles.myRequestTypography}`}>
      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <h3>Request overview</h3>
          <span>Reference {record.requestNumber}</span>
        </div>
        <dl className={styles.detailGrid}>
          <div>
            <dt>Request date</dt>
            <dd>{date(record.requestDate)}</dd>
          </div>
          <div>
            <dt>Submitted by</dt>
            <dd>{record.requesterName}</dd>
          </div>
          <div>
            <dt>Position</dt>
            <dd>{record.requesterPosition}</dd>
          </div>
          <div>
            <dt>Travel dates</dt>
            <dd>{travelDateSummary(dates)}</dd>
          </div>
          <div>
            <dt>Project</dt>
            <dd>
              {projects.length === 1
                ? projects[0]
                : `${projects.length} projects (see below)`}
            </dd>
          </div>
          <div>
            <dt>Payment target</dt>
            <dd>{date(record.paymentDueDate)}</dd>
            <small>
              One calendar day before earliest travel; includes weekends and
              public holidays.
            </small>
          </div>
          <div>
            <dt>Staff</dt>
            <dd>
              {employees.length}{" "}
              {employees.length === 1 ? "employee" : "employees"}
            </dd>
          </div>
          <div>
            <dt>Manager</dt>
            <dd>{managerName}</dd>
          </div>
          <div>
            <dt>Director</dt>
            <dd>{directorName}</dd>
          </div>
        </dl>
        {projects.length > 1 && (
          <div className={styles.projectSummary}>
            <span>Charged to {projects.length} projects</span>
            {projectTotals.map((item) => (
              <div key={item.project}>
                <strong>{item.project}</strong>
                <small>{item.dates.map(shortDate).join(", ")}</small>
                <b>{money(item.total)}</b>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHeading}>
          <div>
            <h3>Travel dates and staff</h3>
            <span>
              {dates.length} dates · {record.lines.length} entries ·{" "}
              {projects.length} {projects.length === 1 ? "project" : "projects"}
            </span>
          </div>
          {projects.length > 1 && (
            <div
              className={styles.groupingToggle}
              aria-label="Group travel entries"
            >
              <button
                data-active={groupBy === "project" || undefined}
                onClick={() => setGroupBy("project")}
                type="button"
              >
                By project
              </button>
              <button
                data-active={groupBy === "date" || undefined}
                onClick={() => setGroupBy("date")}
                type="button"
              >
                By date
              </button>
            </div>
          )}
        </div>
        <TravelAllowanceGroupedTable groupBy={groupBy} lines={record.lines} />
      </section>

      {record.supportingDocuments.length > 0 && (
        <section className={styles.section}>
          <div className={styles.sectionHeading}>
            <h3>Supporting documents</h3>
            <span>Attached by the requester</span>
          </div>
          <div className={styles.documentList}>
            {record.supportingDocuments.map((document) => (
              <a
                download={document.fileName}
                href={document.dataUrl}
                key={document.id}
              >
                {document.fileName}
              </a>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
