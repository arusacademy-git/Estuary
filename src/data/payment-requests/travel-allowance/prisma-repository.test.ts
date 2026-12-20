import { beforeEach, describe, expect, it, vi } from 'vitest';

const { findProject, findRequests, findRequest, transaction } = vi.hoisted(() => ({
  findProject: vi.fn(),
  findRequests: vi.fn(),
  findRequest: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock('@/lib/db/prisma', () => ({
  prisma: {
    $transaction: transaction,
    project: { findMany: findProject },
    submission: { findMany: findRequests, findFirst: findRequest },
  },
}));

import {
  createTravelAllowanceInDatabase,
  getTravelAllowanceFromDatabase,
  listManagerTravelAllowanceSummaries,
  listTravelAllowancesFromDatabase,
} from './prisma-repository';
import type { CreateTravelAllowanceInput } from '@/domain/payment-requests/travel-allowance/types';

const viewer = {
  role: 'manager' as const,
  organizationId: 'arus-org',
  userId: 'new-manager',
};

function request(id: string, projectId: string | null, code = 'PROJECT') {
  return {
    id,
    organization_id: viewer.organizationId,
    current_state_code: 'PENDING_DIRECTOR_APPROVAL',
    current_assignee_id: 'director',
    submitted_by_id: 'requester',
    created_at: new Date(),
    updated_at: new Date(),
    total_amount: 10,
    approval_steps: [],
    lines: [{ project_id: projectId, line_number: 1 }],
    transitions: [
      {
        action_code: 'CREATE',
        metadata_json: {
          snapshot: {
            managerApproverId: 'previous-manager',
            lines: [
              {
                projectName: code,
                employeeId: 'employee',
                travelDate: '2026-12-18',
              },
            ],
          },
        },
      },
    ],
  };
}

describe('Travel Allowance requester position', () => {
  const input: CreateTravelAllowanceInput = {
    organizationId: 'arus-org',
    requesterId: 'requester',
    requesterName: 'Requester',
    requesterRole: 'manager',
    requesterPosition: 'Project Manager',
    requestDate: '2026-12-18',
    contact: '0123456789',
    projectDirectorId: 'director',
    currency: 'MYR',
    lines: [{
      id: 'line-1', employeeId: 'employee', employeeName: 'Employee', travelDate: '2026-12-20',
      projectName: 'PROJECT', isOtherProject: false, reason: 'Site visit', meals: ['LUNCH'], specialAllowance: 0,
    }],
    supportingDocuments: [],
  };

  it.each([
    [' Programme Lead ', 'Programme Lead'],
    [null, 'Project Manager'],
  ])('stores the directory position %s with the form position as fallback', async (position, expected) => {
    const findMembership = vi.fn().mockResolvedValue({ position });
    transaction.mockImplementationOnce((run) => run({
      organization: { findUnique: vi.fn().mockResolvedValue({ id: 'arus-org' }) },
      user: { findUnique: vi.fn().mockResolvedValue({ id: 'employee' }) },
      userOrgMembership: { findFirst: findMembership },
      project: { findMany: vi.fn().mockResolvedValue([{
        id: 'managed-project',
        code: 'PROJECT',
        manager_assignments: [{ membership: {
          user_id: 'manager', organization_id: 'arus-org', is_active: true, membership_status: 'ACTIVE',
        } }],
      }]) },
      documentSequence: { upsert: vi.fn().mockResolvedValue({ last_sequence: 1 }) },
      submission: {
        create: vi.fn().mockImplementation(async ({ data }) => ({
          ...request('submitted', 'managed-project'),
          transitions: [data.transitions.create],
        })),
      },
      auditEvent: { create: vi.fn() },
    }));

    expect(await createTravelAllowanceInDatabase(input)).toMatchObject({ requesterPosition: expected });
    expect(findMembership).toHaveBeenCalledWith(expect.objectContaining({
      where: { organization_id: 'arus-org', user_id: 'requester', is_active: true, membership_status: 'ACTIVE' },
    }));
  });
});

describe('Travel Allowance access for a replacement project manager', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    findProject.mockResolvedValue([{ id: 'managed-project', code: 'PROJECT' }]);
  });

  it('lists records linked to the project, including older records saved by project code', async () => {
    findRequests.mockResolvedValue([
      request('assigned', 'managed-project', 'OLD-CODE'),
      request('older', null),
      request('unrelated', 'other-project'),
    ]);

    expect(
      (await listTravelAllowancesFromDatabase(viewer)).map(
        (record) => record.id
      )
    ).toEqual(['assigned', 'older']);
    expect(findProject).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organization_id: viewer.organizationId,
          is_active: true,
          is_archived: false,
          manager_assignments: {
            some: expect.objectContaining({
              is_active: true,
              membership: expect.objectContaining({
                user_id: viewer.userId,
                membership_status: 'ACTIVE',
              }),
            }),
          },
        }),
      })
    );
  });

  it('opens a record by the current assignment without moving it to the approval queue', async () => {
    const existing = request('assigned', 'managed-project');
    findRequest.mockResolvedValue(existing);
    findRequests.mockResolvedValue([existing]);
    expect(
      await getTravelAllowanceFromDatabase('assigned', viewer)
    ).toMatchObject({
      id: 'assigned',
      managerApproverId: 'previous-manager',
    });
    expect(
      await listTravelAllowancesFromDatabase({ ...viewer, approvalOnly: true })
    ).toEqual([]);
    expect(await listManagerTravelAllowanceSummaries(viewer)).toMatchObject([
      {
        id: 'assigned',
        paymentType: 'TRAVEL_ALLOWANCE',
        currentAssigneeId: 'director',
      },
    ]);
  });

  it('denies unrelated records and an ended assignment while retaining a pending legacy review', async () => {
    const existing = request('assigned', 'managed-project');
    findRequest
      .mockResolvedValueOnce(request('unrelated', 'other-project'))
      .mockResolvedValueOnce({ ...existing, organization_id: 'different-org' })
      .mockResolvedValueOnce(existing);
    expect(
      await getTravelAllowanceFromDatabase('unrelated', viewer)
    ).toBeNull();
    expect(await getTravelAllowanceFromDatabase('assigned', viewer)).toBeNull();
    findProject.mockResolvedValue([]);
    expect(await getTravelAllowanceFromDatabase('assigned', viewer)).toBeNull();

    findRequests.mockResolvedValue([
      {
        ...existing,
        current_state_code: 'PENDING_MANAGER_REVIEW',
        current_assignee_id: viewer.userId,
      },
    ]);
    expect(
      await listTravelAllowancesFromDatabase({ ...viewer, approvalOnly: true })
    ).toHaveLength(1);
  });
});
