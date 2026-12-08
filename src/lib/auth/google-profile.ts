import type { EstuaryIdentity } from './types';

type GoogleProfile = {
  email?: unknown;
  email_verified?: unknown;
};

export function verifiedGoogleEmail(profile: GoogleProfile | undefined) {
  if (profile?.email_verified !== true || typeof profile.email !== 'string') {
    return null;
  }

  const email = profile.email.trim().toLocaleLowerCase();
  return email.includes('@') ? email : null;
}

export function emailMatchesGoogleDomain(email: string, domain: string) {
  const normalizedDomain = domain.trim().toLocaleLowerCase().replace(/^@/, '');
  if (!normalizedDomain) return false;

  return email.toLocaleLowerCase().endsWith(`@${normalizedDomain}`);
}

export async function authorizeGoogleProfile(
  profile: GoogleProfile | undefined,
  resolveIdentity: (email: string) => Promise<EstuaryIdentity | null>,
  allowedDomain: string
) {
  const email = verifiedGoogleEmail(profile);
  if (!email || !emailMatchesGoogleDomain(email, allowedDomain)) return false;

  return Boolean(await resolveIdentity(email));
}
