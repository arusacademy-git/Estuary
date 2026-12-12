import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';

import { findEstuaryIdentityByEmail } from '@/lib/auth/estuary-identity';
import { authorizeGoogleProfile } from '@/lib/auth/google-profile';
import type { EstuaryIdentity } from '@/lib/auth/types';
import { resolveDeveloperIdentity } from '@/lib/auth/developer-personas';

const allowedGoogleDomain =
  process.env.ESTUARY_GOOGLE_ALLOWED_DOMAIN?.trim() || 'arusacademy.org.my';

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: {
    strategy: 'jwt',
    maxAge: 8 * 60 * 60,
  },
  pages: {
    signIn: '/',
    error: '/',
  },
  providers: [
    Google({
      authorization: { params: { hd: allowedGoogleDomain } },
    }),
  ],
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== 'google') return false;

      return authorizeGoogleProfile(
        profile,
        findEstuaryIdentityByEmail,
        allowedGoogleDomain
      );
    },
    async jwt({ token }) {
      token.estuary = token.email
        ? ((await findEstuaryIdentityByEmail(token.email)) ?? undefined)
        : undefined;
      return token;
    },
    async session({ session, token }) {
      const baseIdentity = token.estuary as EstuaryIdentity | undefined;
      const identity = baseIdentity
        ? await resolveDeveloperIdentity(baseIdentity)
        : undefined;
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
