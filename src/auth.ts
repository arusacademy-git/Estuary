import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';

import { findEstuaryIdentityByEmail } from '@/lib/auth/estuary-identity';
import { authorizeGoogleProfile } from '@/lib/auth/google-profile';
import type { EstuaryIdentity } from '@/lib/auth/types';

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: {
    strategy: 'jwt',
    maxAge: 8 * 60 * 60,
  },
  pages: {
    signIn: '/beta',
    error: '/beta',
  },
  providers: [Google],
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== 'google') return false;

      return authorizeGoogleProfile(profile, findEstuaryIdentityByEmail);
    },
    async jwt({ token }) {
      token.estuary = token.email
        ? (await findEstuaryIdentityByEmail(token.email)) ?? undefined
        : undefined;
      return token;
    },
    async session({ session, token }) {
      const identity = token.estuary as EstuaryIdentity | undefined;
      if (!identity) {
        return { ...session, user: undefined };
      }

      session.user = {
        ...session.user,
        ...identity,
        image: identity.image,
      };
      return session;
    },
  },
});
