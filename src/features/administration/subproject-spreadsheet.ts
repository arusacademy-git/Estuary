export const SUBPROJECT_SHEET_NAME = 'Subprojects';
export const SUBPROJECT_SHEET_HEADERS = [
  'Subproject Code',
  'Subproject Name',
  'Project Code',
  'Active',
] as const;
export const MAX_SUBPROJECT_IMPORT_ROWS = 200;

export type SubprojectSheetRow = {
  row: number;
  code: string;
  name: string;
  projectCode: string;
  active: boolean;
};

export type SubprojectSheetPreview = {
  rows: SubprojectSheetRow[];
  revision: string;
  created: number;
  updated: number;
  unchanged: number;
  changes: Array<{
    code: string;
    name: string;
    active: boolean;
    action: 'Add' | 'Update';
  }>;
};
