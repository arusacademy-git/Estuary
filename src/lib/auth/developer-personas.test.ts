import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ cookies: vi.fn() }));
vi.mock('./estuary-identity', () => ({ findEstuaryIdentityByEmail: vi.fn() }));

import { cookies } from 'next/headers';
import { findEstuaryIdentityByEmail } from './estuary-identity';
import {
  resolveDeveloperIdentity,
  signDeveloperPersona,
  verifyDeveloperPersona,
} from './developer-personas';
import type { EstuaryIdentity } from './types';

const base: EstuaryIdentity = {
  userId: 'estuary-developer',
  organizationId: 'beta-arus-org',
  organizationName: 'Arus',
  email: 'estuarydev@arusacademy.org.my',
  name: 'Developer',
  image: null,
  roles: ['STAFF'],
  primaryRole: 'staff',
  isProjectManager: false,
  isAdministrator: false,
  position: 'Staff',
  department: 'Programme',
};

describe('developer test personas', () => {
  beforeEach(() => {
    process.env.AUTH_SECRET = 'test-secret-for-developer-persona';
    process.env.ESTUARY_DEVELOPER_EMAILS = base.email;
    vi.mocked(cookies).mockResolvedValue({
      get: () => ({ value: signDeveloperPersona(base.userId, 'director') }),
    } as Awaited<ReturnType<typeof cookies>>);
    vi.mocked(findEstuaryIdentityByEmail).mockResolvedValue({
      ...base,
      userId: 'estuary-developer-director',
      email: 'estuary-developer-director@estuary.invalid',
      roles: ['DIRECTOR'],
      primaryRole: 'director',
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.AUTH_SECRET;
    delete process.env.ESTUARY_DEVELOPER_EMAILS;
  });

  it('binds the signed selection to one Google account', () => {
    const value = signDeveloperPersona(base.userId, 'director');
    expect(verifyDeveloperPersona(value, base.userId)).toBe('director');
    expect(verifyDeveloperPersona(value, 'another-user')).toBeNull();
    expect(verifyDeveloperPersona(value.replace(/.$/, 'x'), base.userId)).toBeNull();
    expect(verifyDeveloperPersona(`${base.userId}:director:${'é'.repeat(64)}`, base.userId)).toBeNull();
  });

  it('uses a separate, active persona only for the configured developer', async () => {
    const acting = await resolveDeveloperIdentity(base);
    expect(acting.userId).toBe('estuary-developer-director');
    expect(acting.developer?.signedInUserId).toBe(base.userId);
    expect(await resolveDeveloperIdentity({ ...base, email: 'colleague@arusacademy.org.my' }))
      .toEqual({ ...base, email: 'colleague@arusacademy.org.my' });
    expect(findEstuaryIdentityByEmail).toHaveBeenCalledTimes(1);
  });

  it('does not switch across organizations', async () => {
    vi.mocked(findEstuaryIdentityByEmail).mockResolvedValueOnce({
      ...base,
      userId: 'estuary-developer-director',
      organizationId: 'other-org',
    });
    expect(await resolveDeveloperIdentity(base)).toEqual(base);
  });
});
