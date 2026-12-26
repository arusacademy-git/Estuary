import type { PaymentVoucherStatus } from "@/domain/payment-vouchers/status";
import type { PaymentVoucherRecord } from "@/domain/payment-vouchers/types";
import { paymentVoucherProofDueAt } from "@/domain/payment-vouchers/payment-timing";
import { betaAccounts } from "@/lib/auth/beta-accounts";
import { PaymentProgressTimeline } from "@/features/payment-records/components/shared/payment-progress-timeline";
import {
  elapsedMinutesBetween,
  formatElapsedDuration,
} from "@/features/payment-records/components/shared/payment-progress-duration";
import type {
  PaymentProgressStage,
  PaymentProgressSummary,
} from "@/features/payment-records/components/shared/payment-progress-types";

const afterDirectorApproval = new Set<PaymentVoucherStatus>([
  "APPROVED_FOR_PAYMENT",
  "FINANCE_PROCESSING",
  "PAYMENT_PROCESSED",
  "APPROVED_IN_BANK",
  "AWAITING_RECIPIENT_SIGNATURE",
  "AWAITING_STAFF_CONFIRMATION",
  "PENDING_FINANCE_VERIFICATION",
  "COMPLETED",
  "INACTIVE",
  "AWAITING_SIGNED_PV_UPLOAD",
  "AWAITING_STAFF_VERIFICATION",
  "AWAITING_SIGNATURE",
]);

const afterFinanceProcessing = new Set<PaymentVoucherStatus>([
  "PAYMENT_PROCESSED",
  "APPROVED_IN_BANK",
  "AWAITING_RECIPIENT_SIGNATURE",
  "AWAITING_STAFF_CONFIRMATION",
  "PENDING_FINANCE_VERIFICATION",
  "COMPLETED",
  "AWAITING_SIGNED_PV_UPLOAD",
  "AWAITING_STAFF_VERIFICATION",
  "AWAITING_SIGNATURE",
]);

const afterBankApproval = new Set<PaymentVoucherStatus>([
  "APPROVED_IN_BANK",
  "AWAITING_RECIPIENT_SIGNATURE",
  "AWAITING_STAFF_CONFIRMATION",
  "PENDING_FINANCE_VERIFICATION",
  "COMPLETED",
]);

const afterRecipientSignature = new Set<PaymentVoucherStatus>([
  "AWAITING_STAFF_CONFIRMATION",
  "PENDING_FINANCE_VERIFICATION",
  "COMPLETED",
]);

const afterStaffConfirmation = new Set<PaymentVoucherStatus>([
  "PENDING_FINANCE_VERIFICATION",
  "COMPLETED",
]);

type VoucherWithSubmission = PaymentVoucherRecord & {
  submittedAt?: string;
  paymentProcessedAt?: string;
  bankApprovedAt?: string;
};

function submissionTime(voucher: VoucherWithSubmission) {
  if (voucher.status === "DRAFT") return null;
  return voucher.submittedAt ?? voucher.createdAt;
}

function paymentDueAt(submittedAt: string | Date) {
  return paymentVoucherProofDueAt(submittedAt);
}

