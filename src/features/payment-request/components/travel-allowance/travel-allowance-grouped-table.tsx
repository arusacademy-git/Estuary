import type { ReactNode } from "react";

import type { TravelAllowanceLine } from "@/domain/payment-requests/travel-allowance/types";
import { travelLineTotal } from "@/domain/payment-requests/travel-allowance/types";

import styles from "./travel-allowance-grouped-table.module.css";

const money = (value: number) =>
  new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(value);

function displayDate(value: string) {
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-MY", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
}

export function TravelAllowanceGroupedTable({
  lines,
  groupBy = "date",
}: {
  lines: TravelAllowanceLine[];
  groupBy?: "date" | "project";
}) {
  const groups = lines
    .reduce<
      Array<{
        key: string;
        date: string;
        project: string;
        subCode: string;
        lines: TravelAllowanceLine[];
      }>
    >((current, line) => {
      const key = JSON.stringify([line.travelDate, line.projectName, line.projectSubCode ?? ""]);
      const existing = current.find((group) => group.key === key);
      if (existing) existing.lines.push(line);
      else
        current.push({
          key,
          date: line.travelDate,
          project: line.projectName,
          subCode: line.projectSubCode ?? "",
          lines: [line],
        });
      return current;
    }, [])
    .sort((left, right) =>
      groupBy === "project"
        ? left.project.localeCompare(right.project) ||
          left.date.localeCompare(right.date)
        : left.date.localeCompare(right.date) ||
          left.project.localeCompare(right.project),
    );

  return (
    <div className={styles.wrapper}>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Employee</th>
            <th>Reason</th>
            <th>Meals</th>
            <th>Special</th>
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((group, groupIndex) => {
            const subtotal = group.lines.reduce(
              (sum, line) => sum + travelLineTotal(line),
              0,
            );
            const startsProject =
              groupBy === "project" &&
              (groupIndex === 0 ||
                groups[groupIndex - 1]?.project !== group.project);
            const projectLines = lines.filter(
              (line) => line.projectName === group.project,
            );
            const projectDates = new Set(
              projectLines.map((line) => line.travelDate),
            ).size;
            const projectSubtotal = projectLines.reduce(
              (sum, line) => sum + travelLineTotal(line),
              0,
            );
            const firstRowNumber =
              groups
                .slice(0, groupIndex)
                .reduce((count, previous) => count + previous.lines.length, 0) +
              1;
            return (
              <FragmentGroup key={group.key}>
                {startsProject && (
                  <tr className={styles.projectRow}>
                    <td colSpan={4}>
                      <strong>{group.project}</strong>
                    </td>
                    <td colSpan={2}>
                      {projectDates} {projectDates === 1 ? "date" : "dates"}
                      <strong>{money(projectSubtotal)}</strong>
                    </td>
                  </tr>
                )}
                <tr className={styles.groupRow}>
                  <td colSpan={4}>
                    <strong>{displayDate(group.date)}</strong>
                    {groupBy === "date" && <span>{group.project}</span>}
                    <span className={styles.subProjectBadge}>Sub-project: {group.subCode || "—"}</span>
                  </td>
                  <td colSpan={2}>
                    {group.lines.length}{" "}
                    {group.lines.length === 1 ? "employee" : "employees"}
                    <strong>{money(subtotal)}</strong>
                  </td>
                </tr>
                {group.lines.map((line, lineIndex) => {
                  const rowNumber = firstRowNumber + lineIndex;
                  return (
                    <tr key={line.id}>
                      <td>{rowNumber}</td>
                      <td>{line.employeeName}</td>
                      <td>{line.reason}</td>
                      <td>
                        {line.meals
                          .map((meal) => meal[0] + meal.slice(1).toLowerCase())
                          .join(", ") || "—"}
                      </td>
                      <td>{money(line.specialAllowance)}</td>
                      <td>
                        <strong>{money(travelLineTotal(line))}</strong>
                      </td>
                    </tr>
                  );
                })}
              </FragmentGroup>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={5}>Overall total</td>
            <td>
              <strong>
                {money(
                  lines.reduce((sum, line) => sum + travelLineTotal(line), 0),
                )}
              </strong>
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function FragmentGroup({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
