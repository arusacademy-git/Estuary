import { describe, expect, it } from 'vitest';

import {
  claimLimit,
  claimPolicyContext,
  normalizeTechAllowance,
  proratedAnnualEntitlement,
  requiresTechManagerApproval,
  normalizeClaimInput,
  validateClaimInput,
} from './policy';
import type { ClaimLine, ClaimType, CreateClaimInput } from './types';

import { validateClaimLine, validateClaimRequest } from "./validation";

function line(amount: number): ClaimLine {
  return {
    id: 'line-1',
    expenseDate: '2026-10-15',
    supplier: 'Technology supplier',
    details: 'Work equipment',
    receiptLink: 'https://example.com/receipt.pdf',
    receiptFileName: '',
    receiptMimeType: '',
    receiptFileSize: 0,
    accountType: '906-000 STAFF BENEFITS',
    division: 'O-MANAGEMENT-ARUS',
    amount,
    from: '',
    to: '',
    kilometers: 0,
  };
}

describe('Claim account codes', () => {
  it.each<ClaimType>(['EXPENSE', 'MILEAGE'])(
    'requires an account code on %s entries',
    (claimType) => {
      const input = techClaim(50);
      input.claimType = claimType;
      input.lines[0] = {
        ...input.lines[0],
        division: 'O-MANAGEMENT-ARUS',
        from: 'Office',
        to: 'Project site',
        kilometers: 10,
        accountType: '',
      };

      expect(validateClaimInput(input, { medicalUsedThisYear: 0 })).toBe(
        'Choose an account code for every claim entry.',
      );
      input.lines[0].accountType = '906-000 STAFF BENEFITS';
      expect(validateClaimInput(input, { medicalUsedThisYear: 0 })).toBe('');
    },
  );

  it('requires a choice on Internet/Commute entries with no recognized account code', () => {
    const input = normalizeClaimInput({ ...techClaim(50), claimType: 'INTERNET_COMMUTE' });
    expect(validateClaimInput(input, { medicalUsedThisYear: 0 })).toBe(
      'Choose Internet or Commute for every claim entry.',
    );
  });

  it('recovers Commute from its account code in a draft without a saved category', () => {
    const input = techClaim(50);
    input.lines[0].accountType = '907-006';
    expect(normalizeClaimInput({ ...input, claimType: 'INTERNET_COMMUTE' }).lines[0]).toMatchObject({
      accountType: '907-006 COMMUTE CLAIM',
      internetCommuteKind: 'COMMUTE',
    });
  });
});

describe('Claim project routing', () => {
  it.each<ClaimType>(['EXPENSE', 'MILEAGE'])(
    'requires a project and permits an unassigned Manager for %s',
    (claimType) => {
      const input = { ...techClaim(50), claimType };
      expect(normalizeClaimInput(input)).toEqual(input);
      const division = input.lines[0].division;
      if (claimType === 'MILEAGE') {
        Object.assign(input.lines[0], { from: 'Office', to: 'Project site', kilometers: 10 });
      }
      input.lines[0].division = '';
      expect(validateClaimInput(input, { medicalUsedThisYear: 0 })).toContain('Choose a Project Name');
      input.managerApproverId = undefined;
      input.lines[0].division = division;
      expect(validateClaimInput(input, { medicalUsedThisYear: 0 })).toBe('');
    },
  );

  it.each([
    ['INTERNET_COMMUTE', '907-001 STAFF WELFARE - INTERNET'],
    ['MEDICAL', '907-003 STAFF WELFARE - MEDICAL'],
    ['PD', '907-004 STAFF WELFARE - PD'],
    ['TECH', '907-002 STAFF WELFARE - TECH'],
  ] as const)(
    'accepts %s without a Manager, Project or Subproject',
    (claimType, accountType) => {
      const input = { ...techClaim(50), claimType, managerApproverIds: ['legacy-manager'] };
      input.lines[0].projectSubCode = 'A1';
      input.lines[0].internetCommuteKind = 'INTERNET';
      const normalized = normalizeClaimInput(input);
      const context = { medicalUsedThisYear: 0 };
      expect(normalized.managerApproverId).toBeUndefined();
      expect(normalized.managerApproverIds).toBeUndefined();
      expect(normalized.lines[0]).toMatchObject({
        division: '',
        projectSubCode: undefined,
        accountType,
        receiptLink: input.lines[0].receiptLink,
      });
      expect(validateClaimInput(normalized, context)).toBe('');
      expect(validateClaimLine(claimType, normalized.lines[0], false).division).toBeUndefined();
      expect(validateClaimLine(claimType, normalized.lines[0], false).projectSubCode).toBeUndefined();
      const errors = validateClaimRequest({
        ...normalized,
        context,
        contact: normalized.requesterContact,
        managerId: '',
        directorId: normalized.directorApproverId,
        confirmed: true,
      });
      expect(errors.managerId).toBeUndefined();
      expect(errors.directorId).toBeUndefined();
      expect(validateClaimInput({ ...normalized, directorApproverId: undefined }, context)).toContain('Choose the Director');
    },
  );
});

