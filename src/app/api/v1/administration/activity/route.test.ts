import { beforeEach, describe, expect, it, vi } from 'vitest';

const { auth, findMany } = vi.hoisted(() => ({ auth: vi.fn(), findMany: vi.fn() }));
vi.mock('@/auth', () => ({ auth }));
vi.mock('@/lib/db/prisma', () => ({ prisma: { auditEvent: { findMany } } }));

import { GET } from './route';

describe('Administrator activity', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('hides the log from non-admin accounts', async () => {
    auth.mockResolvedValue({ user: { userId: 'staff-1', organizationId: 'org-1', isAdministrator: false } });
    const response = await GET(new Request('http://localhost/api/v1/administration/activity'));
    expect(response.status).toBe(403);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('scopes events to the administrator’s organization', async () => {
    auth.mockResolvedValue({ user: { userId: 'admin-1', organizationId: 'org-1', isAdministrator: true } });
    findMany.mockResolvedValue([{ id: 'event-1', event_type: 'administration.employee.updated', created_at: new Date('2026-12-11T08:00:00Z'), actor: { name: 'Admin One', email: 'admin@arusacademy.org.my' }, payload_json: { subject: 'Employee', changes: [] } }]);
    const response = await GET(new Request('http://localhost/api/v1/administration/activity?page=1'));
    expect(response.status).toBe(200);
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { organization_id: 'org-1', event_type: { startsWith: 'administration.' } },
    }));
    expect((await response.json()).data.items[0].admin).toBe('Admin One');
  });
});
