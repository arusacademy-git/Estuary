import { describe, expect, it } from 'vitest';

import { primaryBetaRole } from './estuary-identity';

describe('primaryBetaRole', () => {
  it('uses project assignments for manager access', () => {
    expect(primaryBetaRole(['STAFF'], true)).toBe('manager');
    expect(primaryBetaRole(['STAFF'], false)).toBe('staff');
  });

  it('gives directors and finance their organization role workspace', () => {
    expect(primaryBetaRole(['STAFF', 'DIRECTOR'], true)).toBe('director');
    expect(primaryBetaRole(['STAFF', 'FINANCE_ADMIN'], true)).toBe('finance');
    expect(primaryBetaRole(['DIRECTOR', 'FINANCE_ADMIN'], true)).toBe(
      'director',
    );
  });
});
