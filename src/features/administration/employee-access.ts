export type EmployeeAccessRole = 'staff' | 'director' | 'finance';
export const EMPLOYEE_POSITION_MAX_LENGTH = 120;
export const EMPLOYEE_PHONE_MAX_LENGTH = 40;

export type EmployeeAccessRecord = {
  id: string;
  name: string;
  email: string;
  role: EmployeeAccessRole;
  position: string | null;
  phoneNumber: string | null;
  active: boolean;
  joinedAt: string;
  employmentStartDate: string | null;
  slackUserId: string | null;
};
