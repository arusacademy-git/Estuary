const BANK_ACCOUNT_LENGTHS: Record<string, readonly number[]> = {
  AFFIN: [12],
  ALLIANCE: [15],
  AMBANK: [13],
  ALRAJHI: [15, 16],
  'BANK ISLAM': [14],
  MUAMALAT: [14],
  'BANK RAKYAT': [10, 12],
  BSN: [16],
  CIMB: [10, 14],
  'HONG LEONG': [11, 13],
  HSBC: [12, 13, 14, 15, 16, 17],
  MAYBANK: [12],
  OCBC: [9, 10, 11, 12, 13, 14, 15, 16, 17],
  'PUBLIC BANK': [10],
  RHB: [14],
  UOB: [7, 8, 9, 10, 11, 12, 13, 14, 17],
  AGRO: [16],
};

export function normalizeNumericIdentifier(value: string) {
  return value.replace(/[\s-]/g, '');
}

export function identificationNumberError(value: string) {
  const digits = normalizeNumericIdentifier(value);
  if (!/^\d+$/.test(digits)) return 'Identification number must contain digits only.';
  if (digits.length !== 12) return 'Identification number must contain exactly 12 digits.';
  const compact = value.replace(/\s/g, '');
  if (!/^(?:\d{12}|\d{6}-\d{2}-\d{4})$/.test(compact)) {
    return 'Use the identification number format YYMMDD-XX-XXXX.';
  }
  return '';
}

export function formatIdentificationNumber(value: string) {
  if (identificationNumberError(value)) return value;
  return normalizeNumericIdentifier(value).replace(/^(\d{6})(\d{2})(\d{4})$/, '$1-$2-$3');
}

export function bankAccountNumberError(bankName: string, value: string) {
  const digits = normalizeNumericIdentifier(value);
  if (!/^\d+$/.test(digits)) return 'Bank account number must contain digits only.';

  const allowed = BANK_ACCOUNT_LENGTHS[bankName.trim().toUpperCase()];
  if (!allowed) {
    return digits.length >= 7 && digits.length <= 17
      ? ''
      : 'Bank account number must contain between 7 and 17 digits.';
  }
  if (allowed.includes(digits.length)) return '';

  const lengths = allowed.length === 1
    ? `${allowed[0]} digits`
    : `${allowed.slice(0, -1).join(', ')} or ${allowed.at(-1)} digits`;
  return `${bankName} account number must contain ${lengths}.`;
}

/** PV nationality rule: only Malaysian ICs have a numeric format constraint. */
export function paymentVoucherIdentityError(value: string, isMalaysian = true) {
  if (!value.trim()) return 'Recipient identification number is required.';
  return isMalaysian ? identificationNumberError(value) : '';
}

export function normalizePaymentVoucherIdentity(value: string, isMalaysian = true) {
  return isMalaysian ? normalizeNumericIdentifier(value) : value.trim();
}
