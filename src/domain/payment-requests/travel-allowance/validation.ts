import {
  hasValidationErrors,
  nonNegativeNumber,
  requiredText,
  validDate,
} from "@/domain/validation/common-validation";
import type { TravelAllowanceLine } from "./types";
import { isSubprojectSuffix } from "@/features/administration/subprojects";

export type TravelAllowanceLineValidationErrors = {
  employeeId?: string;
  travelDate?: string;
  projectName?: string;
  projectSubCode?: string;
  reason?: string;
  allowance?: string;
  specialAllowance?: string;
  specialAllowanceReason?: string;
};

export type TravelAllowanceValidationErrors = {
  requestDate?: string;
  contact?: string;
  managerApproverId?: string;
  projectDirectorId?: string;
  lines?: Record<string, TravelAllowanceLineValidationErrors>;
};

export type TravelAllowanceValidationInput = {
  requestMode: "staff" | "manager";
  requestDate: string;
  contact: string;
  managerApproverId: string;
  projectDirectorId: string;
  lines: TravelAllowanceLine[];
  availableProjects: readonly string[];
  isDirector: boolean;
  assignedManagerCount: number;
  projectSubCodeOptions?: Record<string, readonly string[]>;
};

export function validateTravelAllowance(
  input: TravelAllowanceValidationInput,
): TravelAllowanceValidationErrors {
  const errors: TravelAllowanceValidationErrors = {
    requestDate: validDate(input.requestDate, "Request date"),
    contact: requiredText(input.contact, "Contact"),
    projectDirectorId: requiredText(
      input.projectDirectorId,
      "Project Director",
    ),
  };

  const lineErrors: Record<string, TravelAllowanceLineValidationErrors> = {};
  input.lines.forEach((line, index) => {
    const projectError = requiredText(
      line.projectName,
      `Entry ${index + 1} project name`,
    );
    const current: TravelAllowanceLineValidationErrors = {
      employeeId: requiredText(
        line.employeeId,
        `Entry ${index + 1} employee name`,
      ),
      travelDate: validDate(line.travelDate, `Entry ${index + 1} travel date`),
      projectSubCode:
        requiredText(
          line.projectSubCode ?? "",
          `Entry ${index + 1} sub-project code`,
        ) ??
        (!isSubprojectSuffix(line.projectSubCode ?? "")
          ? "Choose a valid sub-project code."
          : input.projectSubCodeOptions &&
              !input.projectSubCodeOptions[
                line.projectName.trim().toUpperCase()
              ]?.includes(line.projectSubCode ?? "")
            ? "Choose an available sub-project code for the selected project."
            : undefined),
      projectName:
        projectError ??
        (!input.isDirector &&
        !input.availableProjects.includes(line.projectName)
          ? "Choose a project assigned to this requester."
          : undefined),
      reason: requiredText(
        line.reason,
        `Entry ${index + 1} reason for meal allowance`,
      ),
      allowance:
        line.meals.length || line.specialAllowance > 0
          ? undefined
          : "Select at least one meal or enter a special allowance.",
      specialAllowance: nonNegativeNumber(
        line.specialAllowance,
        `Entry ${index + 1} special allowance`,
      ),
      specialAllowanceReason:
        line.specialAllowance > 0
          ? requiredText(
              line.specialAllowanceReason,
              `Entry ${index + 1} special allowance reason`,
            )
          : undefined,
    };
    if (hasValidationErrors(current)) lineErrors[line.id] = current;
  });

  if (!input.lines.length) {
    errors.lines = {
      request: { employeeId: "Add at least one travel entry." },
    };
  } else if (Object.keys(lineErrors).length) {
    errors.lines = lineErrors;
  }

  return errors;
}
