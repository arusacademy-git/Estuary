export type EmployeeAccessRole = 'staff' | 'director' | 'finance';
export const EMPLOYEE_POSITION_MAX_LENGTH = 120;

export type EmployeeAccessRecord = {
  id: string;
  name: string;
  email: string;
  role: EmployeeAccessRole;
  position: string | null;
  active: boolean;
  joinedAt: string;
  employmentStartDate: string | null;
  slackUserId: string | null;
};
