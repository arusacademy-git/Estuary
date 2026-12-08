import { beforeEach, describe, expect, it, vi } from 'vitest';

const { auth, userCreate, userFindMany } = vi.hoisted(() => ({
  auth: vi.fn(),
  userCreate: vi.fn(),
  userFindMany: vi.fn(),
}));

vi.mock('@/auth', () => ({ auth }));
vi.mock('@/lib/db/prisma', () => ({
  prisma: {
    user: { create: userCreate, findMany: userFindMany },
  },
}));

import { GET, PATCH, POST } from './route';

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
    userCreate.mockReset();
    userFindMany.mockReset();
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
    expect(userCreate).not.toHaveBeenCalled();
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
});
