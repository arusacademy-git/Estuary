import { describe, expect, it, vi } from 'vitest';

import {
  authorizeGoogleProfile,
  verifiedGoogleEmail,
} from './google-profile';

describe('Google profile authorization', () => {
  it('normalizes a verified Google email', () => {
    expect(
      verifiedGoogleEmail({
        email: ' Staff@Arus.CC ',
        email_verified: true,
      }),
    ).toBe('staff@arus.cc');
  });

  it('rejects unverified Google email addresses', async () => {
    const resolver = vi.fn();

    await expect(
      authorizeGoogleProfile(
        { email: 'staff@arus.cc', email_verified: false },
        resolver,
      ),
    ).resolves.toBe(false);
    expect(resolver).not.toHaveBeenCalled();
  });

  it('rejects a verified email without an active Estuary identity', async () => {
    await expect(
      authorizeGoogleProfile(
        { email: 'unknown@arus.cc', email_verified: true },
        async () => null,
      ),
    ).resolves.toBe(false);
  });

  it('allows a verified email with an active Estuary identity', async () => {
    await expect(
      authorizeGoogleProfile(
        { email: 'staff@arus.cc', email_verified: true },
        async () => ({}) as never,
      ),
    ).resolves.toBe(true);
  });
});