function createStages(
  voucher: VoucherWithSubmission,
  directorName: string,
): PaymentProgressStage[] {
  const submittedAt = submissionTime(voucher);
  const directorFinishedAt =
    voucher.directorApprovedAt ?? (voucher.status === "REJECTED" ? voucher.updatedAt : null);
  const directorApproved =
    Boolean(voucher.directorApprovedAt) || afterDirectorApproval.has(voucher.status);
  const financeFinishedAt = voucher.pvPdfGeneratedAt ?? null;
  const financeFinished = Boolean(financeFinishedAt) || afterFinanceProcessing.has(voucher.status);
  const recipientFinishedAt = voucher.recipientSignedAt ?? voucher.signedPvUploadedAt ?? null;
  const recipientFinished =
    Boolean(recipientFinishedAt) || afterRecipientSignature.has(voucher.status);
  const staffFinishedAt = voucher.staffConfirmedSignedPvAt ?? voucher.staffVerifiedAt ?? null;
  const staffFinished = Boolean(staffFinishedAt) || afterStaffConfirmation.has(voucher.status);
  const completedAt =
    voucher.financeVerifiedAt ?? (voucher.status === "COMPLETED" ? voucher.updatedAt : null);

  const submissionState: PaymentProgressStage["state"] =
    voucher.status === "DRAFT" ? "current" : "complete";
  const financeRejected = voucher.status === "REJECTED" && voucher.rejectedByRole === "FINANCE";
  const directorState: PaymentProgressStage["state"] =
    voucher.status === "REJECTED" && !financeRejected
      ? "rejected"
      : voucher.status === "PENDING_DIRECTOR_APPROVAL"
        ? "current"
        : directorApproved
          ? "complete"
          : "pending";
  const managerState: PaymentProgressStage["state"] = directorApproved ? "complete" : "pending";
  const financeState: PaymentProgressStage["state"] =
    voucher.status === "INACTIVE" || financeRejected
      ? "rejected"
      : ["APPROVED_FOR_PAYMENT", "FINANCE_PROCESSING"].includes(voucher.status)
        ? "current"
        : financeFinished
          ? "complete"
          : "pending";
  const bankApprovalState: PaymentProgressStage["state"] =
    voucher.status === "PAYMENT_PROCESSED"
      ? "current"
      : afterBankApproval.has(voucher.status)
        ? "complete"
        : "pending";
  const pvGenerationState: PaymentProgressStage["state"] =
    voucher.status === "APPROVED_IN_BANK"
      ? "current"
      : voucher.pvPdfGeneratedAt ||
          [
            "AWAITING_RECIPIENT_SIGNATURE",
            "AWAITING_STAFF_CONFIRMATION",
            "PENDING_FINANCE_VERIFICATION",
            "COMPLETED",
          ].includes(voucher.status)
        ? "complete"
        : "pending";
  const recipientState: PaymentProgressStage["state"] = [
    "AWAITING_RECIPIENT_SIGNATURE",
    "AWAITING_SIGNED_PV_UPLOAD",
    "AWAITING_STAFF_VERIFICATION",
    "AWAITING_SIGNATURE",
  ].includes(voucher.status)
    ? "current"
    : recipientFinished
      ? "complete"
      : "pending";
  const staffState: PaymentProgressStage["state"] =
    voucher.status === "AWAITING_STAFF_CONFIRMATION"
      ? "current"
      : staffFinished
        ? "complete"
        : "pending";
  const verificationState: PaymentProgressStage["state"] =
    voucher.status === "PENDING_FINANCE_VERIFICATION"
      ? "current"
      : voucher.status === "COMPLETED"
        ? "complete"
        : "pending";

  return [
    {
      id: "submission",
      kind: "submission",
      title: "Payment Voucher submitted",
      description:
        submissionState === "complete"
          ? "The requester submitted the Payment Voucher successfully."
          : "Complete the draft and submit it for Director approval.",
      actorName: betaAccounts.find((item) => item.id === voucher.submitterId)?.name,
      actorRole: "Requester",
      state: submissionState,
      receivedAt: submittedAt,
      completedAt: submittedAt,
    },
    {
      id: "director-approval",
      kind: "approval",
      title: "Director approval and signature",
      description:
        directorState === "rejected"
          ? `${directorName} rejected the Payment Voucher. The requester must submit a new Payment Voucher.`
          : directorState === "complete"
            ? `${directorName} approved and signed the Payment Voucher.`
            : directorState === "current"
              ? `Waiting for ${directorName} to review, approve and sign.`
              : "Director review begins after submission.",
      actorName: directorName,
      actorRole: "Director",
      state: directorState,
      receivedAt: submittedAt,
      completedAt: directorFinishedAt,
    },
    {
      id: "project-manager-preview",
      kind: "approval",
      title: "Manager notification (information only)",
      description: voucher.projectManagerViewedAt
        ? "The Manager viewed the approved Payment Voucher."
        : directorApproved
          ? "No Manager approval is required. The request proceeds directly to Finance."
          : "The assigned Manager is notified after Director approval; no approval action is required.",
      actorName: voucher.projectManagerId
        ? betaAccounts.find((item) => item.id === voucher.projectManagerId)?.name
        : undefined,
      actorRole: "Manager",
      informational: true,
      state: managerState,
      receivedAt: voucher.directorApprovedAt,
      completedAt: voucher.projectManagerViewedAt ?? voucher.directorApprovedAt,
    },
    {
      id: "finance-processing",
      kind: "processing",
      title: "Finance verifies and processes payment",
      description:
        financeState === "rejected"
          ? "Finance rejected and closed this Payment Voucher. Submit a new form if payment is still needed."
          : financeState === "complete"
            ? "Finance verified the request and marked the payment as processed."
            : financeState === "current"
              ? "Finance verifies the payment information and marks the payment as processed."
              : "Finance processing begins after Director approval.",
      actorName: voucher.paymentMadeById
        ? betaAccounts.find((item) => item.id === voucher.paymentMadeById)?.name
        : undefined,
      actorRole: "Finance",
      state: financeState,
      receivedAt: voucher.directorApprovedAt,
      actionStartedAt: voucher.financeReviewedAt,
      completedAt:
        financeState === "rejected"
          ? voucher.inactiveAt
          : afterFinanceProcessing.has(voucher.status)
            ? (voucher.paymentProcessedAt ?? null)
            : null,
    },
    {
      id: "director-bank-approval",
      kind: "approval",
      title: "Director bank approval via Slack",
      description:
        bankApprovalState === "complete"
          ? `${directorName} approved the processed payment in the bank.`
          : bankApprovalState === "current"
            ? `Waiting for ${directorName} to record the bank decision using the Slack payment-list buttons.`
            : "Bank approval begins after Finance marks the payment as processed.",
      actorName: directorName,
      actorRole: "Director",
      state: bankApprovalState,
      receivedAt: voucher.paymentProcessedAt,
      completedAt: bankApprovalState === "complete" ? (voucher.bankApprovedAt ?? null) : null,
    },
    {
      id: "pv-generation",
      kind: "processing",
      title: "Finance generates Payment Voucher",
      description:
        pvGenerationState === "complete"
          ? "Finance generated the PV for requester delivery and recipient signing."
          : pvGenerationState === "current"
            ? "The payment is approved in bank. Finance must now generate the PV."
            : "PV generation becomes available after Director bank approval.",
      actorRole: "Finance",
      state: pvGenerationState,
      receivedAt: voucher.bankApprovedAt,
      completedAt: voucher.pvPdfGeneratedAt,
    },
    {
      id: "recipient-signature",
      kind: "processing",
      title: "Recipient verification and signature",
      description:
        recipientState === "complete"
          ? `${voucher.recipientName} verified and signed the Payment Voucher.`
          : recipientState === "current"
            ? voucher.recipientLinkSentAt
              ? `The secure link was sent to ${voucher.recipientName}. Waiting for verification and signature.`
              : `Staff must send the secure link to ${voucher.recipientName}.`
            : "Recipient signing begins after Finance generates the PV PDF.",
      actorName: voucher.recipientName,
      actorRole: "Recipient",
      state: recipientState,
      receivedAt: financeFinishedAt,
      actionStartedAt: voucher.recipientLinkSentAt,
      completedAt: recipientFinishedAt,
    },
    {
      id: "staff-confirmation",
      kind: "processing",
      title: "Requester confirms signed PV",
      description:
        staffState === "complete"
          ? "Staff confirmed receipt of the signed Payment Voucher."
          : staffState === "current"
            ? "Review the signed Payment Voucher and confirm receipt."
            : "Requester confirmation opens after the recipient signs.",
      actorName: voucher.staffConfirmedSignedPvById
        ? betaAccounts.find((item) => item.id === voucher.staffConfirmedSignedPvById)?.name
        : undefined,
      actorRole: "Requester",
      state: staffState,
      receivedAt: recipientFinishedAt,
      completedAt: staffFinishedAt,
    },
    {
      id: "finance-verification",
      kind: "processing",
      title: "Finance archive verification",
      description:
        verificationState === "complete"
          ? "Finance verified the signed Payment Voucher."
          : verificationState === "current"
            ? "Finance must verify the signed PV before completing the record."
            : "Final verification begins after Requester confirmation.",
      actorName: voucher.financeCompletedById
        ? betaAccounts.find((item) => item.id === voucher.financeCompletedById)?.name
        : undefined,
      actorRole: "Finance",
      state: verificationState,
      receivedAt: staffFinishedAt,
      completedAt,
    },
    {
      id: "completed",
      kind: "completion",
      title: "Payment Voucher completed",
      description:
        voucher.status === "COMPLETED"
          ? "The Payment Voucher is complete, archived and locked."
          : voucher.status === "INACTIVE"
            ? "This Payment Voucher is inactive and cannot continue."
            : "The record closes after final Finance verification.",
      state: voucher.status === "COMPLETED" ? "complete" : "pending",
      receivedAt: completedAt,
      completedAt,
    },
  ];
}

