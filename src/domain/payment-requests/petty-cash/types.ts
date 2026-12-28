import type { InvoiceSubprojectSnapshot } from "@/features/administration/subprojects";
export type PettyCashLocation = "PENANG" | "KUALA_LUMPUR";

export const PETTY_CASH_SUPPORTING_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
] as const;
export const PETTY_CASH_SUPPORTING_MAX_BYTES = 2.5 * 1024 * 1024;
export type PettyCashSupportingUpload = {
  fileName: string;
  mimeType: (typeof PETTY_CASH_SUPPORTING_TYPES)[number];
  dataUrl: string;
};
export type PettyCashSupportingDocument = Pick<
  PettyCashSupportingUpload,
  "fileName" | "mimeType"
> & {
  id: string;
};

export type PettyCashStatus =
  | "PENDING_MANAGER_APPROVAL"
  | "PENDING_DIRECTOR_APPROVAL"
  | "PENDING_FINANCE_REVIEW"
  | "PENDING_FINANCE_PAYMENT"
  | "PAYMENT_PROCESSED"
  | "APPROVED_IN_BANK"
  | "FINANCE_VERIFIED"
  | "TRANSACTION_PROOF_UPLOADED"
  | "PENDING_RECONCILIATION"
  | "PENDING_FINANCE_RECONCILIATION"
  | "RECONCILED"
  | "RETURNED_TO_STAFF"
  | "REJECTED"
  | "PAID";

export type PettyCashRequestLine = {
  id: string;
  expenseDate: string;
  supplier: string;
  details: string;
  proofLink: string;
  accountType: string;
  division: string;
  projectSubCode?: string;
  projectSubproject?: InvoiceSubprojectSnapshot;
  amount: number;
};

export type CreatePettyCashInput = {
  organizationId: string;
  requesterId: string;
  requesterRole: PettyCashRole;
  requesterName: string;
  requesterPosition: string;
  requesterContact: string;
  requestDate: string;
  location: PettyCashLocation;
  managerApproverId: string;
  managerApproverIds?: string[];
  directorApproverId: string;
  financeReviewerId?: string;
  financeReviewerRole?: "manager" | "director" | "finance";
  lines: PettyCashRequestLine[];
  notes?: string;
  supportingDocument?: PettyCashSupportingUpload | null;
};

export type PettyCashRecord = Omit<
  CreatePettyCashInput,
  "supportingDocument"
