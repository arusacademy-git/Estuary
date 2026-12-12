import { beforeEach, describe, expect, it, vi } from 'vitest';

const { auth, replace } = vi.hoisted(() => ({ auth: vi.fn(), replace: vi.fn() }));
vi.mock('@/auth', () => ({ auth }));
vi.mock('@/data/projects/prisma-project-budget-repository', () => ({
  listProjectBudgetsFromDatabase: vi.fn(),
  replaceProjectBudgetsInDatabase: replace,
}));

import { PUT } from './route';

const input = {
  organizationId: 'org-1', actorId: 'admin-1', year: 2026,
  budgets: [{ projectId: 'project-1', amount: '100.00' }],
};

function request(body = input) {
  return new Request('http://localhost/api/v1/project-budgets', {
    method: 'PUT', body: JSON.stringify(body),
  });
}

describe('project budget administration', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('rejects a caller-supplied administrator ID that is not the signed-in actor', async () => {
    auth.mockResolvedValue({ user: { userId: 'other-user', organizationId: 'org-1', isAdministrator: true } });
    expect((await PUT(request())).status).toBe(403);
    expect(replace).not.toHaveBeenCalled();
  });

  it('passes the signed-in administrator to the audited write', async () => {
    const actor = { userId: 'admin-1', organizationId: 'org-1', isAdministrator: true };
    auth.mockResolvedValue({ user: actor });
    replace.mockResolvedValue({ year: 2026, budgets: [] });
    expect((await PUT(request())).status).toBe(200);
    expect(replace).toHaveBeenCalledWith(expect.objectContaining({ actorId: 'admin-1' }), actor);
  });
});
