export type SessionOrgRole =
  | 'OWNER'
  | 'FINANCE_ADMIN'
  | 'DIRECTOR'
  | 'MANAGER'
  | 'STAFF'
  | 'PETTY_CASH_CUSTODIAN';

export type SessionBetaRole = 'staff' | 'manager' | 'director' | 'finance';

export type EstuaryIdentity = {
  userId: string;
  organizationId: string;
  organizationName: string;
  email: string;
  name: string;
  image: string | null;
  roles: SessionOrgRole[];
  primaryRole: SessionBetaRole;
  isProjectManager: boolean;
  isAdministrator: boolean;
  position: string;
  department: string;
  developer?: {
    signedInUserId: string;
    signedInEmail: string;
    persona: 'staff' | 'manager' | 'director' | 'finance' | 'admin';
  };
};

export type EstuarySessionUser = EstuaryIdentity;
