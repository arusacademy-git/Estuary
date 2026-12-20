import { beforeEach, describe, expect, it, vi } from 'vitest';

const { auth, findFirst } = vi.hoisted(() => ({
  auth: vi.fn(),
  findFirst: vi.fn(),
}));
vi.mock('@/auth', () => ({ auth }));
vi.mock('@/lib/db/prisma', () => ({
  prisma: { userOrgMembership: { findFirst } },
}));

import { GET } from './route';

describe('requester employee profile', () => {
  beforeEach(() => vi.resetAllMocks());

  it('requires a signed-in account', async () => {
    auth.mockResolvedValue(null);

    expect((await GET()).status).toBe(401);
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('returns the phone and position for the authenticated employee in their organization', async () => {
    auth.mockResolvedValue({ user: { userId: 'staff-1', organizationId: 'org-1' } });
    findFirst.mockResolvedValue({ phone_number: '0123456789', position: '  Programme Lead  ' });

    const response = await GET();

    expect(findFirst).toHaveBeenCalledWith({
      where: {
        user_id: 'staff-1',
        organization_id: 'org-1',
        is_active: true,
        membership_status: 'ACTIVE',
      },
      select: { phone_number: true, position: true },
    });
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(await response.json()).toEqual({
      data: { userId: 'staff-1', phoneNumber: '0123456789', position: 'Programme Lead' },
    });
  });

  it('provides a blank default for an employee with no number', async () => {
    auth.mockResolvedValue({ user: { userId: 'staff-1', organizationId: 'org-1' } });
    findFirst.mockResolvedValue({ phone_number: null, position: null });

    expect(await (await GET()).json()).toEqual({
      data: { userId: 'staff-1', phoneNumber: null, position: null },
    });
  });
});
