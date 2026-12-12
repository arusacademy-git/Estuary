import type { DefaultSession } from 'next-auth';

import type {
  EstuaryIdentity,
  EstuarySessionUser,
} from '@/lib/auth/types';

declare module 'next-auth' {
  interface Session {
    user?: DefaultSession['user'] & EstuarySessionUser;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    estuary?: EstuaryIdentity;
  }
}

declare module '@auth/core/jwt' {
  interface JWT {
    estuary?: EstuaryIdentity;
  }
}
