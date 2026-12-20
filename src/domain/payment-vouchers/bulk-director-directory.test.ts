import { describe, expect, it } from 'vitest';
import { convertBulkRowToCreatePaymentVoucherInput, createEmptyBulkPaymentVoucherRow } from './bulk-upload';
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
  it('ignores the Manager email column in older vouchers', () => {
    const row = {
      ...createEmptyBulkPaymentVoucherRow(),
      division: 'V-FFLU-FWDI',
      directorEmail: 'new@arusacademy.org.my',
      projectManagerEmail: 'legacy manager value',
      pvDate: '2026-12-18',
      recipientName: 'Recipient One',
      recipientEmail: 'recipient@example.com',
      recipientIc: '012345678912',
      paymentMethod: 'Cash',
      purpose: 'Project supplies',
      accountCode: '123',
      lineDescription: 'Supplies',
      unitAmount: '100',
    };
    const result = validateBulkPaymentVoucherRow(row, currentDirectors);
    expect(result.errors).toEqual([]);
    expect(convertBulkRowToCreatePaymentVoucherInput(row, 'staff', currentDirectors))
      .not.toHaveProperty('projectManagerId');
  });
});
