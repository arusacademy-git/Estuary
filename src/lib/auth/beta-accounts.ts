import type {
  EstuarySessionUser,
  SessionBetaRole,
} from './types';

export type BetaRole = SessionBetaRole;

export type BetaAccount = {
  id: string;
  name: string;
  email: string;
  position: string;
  department: string;
  role: BetaRole;
  isAdministrator?: boolean;
  developer?: EstuarySessionUser['developer'];
};

export const BETA_SESSION_KEY = 'estuary-beta-account';
export const BETA_AUTHENTICATED_ACCOUNT_KEY =
  'estuary-beta-authenticated-account';

export const betaAccounts: BetaAccount[] = [
  {
    id: 'afiq-rahman',
    name: 'Afiq Abdullah',
    email: 'afiq@arus.example',
    position: 'Programme Staff',
    department: 'Programme Staff',
    role: 'staff',
  },
  {
    id: 'siti-farhana',
    name: 'Siti Farhana',
    email: 'farhana@arus.example',
    position: 'Finance Administrator',
    department: 'Finance',
    role: 'finance',
  },
  {
    id: 'nadia-hassan',
    name: 'Nadia Hassan',
    email: 'nadia@arus.example',
    position: 'Operations Manager',
    department: 'Operations',
    role: 'staff',
  },
  {
    id: 'amir-iskandar',
    name: 'Amir Iskandar',
    email: 'amir@arus.example',
    position: 'School Director',
    department: 'School Management',
    role: 'director',
  },
  {
    id: 'farid-hakim',
    name: 'Farid Hakim',
    email: 'farid@arus.example',
    position: 'Group Director',
    department: 'Group Management',
    role: 'director',
  },
  {
    id: 'maryam-iskandar',
    name: 'Maryam Iskandar',
    email: 'maryam@arus.example',
    position: 'Director',
    department: 'Management',
    role: 'director',
  },
  {
    id: 'daniel-lee',
    name: 'Daniel Lee',
    email: 'daniel@arus.example',
    position: 'Director',
    department: 'Management',
    role: 'director',
    isAdministrator: true,
  },
];

const developerTestAccounts: BetaAccount[] = [
  { id: 'estuary-developer-staff', name: 'Developer Test Staff', email: 'estuary-developer-staff@estuary.invalid', position: 'Programme Staff', department: 'Programme', role: 'staff' },
  { id: 'estuary-developer-manager', name: 'Developer Test Manager', email: 'estuary-developer-manager@estuary.invalid', position: 'Project Manager', department: 'Programme', role: 'manager' },
  { id: 'estuary-developer-director', name: 'Developer Test Director', email: 'estuary-developer-director@estuary.invalid', position: 'Director', department: 'Management', role: 'director' },
  { id: 'estuary-developer-finance', name: 'Developer Test Finance', email: 'estuary-developer-finance@estuary.invalid', position: 'Finance Administrator', department: 'Finance', role: 'finance' },
];

export function availableBetaAccounts(account: BetaAccount | null | undefined) {
  return account?.developer ? [...betaAccounts, ...developerTestAccounts] : betaAccounts;
}

export function getBetaAccount(accountId: string | null) {
  if (!accountId) {
    return null;
  }

  return [...betaAccounts, ...developerTestAccounts].find((account) => account.id === accountId) ?? null;
}

export function betaAccountFromSessionUser(
  user: EstuarySessionUser,
): BetaAccount {
  return {
    id: user.userId,
    name: user.name,
    email: user.email,
    position: user.position,
    department: user.department,
    role: user.primaryRole,
    isAdministrator: user.isAdministrator,
    developer: user.developer,
  };
}

function isBetaAccount(value: unknown): value is BetaAccount {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<BetaAccount>;
  return Boolean(
    candidate.id &&
      candidate.name &&
      candidate.email &&
      candidate.position &&
      candidate.department &&
      candidate.role &&
      ['staff', 'manager', 'director', 'finance'].includes(candidate.role),
  );
}

export function storeAuthenticatedBetaAccount(account: BetaAccount) {
  window.localStorage.setItem(BETA_SESSION_KEY, account.id);
  window.localStorage.setItem(
    BETA_AUTHENTICATED_ACCOUNT_KEY,
    JSON.stringify(account),
  );
}

export function clearAuthenticatedBetaAccount() {
  window.localStorage.removeItem(BETA_SESSION_KEY);
  window.localStorage.removeItem(BETA_AUTHENTICATED_ACCOUNT_KEY);
}

export function readBetaSession() {
  if (typeof window === 'undefined') {
    return null;
  }

  const authenticated = window.localStorage.getItem(
    BETA_AUTHENTICATED_ACCOUNT_KEY,
  );
  if (authenticated) {
    try {
      const account: unknown = JSON.parse(authenticated);
      if (isBetaAccount(account)) return account;
    } catch {
      clearAuthenticatedBetaAccount();
    }
  }

  if (process.env.NODE_ENV === 'development') {
    return getBetaAccount(window.localStorage.getItem(BETA_SESSION_KEY));
  }

  return null;
}
