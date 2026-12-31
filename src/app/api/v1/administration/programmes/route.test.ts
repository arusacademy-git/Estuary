import { beforeEach, describe, expect, it, vi } from 'vitest';

const { auth, findMany, findMemberships, transaction, assignManager, endAssignments } =
  vi.hoisted(() => ({
    auth: vi.fn(),
    findMany: vi.fn(),
    findMemberships: vi.fn(),
    transaction: vi.fn(),
    assignManager: vi.fn(),
    endAssignments: vi.fn(),
  }));
vi.mock('@/lib/db/prisma', () => ({
  prisma: {
    project: { findMany },
    user: { findMany: vi.fn().mockResolvedValue([]) },
    userOrgMembership: { findMany: findMemberships },
    $transaction: transaction,
  },
}));
vi.mock('@/auth', () => ({ auth }));

import { GET, PUT } from './route';

describe('programme Settings API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.mockResolvedValue(null);
    findMany.mockReset();
    findMemberships.mockReset();
    transaction.mockImplementation((run) =>
      run({
        project: { createMany: vi.fn(), updateMany: vi.fn(), update: vi.fn() },
        projectManagerAssignment: {
          updateMany: endAssignments,
          upsert: assignManager,
        },
        auditEvent: { createMany: vi.fn() },
      })
    );
  });

  it('reads the project assignment and keeps archived codes out of Settings', async () => {
    findMany.mockResolvedValue([
      {
        id: 'project-1',
        code: 'N-AOC-UNDP',
        name: 'AOC',
        is_active: true,
        is_archived: false,
        manager_assignments: [
          {
            effective_from: new Date(0),
            effective_until: null,
            membership: {
              user_id: 'nadia-hassan',
              organization_id: 'beta-arus-org',
              is_active: true,
              membership_status: 'ACTIVE',
              user: { name: 'Nadia Hassan' },
            },
          },
        ],
      },
      {
        id: 'project-2',
        code: 'O-BD-ARUS',
        name: 'Deleted',
        is_active: false,
        is_archived: true,
        manager_assignments: [],
      },
    ]);
    const response = await GET(new Request('http://localhost/api/v1/administration/programmes?routing=1'));
    const body = (await response.json()) as {
      data: Array<{ code: string; managerId: string }>;
    };
    expect(body.data.find((item) => item.code === 'N-AOC-UNDP')).toMatchObject({
      managerId: 'nadia-hassan',
    });
    expect(body.data.some((item) => item.code === 'O-BD-ARUS')).toBe(false);
  });

  it('rejects programme edits from a non-administrator account', async () => {
    const response = await PUT(
      new Request('http://localhost/api/v1/administration/programmes', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorId: 'afiq-rahman',
          programmes: [
            {
              id: 'one',
              code: 'P-ONE',
              name: 'One',
              managerId: 'nadia-hassan',
              active: true,
            },
          ],
        }),
      })
    );
    expect(response.status).toBe(403);
    expect(findMany).not.toHaveBeenCalled();
  });
  it('saves a manager change even when an unrelated project has an old assignment', async () => {
    auth.mockResolvedValue({
      user: {
        userId: 'admin',
        isAdministrator: true,
        organizationId: 'beta-arus-org',
      },
    });
    const project = (id: string, code: string, managerId: string) => ({
      id,
      code,
      name: code,
      is_active: true,
      is_archived: false,
      manager_assignments: [
        {
          membership: { user_id: managerId, user: { name: managerId } },
        },
      ],
    });
    findMany
      .mockResolvedValueOnce([
        project('one', 'PROJECT-ONE', 'old-manager'),
        project('two', 'PROJECT-TWO', 'inactive-manager'),
      ])
      .mockResolvedValueOnce([
        project('one', 'PROJECT-ONE', 'new-manager'),
        project('two', 'PROJECT-TWO', 'inactive-manager'),
      ]);
    findMemberships.mockResolvedValue([
      { id: 'new-member', user_id: 'new-manager' },
    ]);
    const response = await PUT(
      new Request('http://localhost/api/v1/administration/programmes', {
        method: 'PUT',
        body: JSON.stringify({
          programmes: [
            {
              id: 'one',
              code: 'PROJECT-ONE',
              name: 'PROJECT-ONE',
              managerId: 'new-manager',
              active: true,
            },
            {
              id: 'two',
              code: 'PROJECT-TWO',
              name: 'PROJECT-TWO',
              managerId: 'inactive-manager',
              active: true,
            },
          ],
        }),
      })
    );

    expect(response.status).toBe(200);
    expect(findMemberships).toHaveBeenCalledWith(
      {
        where: {
          organization_id: 'beta-arus-org',
          user_id: { in: ['new-manager'] },
          is_active: true,
          membership_status: 'ACTIVE',
        },
        select: { id: true, user_id: true },
      }
    );
    expect(assignManager).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        create: { project_id: 'one', membership_id: 'new-member' },
      })
    );
  });

  it('clears only the selected project when its saved Manager is no longer eligible', async () => {
    auth.mockResolvedValue({
      user: { userId: 'admin', isAdministrator: true, organizationId: 'beta-arus-org' },
    });
    const project = {
      id: 'project-to-clear',
      code: 'PROJECT-A',
      name: 'Project A',
      is_active: true,
      is_archived: false,
      manager_assignments: [{
        membership: { user_id: 'old-manager', user: { name: 'Old Manager' } },
      }],
    };
    const other = { ...project, id: 'other-project', code: 'PROJECT-B', name: 'Project B' };
    findMany.mockResolvedValueOnce([project, other]).mockResolvedValueOnce([
      { ...project, manager_assignments: [] },
      other,
    ]);

    const response = await PUT(new Request('http://localhost/api/v1/administration/programmes', {
      method: 'PUT',
      body: JSON.stringify({
        programmes: [
          { id: project.id, code: project.code, name: project.name, managerId: '', active: true },
          { id: other.id, code: other.code, name: other.name, managerId: 'old-manager', active: true },
        ],
      }),
    }));

    expect(response.status).toBe(200);
    expect(endAssignments).toHaveBeenCalledExactlyOnceWith({
      where: { project_id: { in: [project.id] }, is_active: true },
      data: { is_active: false, effective_until: expect.any(Date) },
    });
    expect(findMemberships).not.toHaveBeenCalled();
    expect(assignManager).not.toHaveBeenCalled();
  });
});
