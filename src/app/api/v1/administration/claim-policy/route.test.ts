import { beforeEach, describe, expect, it, vi } from 'vitest';

const { auth, transaction, organizationFindUnique, organizationFindUniqueOrThrow, organizationUpdate, auditCreateMany } = vi.hoisted(() => ({
  auth: vi.fn(), transaction: vi.fn(), organizationFindUnique: vi.fn(),
  organizationFindUniqueOrThrow: vi.fn(), organizationUpdate: vi.fn(), auditCreateMany: vi.fn(),
}));

vi.mock('@/auth', () => ({ auth }));
vi.mock('@/lib/db/prisma', () => ({ prisma: {
  organization: { findUnique: organizationFindUnique },
  $transaction: transaction,
} }));

import { defaultClaimPolicy } from '@/features/administration/claim-policy-settings';
import { GET, PUT } from './route';

const actor = { userId: 'admin-1', organizationId: 'org-1', isAdministrator: true };

describe('shared Claim entitlements', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.mockResolvedValue({ user: actor });
    organizationFindUnique.mockResolvedValue({ claim_policy: null });
    organizationFindUniqueOrThrow.mockResolvedValue({ claim_policy: null });
    transaction.mockImplementation(async (callback) => callback({
      $queryRaw: vi.fn(),
      organization: { findUniqueOrThrow: organizationFindUniqueOrThrow, update: organizationUpdate },
      auditEvent: { createMany: auditCreateMany },
    }));
  });

  it('lets a signed-in staff member read the shared defaults', async () => {
    auth.mockResolvedValueOnce({ user: { ...actor, isAdministrator: false } });
    const response = await GET();
    expect(response.status).toBe(200);
    expect((await response.json()).data.medicalAnnualLimit).toBe(defaultClaimPolicy().medicalAnnualLimit);
  });

  it('rejects a non-admin update', async () => {
    auth.mockResolvedValueOnce({ user: { ...actor, isAdministrator: false } });
    const response = await PUT(new Request('http://localhost/api/v1/administration/claim-policy', {
      method: 'PUT', body: JSON.stringify(defaultClaimPolicy()),
    }));
    expect(response.status).toBe(403);
    expect(transaction).not.toHaveBeenCalled();
  });

  it('saves a changed limit and its actor in one transaction', async () => {
    const response = await PUT(new Request('http://localhost/api/v1/administration/claim-policy', {
      method: 'PUT', body: JSON.stringify({ ...defaultClaimPolicy(), medicalAnnualLimit: 750 }),
    }));
    expect(response.status).toBe(200);
    expect(organizationUpdate).toHaveBeenCalledWith(expect.objectContaining({
      data: { claim_policy: expect.objectContaining({ medicalAnnualLimit: 750 }) },
    }));
    expect(auditCreateMany).toHaveBeenCalledWith({ data: [expect.objectContaining({
      event_type: 'administration.claim_policy.updated',
      actor_user_id: 'admin-1',
      payload_json: expect.objectContaining({ changes: [expect.objectContaining({
        field: 'medicalAnnualLimit', before: 500, after: 750,
      })] }),
    })] });
  });
});
