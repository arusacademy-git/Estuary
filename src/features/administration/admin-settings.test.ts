import { describe, expect, it } from 'vitest';

import { getBetaAccount } from '@/lib/auth/beta-accounts';
import {
  assignedProgrammeManagers,
  activeProgrammeOptions,
  createDefaultAdminSettings,
  effectiveClaimPolicy,
  isProjectManagerAccount,
  managedProgrammesFor,
  projectManagerFor,
  travelProjectCodesFor,
} from './admin-settings';

describe('project-scoped manager settings', () => {
  it('offers newly added active programmes and hides inactive ones', () => {
    const settings = createDefaultAdminSettings();
    settings.programmes = [
      { id: 'new', code: 'O-MEDICAL-CLAIM', name: 'Medical Claim', managerId: 'amir-iskandar', active: true },
      { id: 'old', code: 'OLD-PROGRAMME', name: 'Old Programme', managerId: '', active: false },
    ];

    expect(activeProgrammeOptions(settings)).toEqual([
      { value: 'O-MEDICAL-CLAIM', label: 'O-MEDICAL-CLAIM — Medical Claim' },
    ]);
  });

  it('keeps a project manager as Staff at organization level', () => {
    const nadia = getBetaAccount('nadia-hassan');
    const settings = createDefaultAdminSettings();
    settings.programmes[0].managerId = nadia!.id;

    expect(nadia?.role).toBe('staff');
    expect(isProjectManagerAccount(nadia, settings)).toBe(true);
    expect(managedProgrammesFor(nadia!.id, settings).length).toBeGreaterThan(0);
  });

  it('does not assign one general Manager to every programme by default', () => {
    const settings = createDefaultAdminSettings();
    expect(settings.programmes.every((programme) => !programme.managerId)).toBe(true);
    expect(projectManagerFor(settings.programmes[0].code, settings)).toBeUndefined();
  });

  it('grants authority only for explicitly assigned active projects', () => {
    const settings = createDefaultAdminSettings();
    settings.programmes = [
      { id: 'a', code: 'PROJECT-A', name: 'Project A', managerId: 'afiq-rahman', active: true },
      { id: 'b', code: 'PROJECT-B', name: 'Project B', managerId: 'nadia-hassan', active: true },
      { id: 'c', code: 'PROJECT-C', name: 'Project C', managerId: 'afiq-rahman', active: false },
    ];

    expect(projectManagerFor('Project A', settings)).toBe('afiq-rahman');
    expect(projectManagerFor('PROJECT-B', settings)).toBe('nadia-hassan');
    expect(projectManagerFor('PROJECT-C', settings)).toBeUndefined();
    expect(managedProgrammesFor('afiq-rahman', settings).map((item) => item.code)).toEqual(['PROJECT-A']);
    expect(assignedProgrammeManagers(['PROJECT-A', 'PROJECT-B', 'PROJECT-A', 'PROJECT-C'], settings)).toEqual({
      ids: ['afiq-rahman', 'nadia-hassan'],
      missingCodes: ['PROJECT-C'],
    });
  });

  it('limits project Managers to assigned travel projects while Directors see all active projects', () => {
    const settings = createDefaultAdminSettings();
    settings.programmes = [
      { id: 'a', code: 'PROJECT-A', name: 'Project A', managerId: 'nadia-hassan', active: true },
      { id: 'b', code: 'PROJECT-B', name: 'Project B', managerId: 'afiq-rahman', active: true },
      { id: 'c', code: 'PROJECT-C', name: 'Project C', managerId: 'nadia-hassan', active: false },
    ];

    expect(travelProjectCodesFor(getBetaAccount('nadia-hassan'), settings)).toEqual(['PROJECT-A']);
    expect(travelProjectCodesFor(getBetaAccount('daniel-lee'), settings)).toEqual(['PROJECT-A', 'PROJECT-B']);
  });
});

describe('claim entitlement overrides', () => {
  it('uses organization defaults unless a per-person value overrides them', () => {
    const settings = createDefaultAdminSettings();
    settings.claimPolicy.medicalAnnualLimit = 1000;
    settings.claimPolicy.pdAnnualLimit = 500;
    settings.claimOverrides['afiq-rahman'] = { medicalAnnualLimit: 1400 };

    expect(effectiveClaimPolicy('afiq-rahman', settings)).toMatchObject({
      medicalAnnualLimit: 1400,
      pdAnnualLimit: 500,
    });
    expect(effectiveClaimPolicy('nadia-hassan', settings).medicalAnnualLimit).toBe(1000);
  });
});
