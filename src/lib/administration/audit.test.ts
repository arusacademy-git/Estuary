import { describe, expect, it } from 'vitest';

import { adminAuditRow, changedFields } from './audit';
import type { EstuarySessionUser } from '@/lib/auth/types';

describe('Administrator audit entries', () => {
  it('records only changed fields', () => {
    expect(changedFields(
      { name: 'Old', active: true },
      { name: 'New', active: true },
    )).toEqual([{ field: 'name', before: 'Old', after: 'New' }]);
  });

  it('attributes a Developer test action to the real signed-in account', () => {
    const actor = {
      userId: 'estuary-developer-admin', organizationId: 'org-1',
      developer: { signedInUserId: 'estuary-developer', signedInEmail: 'estuarydev@arusacademy.org.my', persona: 'admin' },
    } as EstuarySessionUser;
    const row = adminAuditRow({ actor, action: 'programme.updated', subjectId: 'project-1', subject: 'Project', changes: [] });
    expect(row.actor_user_id).toBe('estuary-developer');
    expect(row.payload_json).toMatchObject({ actingAs: 'admin' });
  });
});
