import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MembershipStatus, OrgRole } from '@prisma/client';

const { auth, findMany } = vi.hoisted(() => ({ auth: vi.fn(), findMany: vi.fn() }));
vi.mock('@/auth', () => ({ auth }));
vi.mock('@/lib/db/prisma', () => ({ prisma: { user: { findMany } } }));

import { GET } from './route';

describe('active Director directory', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('requires a signed-in organization', async () => {
    auth.mockResolvedValue(null);
    expect((await GET()).status).toBe(401);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('lists only active Directors in the signed-in organization', async () => {
    auth.mockResolvedValue({ user: { organizationId: 'arus-org' } });
    findMany.mockResolvedValue([{ id: 'director-1', name: 'Current Director', email: 'director@arusacademy.org.my' }]);

    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await response.json()).toEqual({ data: [{ id: 'director-1', name: 'Current Director', email: 'director@arusacademy.org.my' }] });
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        memberships: { some: {
          organization_id: 'arus-org',
          is_active: true,
          membership_status: MembershipStatus.ACTIVE,
          roles: { some: { role: { in: [OrgRole.DIRECTOR, OrgRole.OWNER] } } },
        } },
        NOT: { email: { endsWith: '@estuary.invalid' } },
      },
    }));
  });
});