> & {
  workflow?: {
    version: 1;
    managerApprovalEnabled: boolean;
    directorApprovalEnabled: true;
    allManagersRequired: true;
  };
  managerApprovedByIds?: string[];
  supportingDocument?: PettyCashSupportingDocument;
  id: string;
  requestNumber: string;
  requestType: "PETTY_CASH_REQUEST";
  status: PettyCashStatus;
  totalAmount: number;
  managerApprovedAt?: string;
  directorApprovedAt?: string;
  requesterReviewedAt?: string;
  requesterReviewedById?: string;
  financeVerifiedAt?: string;
  submittedAt?: string;
  paymentProofDueAt?: string;
  paymentProofUploadedAt?: string;
  financeVerifiedById?: string;
  paymentDate?: string;
  paymentReference?: string;
  paymentProofLink?: string;
  paidAt?: string;
  bankApprovedAt?: string;
  bankApprovedById?: string;
  reconciliationDueAt?: string;
  paidById?: string;
  reconciliation?: PettyCashReconciliation;
  returnRemarks?: string;
  returnedById?: string;
  returnedAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type PettyCashFinanceInput = {
  financeId: string;
  paymentDate: string;
  paymentReference: string;
  paymentProofLink?: string;
  notes?: string;
};

export type PettyCashReconciliationReceipt = {
  id: string;
  fileName: string;
  mimeType: "application/pdf" | "image/png" | "image/jpeg";
  size: number;
  dataUrl: string;
};

export type PettyCashReconciliationInput = {
  requesterId: string;
  actualSpent: number;
  receipts: PettyCashReconciliationReceipt[];
  returnedBalance: number;
  balanceReturnDate?: string;
  balanceReturnReference?: string;
  balanceReturnProof?: PettyCashReconciliationReceipt;
  noBalanceRemark?: string;
  remarks?: string;
};

export type PettyCashReconciliation = PettyCashReconciliationInput & {
  calculatedBalance: number;
  submittedAt: string;
  financeVerifiedAt?: string;
  financeVerifiedById?: string;
};

export type PettyCashLedgerTransaction = {
  id: string;
  date: string;
  name: string;
  occurredAt?: string;
  location: PettyCashLocation;
  moneyIn: number;
  moneyOut: number;
  balance: number;
  proofLink?: string;
  notes: string;
  requestId?: string;
  requestNumber?: string;
  projectNames?: string[];
  status?: "Pending review" | "Recorded" | "Completed";
  kind?: "OPENING" | "TOPUP" | "PAYMENT";
};

export type PettyCashAvailability = {
  location: PettyCashLocation;
  balance: number;
  allocation: number;
};

export type PettyCashLedgerSummary = {
  location: PettyCashLocation;
  month: string;
  allocation: number;
  openingBalance: number;
  moneyIn: number;
  moneyOut: number;
  balance: number;
  transactions: PettyCashLedgerTransaction[];
  pendingVerification?: number;
};

export type PettyCashTopupInput = {
  organizationId: string;
  financeId: string;
  location: PettyCashLocation;
  amount: number;
  date: string;
  idempotencyKey: string;
  attachment?: { name: string; dataUrl: string };
};

export type PettyCashRole = "staff" | "manager" | "director" | "finance";

export const PETTY_CASH_LOCATIONS: ReadonlyArray<{
  value: PettyCashLocation;
  label: string;
}> = [
  { value: "PENANG", label: "Penang" },
  { value: "KUALA_LUMPUR", label: "Kuala Lumpur" },
];

export const DIVISION_TYPES = [
  "N-AOC-UNDP",
  "N-MARCOMMS-ARUS",
  "O-BD-ARUS",
  "O-BMOFFICE-ARUS",
  "O-HR-ARUS",
  "O-KLOFFICE-ARUS",
  "O-L&D-ARUS",
  "O-MAKERSPACE-ARUS",
  "O-MANAGEMENT-ARUS",
  "O-WELFARE-ARUS",
  "P-BJCK-ARUS",
  "P-MAKERPROG-ARUS",
  "P-PWCDTT-UNICEF",
  "V-BAITBAIK-DAP",
  "V-BAITBAIK-SERI",
  "V-BESMART-CIMB",
  "V-FFL-FWDT",
  "V-FFLU-FWDI",
  "V-FS4A-GOOGLE",
  "V-FS4A-MISC",
  "V-FS4A-UNICEF",
  "V-IDENTIFAKE-USEMB",
  "V-KARISMA-YH",
  "V-MAKMUR-JICA",
  "V-ME4A-USEMB",
  "V-PJCC-MBPJ",
  "V-SEL-MISC",
  "V-STEAM-MISC",
  "V-VIA-TEF",
] as const;

export const PETTY_CASH_ACCOUNT_TYPES = [
  "600-001 PROJECT ACCOMODATION",
  "600-002 PROJECT TRANSPORTATION",
  "600-002C PROJECT TOLL & PARKING",
  "600-004 PROJECT FOOD & BEVERAGE",
  "600-005 PROJECT CONSUMABLES",
  "600-006 PROJECT PR & MARKETING",
  "600-010 PROJECT PRINTING & STATIONERY",
  "906-000 STAFF BENEFITS",
  "910-000 OPERATING EXPENSES",
  "916-000 TOLL & PARKING",
  "920-000 PRINTING & STATIONERIES",
  "922-000 OFFICE REFRESHMENT",
  "932-000 POSTAGE & COURIER",
  "937-000 FOOD / REFRESHMENT",
  "946-000 OFFICE EXPENSES",
] as const;
