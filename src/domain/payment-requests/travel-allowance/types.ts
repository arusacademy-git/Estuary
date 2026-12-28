import type { InvoiceSubprojectSnapshot } from "@/features/administration/subprojects";
export type TravelMealType = "BREAKFAST" | "LUNCH" | "DINNER";

export type TravelAllowanceStatus =
  | "PENDING_MANAGER_REVIEW"
  | "PENDING_DIRECTOR_APPROVAL"
  | "PENDING_FINANCE_VERIFICATION"
  | "PAYMENT_PROCESSED"
  | "APPROVED_IN_BANK"
  | "TRANSACTION_PROOF_UPLOADED"
  | "REJECTED"
  | "RETURNED_TO_STAFF"
  | "COMPLETED";

export const TRAVEL_ALLOWANCE_PROJECTS = [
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

export type PaymentRequestDocument = {
  id: string;
  fileName: string;
  mimeType: string;
  size: number;
  dataUrl: string;
};

export type TravelAllowanceLine = {
  id: string;
  employeeId: string;
  employeeName: string;
  travelDate: string;
  projectName: string;
  projectSubCode?: string;
  projectSubproject?: InvoiceSubprojectSnapshot;
  entryGroupId?: string;
  isOtherProject: boolean;
  reason: string;
  meals: TravelMealType[];
  specialAllowance: number;
  specialAllowanceReason?: string;
};

export type CreateTravelAllowanceInput = {
  organizationId: string;
  requestDate: string;
  requesterId: string;
  requesterName: string;
  requesterRole: "staff" | "manager";
  requesterPosition: string;
  contact: string;
  managerApproverId?: string;
  projectDirectorId: string;
  currency: "MYR";
  lines: TravelAllowanceLine[];
  supportingDocuments: PaymentRequestDocument[];
  supportingDocumentLinks?: string[];
  remarks?: string;
};

export type TravelAllowanceRecord = CreateTravelAllowanceInput & {
  id: string;
  requestNumber: string;
  requestType: "TRAVEL_ALLOWANCE";
  status: TravelAllowanceStatus;
  totalAmount: number;
  paymentDueDate: string;
  paymentDueAt?: string;
  paymentMadeAt?: string;
  paymentCalendarWarning?: string;
  paymentCalendarHolidays?: string[];
  directorReviewedAt?: string;
  directorReviewedById?: string;
  directorReturnedAt?: string;
  directorReturnedById?: string;
  directorReturnRemarks?: string;
  financeVerifiedAt?: string;
  bankApprovedAt?: string;
  bankApprovedById?: string;
  financeVerifiedById?: string;
  financePaymentDate?: string;
  financePaymentReference?: string;
  financeTransactionProof?: PaymentRequestDocument;
  financeRemarks?: string;
  financeReturnedAt?: string;
  financeReturnedById?: string;
  financeReturnRemarks?: string;
  managerReviewedAt?: string;
  managerReviewedById?: string;
  managerReturnedAt?: string;
  managerReturnedById?: string;
  managerReturnRemarks?: string;
  createdAt: string;
  updatedAt: string;
};

export const TRAVEL_ALLOWANCE_STAGES = [
  "submitted",
  "director",
  "finance",
  "bank",
  "proof",
  "completed",
] as const;

export type TravelAllowanceStage = (typeof TRAVEL_ALLOWANCE_STAGES)[number];

export function travelAllowanceStageTitle(
  stage: TravelAllowanceStage,
  record: TravelAllowanceRecord,
) {
  void record;
  const titles: Record<TravelAllowanceStage, string> = {
    submitted: "Request submitted",
    director: "Director approval",
    finance: "Finance processing",
    bank: "Director bank approval",
    proof: "Finance proof upload / close",
    completed: "Completed",
  };
  return titles[stage];
}

export function travelAllowanceProgress(record: TravelAllowanceRecord) {
  const activeByStatus: Record<TravelAllowanceStatus, number> = {
    PENDING_MANAGER_REVIEW: 2,
    PENDING_DIRECTOR_APPROVAL: 2,
    PENDING_FINANCE_VERIFICATION: 3,
    PAYMENT_PROCESSED: 4,
    APPROVED_IN_BANK: 5,
    TRANSACTION_PROOF_UPLOADED: 5,
    REJECTED: record.financeReturnedAt ? 3 : 2,
    RETURNED_TO_STAFF: record.financeReturnedAt ? 3 : 2,
    COMPLETED: 6,
  };
  const active = activeByStatus[record.status];
  return {
    active,
    total: TRAVEL_ALLOWANCE_STAGES.length,
    stages: TRAVEL_ALLOWANCE_STAGES,
    stateOf(step: number): "complete" | "active" | "pending" | "returned" {
      if (
        ["REJECTED", "RETURNED_TO_STAFF"].includes(record.status) &&
        step === active
      )
        return "returned";
      if (step < active || (record.status === "COMPLETED" && step === active))
        return "complete";
      return step === active ? "active" : "pending";
    },
  };
}

export const TRAVEL_MEAL_RATES: Record<TravelMealType, number> = {
  BREAKFAST: 10,
  LUNCH: 20,
  DINNER: 20,
};

export function travelLineMealSubtotal(line: TravelAllowanceLine) {
  return line.meals.reduce((total, meal) => total + TRAVEL_MEAL_RATES[meal], 0);
}

export function travelLineTotal(line: TravelAllowanceLine) {
  return travelLineMealSubtotal(line) + line.specialAllowance;
}