function techClaim(amount: number): CreateClaimInput {
  return {
    organizationId: 'org-1',
    requesterId: 'staff-1',
    requesterName: 'Staff User',
    requesterPosition: 'Staff',
    requesterRole: 'staff',
    managerApproverId: 'manager-1',
    directorApproverId: 'director-1',
    requesterContact: 'staff@example.com',
    claimDate: '2026-10-15',
    claimType: 'TECH',
    techExtended: false,
    lines: [line(amount)],
  };
}

describe('Tech Claim policy', () => {
  it('keeps a claim up to RM500 on the standard allowance', () => {
    const input = normalizeTechAllowance(techClaim(500));

    expect(input.techExtended).toBe(false);
    expect(requiresTechManagerApproval(input)).toBe(false);
    expect(validateClaimInput(input, { medicalUsedThisYear: 0 })).toBe('');
  });

  it('automatically uses the extended allowance without a separate Tech approval gate', () => {
    const input = normalizeTechAllowance(techClaim(800));

    expect(input.techExtended).toBe(true);
    expect(requiresTechManagerApproval(input)).toBe(false);
    expect(validateClaimInput(input, { medicalUsedThisYear: 0 })).toBe('');
  });

  it('rejects a Tech Claim above the RM1,000 policy ceiling', () => {
    const input = normalizeTechAllowance(techClaim(1_500));

    expect(validateClaimInput(input, { medicalUsedThisYear: 0 })).toBe(
      'This claim exceeds the RM1000.00 extended limit.',
    );
  });

  it('applies the three-year lock to an extended Tech Claim', () => {
    const input = normalizeTechAllowance(techClaim(700));

    expect(validateClaimInput(input, {
      medicalUsedThisYear: 0,
      techExtendedLockedUntil: '2028-10-15',
    })).toContain('Tech claims are unavailable until');
  });
});

describe('Claim purchase-date policy', () => {
  it('allows non-Internet claims through day 30 and rejects day 31', () => {
    const input = techClaim(100);
    input.lines[0].expenseDate = '2026-09-14';
    expect(validateClaimInput(input, { medicalUsedThisYear: 0 })).toBe('Claims must be submitted within 30 days of the purchase date.');
    input.lines[0].expenseDate = '2026-09-15';
    expect(validateClaimInput(input, { medicalUsedThisYear: 0 })).toBe('');
  });

  it('requires Internet / Commute claims in the same calendar month', () => {
    const input = techClaim(70);
    input.claimType = 'INTERNET_COMMUTE';
    input.lines[0].expenseDate = '2026-09-30';
    expect(validateClaimInput(input, { medicalUsedThisYear: 0 })).toBe('Internet / Commute claims must be submitted within the same calendar month as the bill or commute expense.');
    input.lines[0].expenseDate = '2026-10-01';
    expect(validateClaimInput(input, { medicalUsedThisYear: 0 })).toBe('');
  });
});

describe('Annual Medical and PD entitlements', () => {
  it('prorates RM500 from the employee joining month', () => {
    expect(proratedAnnualEntitlement(500, '2026-07-15', '2026-10-19')).toBe(250);
    expect(proratedAnnualEntitlement(500, '2025-12-01', '2026-10-19')).toBe(500);
  });

  it('deducts submitted Medical and PD claims from separate annual balances', () => {
    const medical = { ...techClaim(100), claimType: 'MEDICAL' as const };
    const pd = { ...techClaim(75), claimType: 'PD' as const };
    const records = [medical, pd].map((input, index) => ({
      ...input,
      id: `claim-${index}`,
      claimNumber: `CL26-10-0${index + 1}`,
      requestType: 'CLAIM_REQUEST' as const,
      status: 'CLAIM_SUBMITTED' as const,
      totalAmount: input.lines[0].amount,
      createdAt: '2026-10-19T00:00:00.000Z',
      updatedAt: '2026-10-19T00:00:00.000Z',
    }));
    const context = claimPolicyContext(records, 'staff-1', '2026-10-19', '2026-07-01');
    expect(context.medicalAnnualEntitlement).toBe(250);
    expect(context.pdAnnualEntitlement).toBe(250);
    expect(claimLimit({ claimType: 'MEDICAL', techExtended: false }, context)).toBe(150);
    expect(claimLimit({ claimType: 'PD', techExtended: false }, context)).toBe(175);
  });
});
