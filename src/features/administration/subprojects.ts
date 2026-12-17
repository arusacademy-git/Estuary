export const SUBPROJECT_SUFFIX_MAX_LENGTH = 40;
export const SUBPROJECT_NAME_MAX_LENGTH = 160;
export const SUBPROJECT_SUFFIX_PATTERN = '[A-Z0-9]+';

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

export type AdminSubproject = Omit<AdminSubprojectInput, 'projectId'> & {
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
