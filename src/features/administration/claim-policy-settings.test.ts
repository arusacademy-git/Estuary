import { describe, expect, it } from 'vitest';

import { claimLimit, claimPolicyContext } from '@/domain/payment-requests/claims/policy';
import { defaultClaimPolicy, parseClaimPolicy, parseClaimPolicyOverride } from './claim-policy-settings';

describe('shared Claim entitlement rules', () => {
  it('uses defaults for an organization without a saved policy', () => {
    expect(parseClaimPolicy(null)).toEqual(defaultClaimPolicy());
  });

  it('applies the saved annual and per-claim limits', () => {
    const policy = parseClaimPolicy({
      medicalAnnualLimit: 1200,
      pdAnnualLimit: 600,
      internetCommuteLimit: 90,
      techStandardLimit: 650,
      techExtendedLimit: 1200,
    });
    const context = claimPolicyContext([], 'staff-1', '2026-10-01', '2026-07-01', policy);
    expect(context.medicalAnnualEntitlement).toBe(600);
    expect(context.pdAnnualEntitlement).toBe(300);
    expect(claimLimit({ claimType: 'INTERNET_COMMUTE', techExtended: false }, context)).toBe(90);
    expect(claimLimit({ claimType: 'TECH', techExtended: false }, context)).toBe(650);
    expect(claimLimit({ claimType: 'TECH', techExtended: true }, context)).toBe(1200);
  });

  it('rejects negative entitlement values', () => {
    expect(() => parseClaimPolicy({ medicalAnnualLimit: -1 })).toThrow();
  });

  it('uses full entitlement when employment start date is unknown', () => {
    const policy = parseClaimPolicy({ medicalAnnualLimit: 1200, pdAnnualLimit: 600 });
    const context = claimPolicyContext([], 'staff-1', '2026-10-01', undefined, policy);
    expect(context.medicalAnnualEntitlement).toBe(1200);
    expect(context.pdAnnualEntitlement).toBe(600);
  });

  it('does not grant annual entitlement before employment begins', () => {
    const policy = parseClaimPolicy({ medicalAnnualLimit: 1200 });
    const context = claimPolicyContext([], 'staff-1', '2026-06-30', '2026-07-01', policy);
    expect(context.medicalAnnualEntitlement).toBe(0);
  });

  it('applies a personal annual limit before proration and inherits other limits', () => {
    const organization = parseClaimPolicy({ medicalAnnualLimit: 1200, pdAnnualLimit: 600 });
    const override = parseClaimPolicyOverride({ medicalAnnualLimit: 900 });
    const context = claimPolicyContext([], 'staff-1', '2026-10-01', '2026-07-01',
      parseClaimPolicy({ ...organization, ...override }));
    expect(context.medicalAnnualEntitlement).toBe(450);
    expect(context.pdAnnualEntitlement).toBe(300);
  });
});
