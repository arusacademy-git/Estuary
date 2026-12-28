import { describe, expect, it, vi } from 'vitest';
import type { Prisma } from '@prisma/client';
import { paymentProgrammeManagerIds, programmeManagerIds, requireSameManagerIds, singleProgrammeManagerId } from './programme-managers';

function transaction(rows: Array<{ code: string; managers: string[] }>, active: string[]) {
  return {
    project: { findMany: vi.fn().mockResolvedValue(rows.map((row) => ({
      code: row.code,
      manager_assignments: row.managers.map((user_id) => ({ membership: {
        user_id, organization_id: 'arus-org', is_active: active.includes(user_id), membership_status: 'ACTIVE',
      } })),
    }))) },
  } as unknown as Prisma.TransactionClient;
}

describe('programme Manager resolution', () => {
  it('collects every distinct Manager for a multi-programme request', async () => {
    const tx = transaction([
      { code: 'P-ONE', managers: ['manager-a'] },
      { code: 'P-TWO', managers: ['manager-b'] },
      { code: 'P-THREE', managers: ['manager-a'] },
    ], ['manager-a', 'manager-b']);
    const assigned = await programmeManagerIds(tx, 'arus-org', ['p-one', 'P-TWO', 'P-THREE']);
    expect(assigned).toEqual(['manager-a', 'manager-b']);
    expect(() => requireSameManagerIds(assigned, ['manager-b', 'manager-a'])).not.toThrow();
    expect(() => requireSameManagerIds(assigned, ['manager-a'])).toThrow('assignment changed');
  });

  it('rejects an unassigned programme or inactive Manager', async () => {
    await expect(programmeManagerIds(transaction([{ code: 'P-ONE', managers: [] }], []), 'arus-org', ['P-ONE']))
      .rejects.toThrow('Assign a Manager');
    await expect(programmeManagerIds(transaction([{ code: 'P-ONE', managers: ['manager-a'] }], []), 'arus-org', ['P-ONE']))
      .rejects.toThrow('Assign a Manager');
    await expect(programmeManagerIds(transaction([{ code: 'P-ONE', managers: ['manager-a', 'manager-b'] }], ['manager-a', 'manager-b']), 'arus-org', ['P-ONE']))
      .rejects.toThrow('exactly one');
  });
  it('never falls back to a manager on another project', async () => {
    const tx = transaction([
      { code: 'P-ONE', managers: [] },
      { code: 'P-TWO', managers: ['manager-b'] },
    ], ['manager-b']);
    await expect(programmeManagerIds(tx, 'arus-org', ['P-ONE'], { allowUnassigned: true }))
      .resolves.toEqual([]);
    await expect(singleProgrammeManagerId(tx, 'arus-org', ['P-TWO']))
      .resolves.toBe('manager-b');
    await expect(singleProgrammeManagerId(tx, 'arus-org', ['P-ONE']))
      .rejects.toThrow('P-ONE');
  });
});

describe('payment Project Manager routing', () => {
  const projects = [
    { code: 'OWN', managers: ['requester'] },
    { code: 'UNASSIGNED', managers: [] },
    { code: 'MANAGED', managers: ['manager-a'] },
    { code: 'UNRELATED', managers: ['manager-b'] },
  ];
  const tx = () => transaction(projects, ['requester', 'manager-a', 'manager-b']);

  it('notifies only assigned Managers on the selected projects, once per Manager', async () => {
    await expect(paymentProgrammeManagerIds(tx(), 'arus-org', ['OWN', 'UNASSIGNED', 'MANAGED', 'MANAGED'], {
      requesterId: 'requester',
      approvalRequired: false,
    })).resolves.toEqual(['requester', 'manager-a']);
  });

  it.each([
    ['UNASSIGNED', 'Assign a Manager'],
    ['OWN', 'cannot approve their own payment'],
  ])('requires an eligible assignment on %s when Manager approval is enabled', async (code, error) => {
    await expect(paymentProgrammeManagerIds(tx(), 'arus-org', ['MANAGED', code], {
      requesterId: 'requester',
      approvalRequired: true,
    })).rejects.toThrow(error);
  });
});