function currentUpdate(voucher: PaymentVoucherRecord) {
  const updates: Partial<Record<PaymentVoucherStatus, string>> = {
    DRAFT: "Complete this draft",
    PENDING_DIRECTOR_APPROVAL: "Waiting for Director approval",
    REJECTED: "Amendment required",
    APPROVED_FOR_PAYMENT: "Ready for Finance processing",
    FINANCE_PROCESSING: "Finance is processing payment",
    PAYMENT_PROCESSED: "Awaiting bank approval via Slack",
    APPROVED_IN_BANK: "Finance must generate the PV",
    AWAITING_RECIPIENT_SIGNATURE: "Waiting for recipient signature",
    AWAITING_STAFF_CONFIRMATION: "Requester confirmation required",
    PENDING_FINANCE_VERIFICATION: "Waiting for Finance verification",
    COMPLETED: "Payment Voucher completed",
    INACTIVE: "Payment Voucher inactive",
    AWAITING_SIGNED_PV_UPLOAD: "Waiting for signed PV upload",
    AWAITING_STAFF_VERIFICATION: "Staff verification required",
    AWAITING_SIGNATURE: "Waiting for recipient signature",
  };
  return updates[voucher.status] ?? "Status update unavailable";
}

export function PaymentVoucherTracker({
  voucher,
  view = "full",
}: {
  voucher: PaymentVoucherRecord;
  view?: "full" | "approval";
}) {
  const extendedVoucher = voucher as VoucherWithSubmission;
  const directorName =
    betaAccounts.find((account) => account.id === voucher.directorId)?.name ??
    "the assigned Director";
  const submitterName =
    betaAccounts.find((account) => account.id === voucher.submitterId)?.name ?? "the requester";
  const allStages = createStages(extendedVoucher, directorName);
  const stages = allStages.filter(
    (stage) => stage.id !== "project-manager-preview" || Boolean(voucher.projectManagerId),
  );
  const submittedAt = submissionTime(extendedVoucher);
  const lifecycleEnd =
    voucher.financeVerifiedAt ??
    (["COMPLETED", "REJECTED", "INACTIVE"].includes(voucher.status)
      ? voucher.updatedAt
      : new Date());
  const summaries: PaymentProgressSummary[] =
    view === "approval"
      ? [
          {
            label: "Waiting with",
            value:
              voucher.status === "PENDING_DIRECTOR_APPROVAL" ? "Director" : currentUpdate(voucher),
            tone: "neutral",
          },
          {
            label: "Waiting for",
            value: submittedAt
              ? formatElapsedDuration(elapsedMinutesBetween(submittedAt, new Date()))
              : "—",
            tone: "neutral",
          },
        ]
      : [
          {
            label: "Current update",
            value: currentUpdate(voucher),
            tone:
              voucher.status === "COMPLETED"
                ? "success"
                : ["REJECTED", "INACTIVE"].includes(voucher.status)
                  ? "danger"
                  : "active",
          },
        ];

  if (submittedAt && view === "full") {
    summaries.push({
      label: voucher.status === "COMPLETED" ? "Total processing time" : "Elapsed processing time",
      value: formatElapsedDuration(elapsedMinutesBetween(submittedAt, lifecycleEnd)),
      tone: voucher.status === "COMPLETED" ? "success" : "neutral",
    });
  }

  return (
    <PaymentProgressTimeline
      deadlines={
        submittedAt && !["COMPLETED", "REJECTED", "INACTIVE"].includes(voucher.status)
          ? [
              {
                label: "Transaction proof due",
                dueAt: paymentDueAt(submittedAt),
                achievedAt: voucher.paymentProofUploadedAt ?? null,
                startedAt: submittedAt,
                startedBy: submitterName.split(" ")[0],
                targetMinutes: 24 * 60,
              },
            ]
          : []
      }
      stages={stages}
      summaries={summaries}
      title={view === "approval" ? "Approval progress" : "Payment progress"}
      variant={view === "approval" || voucher.status === "COMPLETED" ? "approval" : "default"}
    />
  );
}
