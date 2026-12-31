import type { PaymentType } from '@prisma/client';

import { getCashAdvanceFromDatabase } from '@/data/payment-requests/cash-advance/prisma-cash-advance-repository';
import { getClaimFromDatabase } from '@/data/payment-requests/claims/prisma-repository';
import { readTravelAllowanceForAdminExport } from '@/data/payment-requests/travel-allowance/prisma-repository';
import { getPaymentVoucherFromDatabase } from '@/data/payment-vouchers/prisma-payment-voucher-repository';
import { buildCashAdvancePdf } from '@/features/payment-request/pdf/cash-advance/build-cash-advance-pdf';
import { buildClaimPdf } from '@/features/payment-request/pdf/claims/build-claim-pdf';
import { buildTravelAllowancePdf } from '@/features/payment-request/pdf/travel-allowance/build-travel-allowance-pdf';
import { buildPaymentVoucherPdf } from '@/features/payment-voucher/pdf/build-payment-voucher-pdf';
import { prisma } from '@/lib/db/prisma';

import {
  decodeExportDataUrl,
  readExportDocument,
} from './payment-export-files';

async function savedSignature(
  organizationId: string,
  userId: string | undefined,
  id: string | undefined
) {
  if (!id || !userId) return undefined;
  const document = await prisma.document.findFirst({
    where: {
      id,
      organization_id: organizationId,
      uploaded_by_id: userId,
      document_type: 'SIGNATURE_IMAGE',
    },
  });
  if (!document) return undefined;
  const bytes = await readExportDocument(document, organizationId).catch(
    () => undefined
  );
  return bytes
    ? { bytes, mimeType: document.mime_type ?? 'image/png' }
    : undefined;
}

export async function renderPaymentExportForm(input: {
  id: string;
  organizationId: string;
  paymentType: PaymentType;
}) {
  const { id, organizationId, paymentType } = input;
  switch (paymentType) {
    case 'PAYMENT_VOUCHER': {
      const voucher = await getPaymentVoucherFromDatabase(id);
      if (!voucher || voucher.organizationId !== organizationId)
        throw new Error('Missing voucher');
      if (voucher.signedPvDataUrl) {
        return {
          name: 'signed-payment-voucher.pdf',
          bytes: decodeExportDataUrl(voucher.signedPvDataUrl).bytes,
        };
      }
      if (!voucher.recipientSignatureDataUrl)
        throw new Error('Missing signed voucher');
      const signature = await savedSignature(
        organizationId,
        voucher.directorId,
        voucher.directorSignatureKey
      );
      const bytes = await buildPaymentVoucherPdf(voucher, {
        directorSignatureDataUrl: signature
          ? `data:${signature.mimeType};base64,${signature.bytes.toString('base64')}`
          : null,
        recipientSignatureDataUrl: voucher.recipientSignatureDataUrl,
      });
      return {
        name: 'signed-payment-voucher.pdf',
        bytes,
        note: signature
          ? undefined
          : 'Saved Director signature could not be loaded.',
      };
    }
    case 'CASH_ADVANCE': {
      const record = await getCashAdvanceFromDatabase(id);
      if (!record || record.organizationId !== organizationId)
        throw new Error('Missing Cash Advance');
      const managerKey =
        record.managerAcknowledgementSignatureKey ?? record.managerSignatureKey;
      const [staff, manager, director, financeVerifier] = await Promise.all([
        savedSignature(
          organizationId,
          record.requesterId,
          record.staffSignatureKey
        ),
        savedSignature(organizationId, record.managerApproverId, managerKey),
        savedSignature(
          organizationId,
          record.directorApproverId,
          record.directorSignatureKey
        ),
        record.financePaidById
          ? prisma.user.findUnique({
              where: { id: record.financePaidById },
              select: { name: true },
            })
          : null,
      ]);
      const bytes = await buildCashAdvancePdf(record, {
        form: 'pack',
        signatures: { staff, manager, director },
        financeVerifierName: financeVerifier?.name,
      });
      return {
        name: 'cash-advance-forms.pdf',
        bytes,
        note:
          (!staff && record.staffSignatureKey) ||
          (!manager && managerKey) ||
          (!director && record.directorSignatureKey)
            ? 'One or more saved signature images could not be loaded.'
            : undefined,
      };
    }
    case 'TRAVEL_ALLOWANCE': {
      const travel = await readTravelAllowanceForAdminExport(
        id,
        organizationId
      );
      if (!travel) throw new Error('Missing Travel Allowance');
      return {
        name: 'travel-allowance-form.pdf',
        bytes: await buildTravelAllowancePdf(travel),
      };
    }
    case 'INVOICE_PAYMENT':
    case 'PETTY_CASH_TOPUP':
      return undefined;
    default: {
      const claim = await getClaimFromDatabase(id);
      if (!claim || claim.organizationId !== organizationId)
        throw new Error('Missing Claim');
      return { name: 'claim-form.pdf', bytes: await buildClaimPdf(claim) };
    }
  }
}
