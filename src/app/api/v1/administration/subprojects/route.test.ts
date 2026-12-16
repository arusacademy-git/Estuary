import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { auth, transaction, project, subproject, writeAudit } = vi.hoisted(
  () => ({
    auth: vi.fn(),
    transaction: vi.fn(),
    project: { findMany: vi.fn(), findFirst: vi.fn(), upsert: vi.fn() },
    subproject: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    writeAudit: vi.fn(),
  })
);

vi.mock('@/auth', () => ({ auth }));
vi.mock('@/lib/db/prisma', () => ({
  prisma: { project, subproject, $transaction: transaction },
}));

import { DELETE, GET, PATCH, POST } from './route';

const actor = {
  isAdministrator: true,
  organizationId: 'beta-arus-org',
  userId: 'admin-1',
};
const parent = {
  id: 'project-1',
  code: 'N-AOC-UNDP',
  name: 'UNDP programme',
  is_archived: false,
};
const row = {
  id: 'subproject-1',
  project_id: parent.id,
  project: parent,
  suffix: 'C1',
  name: 'Cohort 1',
  is_active: true,
};
const input = {
  projectId: parent.id,
  suffix: 'c1',
  name: 'Cohort 1',
  active: true,
};

function request(method: string, body: object) {
  return new Request('http://localhost/api/v1/administration/subprojects', {
    method,
    body: JSON.stringify(body),
  });
}

describe('Administration subprojects', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    auth.mockResolvedValue({ user: actor });
    transaction.mockImplementation((callback) =>
      callback({
        project,
        subproject,
        auditEvent: { createMany: writeAudit },
      })
    );
  });

  it('requires Administrator access for reads and writes', async () => {
    auth.mockResolvedValue({ user: { ...actor, isAdministrator: false } });
    expect((await GET()).status).toBe(403);
    expect((await POST(request('POST', input))).status).toBe(403);
    expect(
      (await PATCH(request('PATCH', { ...input, id: row.id }))).status
    ).toBe(403);
    expect((await DELETE(request('DELETE', { id: row.id }))).status).toBe(403);
    expect(transaction).not.toHaveBeenCalled();
  });

  it('uses the current project name and code on read', async () => {
    const renamed = { ...parent, code: 'N-NEW', name: 'New project name' };
    project.findMany.mockResolvedValue([renamed]);
    subproject.findMany.mockResolvedValue([{ ...row, project: renamed }]);

    const response = await GET();
    expect((await response.json()).data.subprojects).toEqual([
      expect.objectContaining({ code: 'N-NEW-C1', project: renamed }),
    ]);
    expect(subproject.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { project: { organization_id: actor.organizationId } },
      })
    );
  });

  it('links and audits a subproject for a project from the default directory', async () => {
    project.findFirst.mockResolvedValue(null);
    project.upsert.mockResolvedValue(parent);
    subproject.create.mockResolvedValue(row);
    const response = await POST(
      request('POST', { ...input, projectId: 'programme-N-AOC-UNDP' })
    );

    expect(response.status).toBe(201);
    expect((await response.json()).data.code).toBe('N-AOC-UNDP-C1');
    expect(project.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          organization_id_code: {
            organization_id: actor.organizationId,
            code: parent.code,
          },
        },
        update: {},
      })
    );
    expect(subproject.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          project_id: parent.id,
          suffix: 'C1',
          name: 'Cohort 1',
          is_active: true,
        },
      })
    );
    expect(writeAudit).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          event_type: 'administration.subproject.created',
          actor_user_id: actor.userId,
        }),
      ],
    });
  });

  it('rejects unavailable parents and reports duplicate subproject codes', async () => {
    project.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...parent, is_archived: true })
      .mockResolvedValueOnce(parent);
    subproject.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Duplicate subproject code', {
        code: 'P2002',
        clientVersion: 'test',
      })
    );

    expect((await POST(request('POST', input))).status).toBe(400);
    expect(project.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: parent.id, organization_id: actor.organizationId },
      })
    );
    expect((await POST(request('POST', input))).status).toBe(400);
    expect((await POST(request('POST', input))).status).toBe(409);
    expect(subproject.create).toHaveBeenCalledTimes(1);
  });

  it('uses organization scope for updates and deletion, and audits both', async () => {
    subproject.findFirst.mockResolvedValueOnce(null).mockResolvedValue(row);
    subproject.update.mockResolvedValue({ ...row, is_active: false });
    expect((await DELETE(request('DELETE', { id: 'other-org' }))).status).toBe(
      404
    );
    expect(subproject.delete).not.toHaveBeenCalled();

    const update = await PATCH(
      request('PATCH', { ...input, id: row.id, active: false })
    );
    expect((await update.json()).data.active).toBe(false);
    expect(subproject.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: row.id,
          project: { organization_id: actor.organizationId },
        },
      })
    );
    expect((await DELETE(request('DELETE', { id: row.id }))).status).toBe(204);
    expect(
      writeAudit.mock.calls.map(([arg]) => arg.data[0].event_type)
    ).toEqual([
      'administration.subproject.updated',
      'administration.subproject.deleted',
    ]);
  });
});
