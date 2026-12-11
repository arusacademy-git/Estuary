import { describe, expect, it } from 'vitest';

import { availableBetaAccounts, betaAccounts } from './beta-accounts';

describe('developer test account choices', () => {
  it('keeps test approvers out of regular users’ choices', () => {
    expect(availableBetaAccounts(betaAccounts[0])).toEqual(betaAccounts);
    expect(availableBetaAccounts(betaAccounts[0]).some((account) =>
      account.id === 'estuary-developer-director')).toBe(false);
  });

  it('offers distinct test actors to the developer', () => {
    const developer = {
      ...betaAccounts[0],
      developer: {
        signedInUserId: 'estuary-developer',
        signedInEmail: 'estuarydev@arusacademy.org.my',
        persona: 'staff' as const,
      },
    };
    const accounts = availableBetaAccounts(developer);
    expect(accounts.find((account) => account.id === 'estuary-developer-director')?.role)
      .toBe('director');
    expect(accounts.find((account) => account.id === 'estuary-developer-manager')?.role)
      .toBe('manager');
  });
});
