import { beforeEach, describe, expect, it, vi } from 'vitest';

const { auth, create, resubmit, submitDraft, notify } = vi.hoisted(() => ({
  auth: vi.fn(),
  create: vi.fn(),
  resubmit: vi.fn(),
  submitDraft: vi.fn(),
  notify: vi.fn(),
}));

vi.mock('@/auth', () => ({ auth }));
vi.mock('@/data/payment-vouchers/prisma-payment-voucher-repository', () => ({
  createPaymentVoucherInDatabase: create,
  resubmitPaymentVoucherInDatabase: resubmit,
  submitDraftPaymentVoucherInDatabase: submitDraft,
  PaymentVoucherRequesterMembershipError: class extends Error {},
}));
vi.mock('@/lib/slack/request-thread', () => ({
  scheduleSlackRequestNotice: notify,
}));

import { PaymentVoucherRequesterMembershipError } from '@/data/payment-vouchers/prisma-payment-voucher-repository';
import { POST as resubmitVoucher } from './[id]/resubmit/route';
import { POST as submitVoucherDraft } from './[id]/submit/route';
import { POST as createVoucher } from './route';

const staff = { userId: 'signed-in-staff', organizationId: 'staff-org' };
const voucher = { id: 'voucher-1' };
const input = {
  organizationId: 'beta-arus-org',
  submitterId: 'stale-browser-user',
  staffId: 'stale-browser-user',
  directorId: 'director-1',
  pvDate: '2026-12-18',
  division: 'Project',
  recipientName: 'Test recipient',
  recipientEmail: 'test@example.com',
  recipientIc: '012345678912',
  recipientIsMalaysian: true,
  paymentMethod: 'Cash',
  purpose: 'Test voucher',
  lines: [
    {
      accountCode: '123',
      description: 'Item',
      quantity: 1,
      unitAmount: 10,
      taxAmount: 0,
    },
  ],
};

function request(overrides: Partial<typeof input> = {}) {
  return new Request('http://localhost/api/v1/payment-vouchers', {
    method: 'POST',
    body: JSON.stringify({ ...input, ...overrides }),
  });
}

const context = { params: Promise.resolve({ id: voucher.id }) };

describe('Payment Voucher requester', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    auth.mockResolvedValue({ user: staff });
    create.mockResolvedValue(voucher);
    resubmit.mockResolvedValue(voucher);
    submitDraft.mockResolvedValue(voucher);
  });

  it('uses the current Staff account and organization for every submission path', async () => {
    expect((await createVoucher(request())).status).toBe(201);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: staff.organizationId,
        submitterId: staff.userId,
      }),
      true,
      false,
      undefined,
      staff,
    );
    expect((await resubmitVoucher(request(), context)).status).toBe(200);
    expect(resubmit).toHaveBeenCalledWith(
      voucher.id,
      expect.objectContaining({
        organizationId: staff.organizationId,
        submitterId: staff.userId,
      })
    );
    expect((await submitVoucherDraft(request(), context)).status).toBe(200);
    expect(submitDraft).toHaveBeenCalledWith(
      voucher.id,
      staff.userId,
      staff.organizationId
    );
  });

  it('requires sign-in before using the database', async () => {
    auth.mockResolvedValue(null);
    expect((await createVoucher(request())).status).toBe(401);
    expect((await resubmitVoucher(request(), context)).status).toBe(401);
    expect((await submitVoucherDraft(request(), context)).status).toBe(401);
    expect(create).not.toHaveBeenCalled();
    expect(resubmit).not.toHaveBeenCalled();
    expect(submitDraft).not.toHaveBeenCalled();
  });

  it('passes the signed-in Project Manager identity through to submission', async () => {
    const manager = { ...staff, primaryRole: 'manager', isProjectManager: true };
    auth.mockResolvedValue({ user: manager });
    expect((await createVoucher(request())).status).toBe(201);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: manager.organizationId, submitterId: manager.userId }),
      true,
      false,
      undefined,
      manager,
    );
  });

  it.each(['0123456789', '012345678901'])(
    'accepts Bank Rakyat account %s and optional recipient email',
    async (bankAccountNumber) => {
      const payment = { paymentMethod: 'Bank Transfer', bankName: 'BANK RAKYAT', bankAccountNumber };
      expect((await createVoucher(request({ ...payment, recipientEmail: undefined }))).status).toBe(201);
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({ recipientEmail: '', bankAccountNumber }),
        true,
        false,
        undefined,
        staff,
      );
      expect((await resubmitVoucher(request({ ...payment, recipientEmail: '   ' }), context)).status).toBe(200);
      expect(resubmit).toHaveBeenCalledWith(voucher.id, expect.objectContaining({ recipientEmail: '', bankAccountNumber }));
    },
  );

  it('rejects an invalid recipient email when one is entered', async () => {
    expect((await createVoucher(request({ recipientEmail: 'invalid' }))).status).toBe(400);
    expect((await resubmitVoucher(request({ recipientEmail: 'invalid' }), context)).status).toBe(400);
    expect(create).not.toHaveBeenCalled();
    expect(resubmit).not.toHaveBeenCalled();
  });

  it('accepts a dashed IC and passes the normalized digits to storage', async () => {
    const dashed = { recipientIc: '010101-01-0101' };
    expect((await createVoucher(request(dashed))).status).toBe(201);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ recipientIc: '010101010101' }),
      true,
      false,
      undefined,
      staff,
    );
    expect((await resubmitVoucher(request(dashed), context)).status).toBe(200);
    expect(resubmit).toHaveBeenCalledWith(voucher.id, expect.objectContaining({ recipientIc: '010101010101' }));
  });

  it('reports an ineligible membership as forbidden and skips Slack', async () => {
    create.mockRejectedValue(new PaymentVoucherRequesterMembershipError());
    expect((await createVoucher(request())).status).toBe(403);
    expect(notify).not.toHaveBeenCalled();
  });
});
