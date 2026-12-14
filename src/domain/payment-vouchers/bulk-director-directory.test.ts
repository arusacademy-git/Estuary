import { describe, expect, it } from 'vitest';
import { createEmptyBulkPaymentVoucherRow } from './bulk-upload';
import { validateBulkPaymentVoucherRow } from './bulk-validation';

describe('bulk voucher Director validation', () => {
  const currentDirectors = [{ id: 'director-new', email: 'new@arusacademy.org.my', name: 'Current Director' }];

  it('accepts an active Director configured in Administration', () => {
    const row = { ...createEmptyBulkPaymentVoucherRow(), directorEmail: 'new@arusacademy.org.my' };
    const result = validateBulkPaymentVoucherRow(row, currentDirectors);
    expect(result.errors.some((error) => error.field === 'directorEmail')).toBe(false);
  });

  it('rejects an old beta Director when no longer active', () => {
    const row = { ...createEmptyBulkPaymentVoucherRow(), directorEmail: 'amir@arus.example' };
    const result = validateBulkPaymentVoucherRow(row, currentDirectors);
    expect(result.errors.some((error) => error.field === 'directorEmail')).toBe(true);
  });
});
