import { PROJECT_SUB_CODE_OPTIONS } from "@/shared/constants/payment-options";
export const SUBPROJECT_SUFFIX_MAX_LENGTH = 40;
export const SUBPROJECT_NAME_MAX_LENGTH = 160;
export const SUBPROJECT_SUFFIX_PATTERN = "[A-Z0-9]+";

export type SubprojectParent = {
  id: string;
  code: string;
  name: string;
  is_archived: boolean;
};

export type AdminSubprojectInput = {
  projectId: string;
  suffix: string;
  name: string;
  active: boolean;
};

export type AdminSubproject = Omit<AdminSubprojectInput, "projectId"> & {
  id: string;
  code: string;
  project: SubprojectParent;
};

export type SubprojectDirectoryData = {
  subprojects: AdminSubproject[];
  projects: SubprojectParent[];
};

export function subprojectCode(parentCode: string, suffix: string) {
  return `${parentCode}-${suffix.trim().toUpperCase()}`;
}

export type InvoiceSubprojectOption = {
  id?: string;
  suffix: string;
  code: string;
  name: string;
};
export type InvoiceSubprojectChoices = {
  projectId: string;
  projectCode: string;
  source: "ADMIN" | "SHARED";
  options: InvoiceSubprojectOption[];
};
export type InvoiceSubprojectSnapshot = {
  source: "ADMIN" | "SHARED";
  projectId: string;
  projectCode: string;
  id?: string;
  suffix: string;
  code: string;
  name: string;
};
export function isSubprojectSuffix(value: string) {
  return (
    value.length > 0 &&
    value.length <= SUBPROJECT_SUFFIX_MAX_LENGTH &&
    new RegExp(`^${SUBPROJECT_SUFFIX_PATTERN}$`).test(value)
  );
}
export function invoiceSubprojectChoices(
  project: { id: string; code: string },
  rows: ReadonlyArray<{
    id: string;
    suffix: string;
    name: string;
    is_active: boolean;
  }>,
): InvoiceSubprojectChoices {
  const configured = rows.length > 0;
  return {
    projectId: project.id,
    projectCode: project.code,
    source: configured ? "ADMIN" : "SHARED",
    options: configured
      ? rows
          .filter((row) => row.is_active)
          .map((row) => ({
            id: row.id,
            suffix: row.suffix,
            code: subprojectCode(project.code, row.suffix),
            name: row.name,
          }))
      : PROJECT_SUB_CODE_OPTIONS.map((suffix) => ({
          suffix,
          code: subprojectCode(project.code, suffix),
          name: "",
        })),
  };
}
export class InvoiceSubprojectSelectionError extends Error {}
export function validateInvoiceSubproject(
  choices: InvoiceSubprojectChoices,
  value: unknown,
): InvoiceSubprojectSnapshot {
  const suffix = typeof value === "string" ? value.trim().toUpperCase() : "";
  if (!isSubprojectSuffix(suffix))
    throw new InvoiceSubprojectSelectionError(
      "Choose a valid sub-project code.",
    );
  const selected = choices.options.find((option) => option.suffix === suffix);
  if (!selected)
    throw new InvoiceSubprojectSelectionError(
      choices.options.length
        ? "Choose an active sub-project for the selected project. Reload sub-codes if the directory changed."
        : "This project has no active sub-projects. Ask an administrator to activate one.",
    );
  return {
    ...selected,
    source: choices.source,
    projectId: choices.projectId,
    projectCode: choices.projectCode,
  };
}
