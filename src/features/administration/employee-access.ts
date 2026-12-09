export type EmployeeAccessRole = 'staff' | 'director' | 'finance';

export type EmployeeAccessRecord = {
  id: string;
  name: string;
  email: string;
  role: EmployeeAccessRole;
  active: boolean;
  joinedAt: string;
  slackUserId: string | null;
};
