import { beforeEach, describe, expect, it, vi } from 'vitest';

const { auth, membershipDelete, userFindMany, userUpsert } = vi.hoisted(() => ({
  auth: vi.fn(),
  membershipDelete: vi.fn(),
  userFindMany: vi.fn(),
  userUpsert: vi.fn(),
}));

vi.mock('@/auth', () => ({ auth }));
vi.mock('@/lib/db/prisma', () => ({
  prisma: {
    user: { findMany: userFindMany, upsert: userUpsert },
    userOrgMembership: { delete: membershipDelete },
  },
}));

import { DELETE, GET, PATCH, POST } from './route';

const administrator = {
  user: {
    userId: 'afiq-rahman',
    email: 'afiq@arusacademy.org.my',
    isAdministrator: true,
  },
};

describe('employee access administration API', () => {
  beforeEach(() => {
    auth.mockReset();
    membershipDelete.mockReset();
    userFindMany.mockReset();
    userUpsert.mockReset();
  });

  it('requires an authenticated administrator', async () => {
    auth.mockResolvedValue(null);

    const response = await GET();

    expect(response.status).toBe(403);
    expect(userFindMany).not.toHaveBeenCalled();
  });

  it('rejects employee emails outside the configured Workspace domain', async () => {
    auth.mockResolvedValue(administrator);

    const response = await POST(
      new Request('http://localhost/api/v1/administration/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Outside User',
          email: 'outside@gmail.com',
          role: 'staff',
          active: true,
        }),
      })
    );

    expect(response.status).toBe(400);
    expect(userUpsert).not.toHaveBeenCalled();
  });

  it('prevents an administrator from deactivating their own account', async () => {
    auth.mockResolvedValue(administrator);

    const response = await PATCH(
      new Request('http://localhost/api/v1/administration/employees', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: 'afiq-rahman',
          name: 'Afiq Rahman',
          email: 'afiq@arusacademy.org.my',
          role: 'staff',
          active: false,
        }),
      })
    );

    expect(response.status).toBe(400);
  });

  it('prevents an administrator from removing their own account', async () => {
    auth.mockResolvedValue(administrator);

    const response = await DELETE(
      new Request('http://localhost/api/v1/administration/employees', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: 'afiq-rahman' }),
      })
    );

    expect(response.status).toBe(400);
    expect(membershipDelete).not.toHaveBeenCalled();
  });

  it('removes organization access while keeping the user record', async () => {
    auth.mockResolvedValue(administrator);
    membershipDelete.mockResolvedValue({ id: 'membership-siti' });
    userFindMany.mockResolvedValue([]);

    const response = await DELETE(
      new Request('http://localhost/api/v1/administration/employees', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: 'siti-farhana' }),
      })
    );

    expect(response.status).toBe(200);
    expect(membershipDelete).toHaveBeenCalledWith({
      where: {
        user_id_organization_id: {
          user_id: 'siti-farhana',
          organization_id: 'beta-arus-org',
        },
      },
    });
  });
});
