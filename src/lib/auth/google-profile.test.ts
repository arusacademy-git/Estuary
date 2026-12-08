import { describe, expect, it, vi } from 'vitest';

import {
  authorizeGoogleProfile,
  emailMatchesGoogleDomain,
  verifiedGoogleEmail,
} from './google-profile';

const allowedDomain = 'arusacademy.org.my';

describe('Google profile authorization', () => {
  it('normalizes a verified Google email', () => {
    expect(
      verifiedGoogleEmail({
        email: ' Staff@Arus.CC ',
        email_verified: true,
      })
    ).toBe('staff@arus.cc');
  });

  it('rejects unverified Google email addresses', async () => {
    const resolver = vi.fn();

    await expect(
      authorizeGoogleProfile(
        { email: 'staff@arus.cc', email_verified: false },
        resolver,
        allowedDomain
      )
    ).resolves.toBe(false);
    expect(resolver).not.toHaveBeenCalled();
  });

  it('rejects a verified email without an active Estuary identity', async () => {
    await expect(
      authorizeGoogleProfile(
        { email: 'unknown@arusacademy.org.my', email_verified: true },
        async () => null,
        allowedDomain
      )
    ).resolves.toBe(false);
  });

  it('allows a verified email with an active Estuary identity', async () => {
    await expect(
      authorizeGoogleProfile(
        { email: 'staff@arusacademy.org.my', email_verified: true },
        async () => ({}) as never,
        allowedDomain
      )
    ).resolves.toBe(true);
  });

  it('matches only the exact configured Google Workspace domain', () => {
    expect(
      emailMatchesGoogleDomain('staff@arusacademy.org.my', allowedDomain)
    ).toBe(true);
    expect(
      emailMatchesGoogleDomain('staff@fake-arusacademy.org.my', allowedDomain)
    ).toBe(false);
    expect(
      emailMatchesGoogleDomain(
        'staff@arusacademy.org.my.example.com',
        allowedDomain
      )
    ).toBe(false);
  });

  it('rejects verified accounts outside the configured domain', async () => {
    const resolver = vi.fn();

    await expect(
      authorizeGoogleProfile(
        { email: 'staff@gmail.com', email_verified: true },
        resolver,
        allowedDomain
      )
    ).resolves.toBe(false);
    expect(resolver).not.toHaveBeenCalled();
  });
});
