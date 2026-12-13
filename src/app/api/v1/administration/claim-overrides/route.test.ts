import { beforeEach, describe, expect, it, vi } from 'vitest';

const { auth, findMany, findUnique, findUniqueOrThrow, update, auditCreateMany, transaction } = vi.hoisted(() => ({
  auth: vi.fn(), findMany: vi.fn(), findUnique: vi.fn(), findUniqueOrThrow: vi.fn(),
  update: vi.fn(), auditCreateMany: vi.fn(), transaction: vi.fn(),
}));

vi.mock('@/auth', () => ({ auth }));
vi.mock('@/lib/db/prisma', () => ({ prisma: {
  userOrgMembership: { findMany }, $transaction: transaction,
} }));

import { GET, PUT } from './route';

const actor = { userId: 'admin-1', organizationId: 'org-1', isAdministrator: true };
const request = (userId: string, override: object) => new Request('http://localhost/api/v1/administration/claim-overrides', {
  method: 'PUT', body: JSON.stringify({ userId, override }),
});

describe('employee Claim entitlement overrides', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.mockResolvedValue({ user: actor });
    findMany.mockResolvedValue([]);
    findUnique.mockResolvedValue({ id: 'membership-1' });
    findUniqueOrThrow.mockResolvedValue({
      claim_policy_override: null,
      user: { name: 'Siti', email: 'siti@arusacademy.org.my' },
    });
    transaction.mockImplementation((callback) => callback({
      userOrgMembership: { findUnique, findUniqueOrThrow, update },
      $queryRaw: vi.fn(),
      auditEvent: { createMany: auditCreateMany },
    }));
  });

  it('limits a staff member to their own override', async () => {
    auth.mockResolvedValue({ user: { ...actor, userId: 'staff-1', isAdministrator: false } });
    await GET();
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ organization_id: 'org-1', user_id: 'staff-1' }),
    }));
    expect((await PUT(request('staff-1', { medicalAnnualLimit: 900 }))).status).toBe(403);
  });

  it('returns only saved employee exceptions to an administrator', async () => {
    findMany.mockResolvedValue([
      { user_id: 'staff-1', claim_policy_override: { medicalAnnualLimit: 900 } },
      { user_id: 'staff-2', claim_policy_override: null },
    ]);
    const response = await GET();
    expect(response.status).toBe(200);
    expect((await response.json()).data).toEqual({ 'staff-1': { medicalAnnualLimit: 900 } });
  });

  it('saves and audits a valid employee exception', async () => {
    const response = await PUT(request('staff-1', { medicalAnnualLimit: 900 }));
    expect(response.status).toBe(200);
    expect(findUnique).toHaveBeenCalledWith(expect.objectContaining({
      where: { user_id_organization_id: { user_id: 'staff-1', organization_id: 'org-1' } },
    }));
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      data: { claim_policy_override: { medicalAnnualLimit: 900 } },
    }));
    expect(auditCreateMany).toHaveBeenCalledWith({ data: [expect.objectContaining({
      event_type: 'administration.claim_override.updated', actor_user_id: 'admin-1',
      payload_json: expect.objectContaining({ changes: expect.arrayContaining([
        { field: 'medicalAnnualLimit', before: null, after: 900 },
      ]) }),
    })] });
  });

  it('rejects invalid values and unknown employees', async () => {
    expect((await PUT(request('staff-1', { medicalAnnualLimit: -1 }))).status).toBe(400);
    findUnique.mockResolvedValueOnce(null);
    expect((await PUT(request('missing', { medicalAnnualLimit: 900 }))).status).toBe(404);
    expect(update).not.toHaveBeenCalled();
  });

  it('clears an exception and records the removed value', async () => {
    findUniqueOrThrow.mockResolvedValue({
      claim_policy_override: { medicalAnnualLimit: 900 },
      user: { name: 'Siti', email: 'siti@arusacademy.org.my' },
    });
    const response = await PUT(request('staff-1', {}));
    expect(response.status).toBe(200);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      data: { claim_policy_override: expect.anything() },
    }));
    expect(auditCreateMany).toHaveBeenCalledWith({ data: [expect.objectContaining({
      payload_json: expect.objectContaining({ changes: expect.arrayContaining([
        { field: 'medicalAnnualLimit', before: 900, after: null },
      ]) }),
    })] });
  });
});
