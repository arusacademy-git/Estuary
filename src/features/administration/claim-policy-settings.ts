import { z } from 'zod';

import { DEFAULT_CLAIM_RULES } from '@/domain/payment-requests/claims/policy';

export const claimPolicySchema = z.object({
  medicalAnnualLimit: z.number().finite().min(0).max(1_000_000),
  pdAnnualLimit: z.number().finite().min(0).max(1_000_000),
  prorateByEmploymentDate: z.boolean(),
  internetCommuteLimit: z.number().finite().min(0).max(1_000_000),
  techStandardLimit: z.number().finite().min(0).max(1_000_000),
  techExtendedLimit: z.number().finite().min(0).max(1_000_000),
  techExtendedLockYears: z.number().int().min(0).max(100),
});

export type AdminClaimPolicy = z.infer<typeof claimPolicySchema>;
export const claimPolicyOverrideSchema = claimPolicySchema.partial().strict();
export type AdminClaimOverride = z.infer<typeof claimPolicyOverrideSchema>;

export function defaultClaimPolicy(): AdminClaimPolicy {
  return { ...DEFAULT_CLAIM_RULES };
}

export function parseClaimPolicy(value: unknown): AdminClaimPolicy {
  return claimPolicySchema.parse({
    ...defaultClaimPolicy(),
    ...(value && typeof value === 'object' && !Array.isArray(value) ? value : {}),
  });
}

export function parseClaimPolicyOverride(value: unknown): AdminClaimOverride {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const parsed = claimPolicyOverrideSchema.safeParse(value);
  return parsed.success ? parsed.data : {};
}
