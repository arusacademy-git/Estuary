import { beforeEach, describe, expect, it, vi } from 'vitest';

const { auth, membershipDelete, membershipFindUnique, membershipUpdate, roleDeleteMany, roleCreate, userUpdate, auditCreateMany, transaction, userFindMany, userUpsert } = vi.hoisted(() => ({
  auth: vi.fn(),
  membershipDelete: vi.fn(),
  membershipFindUnique: vi.fn(),
  membershipUpdate: vi.fn(),
  roleDeleteMany: vi.fn(),
  roleCreate: vi.fn(),
  userUpdate: vi.fn(),
  auditCreateMany: vi.fn(),
  transaction: vi.fn(),
  userFindMany: vi.fn(),
  userUpsert: vi.fn(),
}));

vi.mock('@/auth', () => ({ auth }));
vi.mock('@/lib/db/prisma', () => ({
  prisma: {
    user: { findMany: userFindMany, upsert: userUpsert },
    userOrgMembership: { delete: membershipDelete, findUnique: membershipFindUnique },
    $transaction: transaction,
  },
}));

import { DELETE, GET, PATCH, POST } from './route';

const administrator = {
  user: {
    userId: 'afiq-rahman',
    email: 'afiq@arusacademy.org.my',
    organizationId: 'beta-arus-org',
    isAdministrator: true,
  },
};

describe('employee access administration API', () => {
  beforeEach(() => {
    auth.mockReset();
    membershipDelete.mockReset();
    membershipFindUnique.mockReset();
    auditCreateMany.mockReset();
    transaction.mockReset();
    transaction.mockImplementation(async (callback) => callback({
      user: { upsert: userUpsert, update: userUpdate },
      userOrgMembership: { delete: membershipDelete, update: membershipUpdate },
      userOrgRole: { deleteMany: roleDeleteMany, create: roleCreate },
      auditEvent: { createMany: auditCreateMany },
    }));
    userFindMany.mockReset();
    userUpsert.mockReset();
    userUpdate.mockReset();
    membershipUpdate.mockReset();
    roleDeleteMany.mockReset();
    roleCreate.mockReset();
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
          employmentStartDate: null,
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
          employmentStartDate: null,
        }),
      })
    );

    expect(response.status).toBe(400);
  });

  it('records the administrator when creating an employee', async () => {
    auth.mockResolvedValue(administrator);
    userUpsert.mockResolvedValue({ id: 'new-staff' });
    userFindMany.mockResolvedValue([]);
    const response = await POST(new Request('http://localhost/api/v1/administration/employees', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'New Staff', email: 'new@arusacademy.org.my', role: 'staff', active: true, employmentStartDate: '2026-07-01', position: ' Programme Coordinator ', phoneNumber: ' +60 12-345 6789 ' }),
    }));
    expect(response.status).toBe(201);
    expect(auditCreateMany).toHaveBeenCalledWith({ data: [expect.objectContaining({
      event_type: 'administration.employee.created', actor_user_id: 'afiq-rahman',
    })] });
    expect(userUpsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({
        memberships: { create: expect.objectContaining({ employment_start_date: new Date('2026-07-01T00:00:00Z'), position: 'Programme Coordinator', phone_number: '+60 12-345 6789' }) },
      }),
    }));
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

  it('saves and audits employment details and clears an employee phone number', async () => {
    auth.mockResolvedValue(administrator);
    membershipFindUnique.mockResolvedValue({
      id: 'member-one', is_active: true, employment_start_date: null, position: 'Intern', phone_number: '0123456789',
      user: { name: 'New Staff', email: 'new@arusacademy.org.my' },
      roles: [{ role: 'STAFF' }],
    });
    userFindMany.mockResolvedValue([]);
    const response = await PATCH(new Request('http://localhost/api/v1/administration/employees', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'new-staff', name: 'New Staff', email: 'new@arusacademy.org.my', role: 'staff', active: true, employmentStartDate: '2026-07-01', position: 'Programme Coordinator', phoneNumber: '' }),
    }));
    expect(response.status).toBe(200);
    expect(membershipUpdate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ employment_start_date: new Date('2026-07-01T00:00:00Z'), position: 'Programme Coordinator', phone_number: null }),
    }));
    expect(roleDeleteMany).not.toHaveBeenCalled();
    expect(roleCreate).not.toHaveBeenCalled();
    expect(auditCreateMany).toHaveBeenCalledWith({ data: [expect.objectContaining({
      event_type: 'administration.employee.updated',
      payload_json: expect.objectContaining({ changes: [
        { field: 'employmentStartDate', before: null, after: '2026-07-01' },
        { field: 'position', before: 'Intern', after: 'Programme Coordinator' },
        { field: 'phoneNumber', before: '0123456789', after: null },
      ] }),
    })] });
  });

  it('removes organization access while keeping the user record', async () => {
    auth.mockResolvedValue(administrator);
    membershipDelete.mockResolvedValue({ id: 'membership-siti' });
    membershipFindUnique.mockResolvedValue({
      id: 'membership-siti',
      is_active: true,
      user: { name: 'Siti Farhana', email: 'siti@arusacademy.org.my' },
      roles: [{ role: 'FINANCE_ADMIN' }],
    });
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
      where: { id: 'membership-siti' },
    });
    expect(auditCreateMany).toHaveBeenCalledWith({ data: [expect.objectContaining({
      event_type: 'administration.employee.removed',
      actor_user_id: 'afiq-rahman',
    })] });
  });
});
