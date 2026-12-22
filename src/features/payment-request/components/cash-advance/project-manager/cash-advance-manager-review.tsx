"use client";
import { useEffect, useState } from "react";
import { fetchCashAdvance } from "@/data/payment-requests/cash-advance/cash-advance-api";
import type { CashAdvanceRecord } from "@/domain/payment-requests/cash-advance/types";
import { readBetaSession } from "@/lib/auth/beta-accounts";
import { isProjectManagerAccount } from "@/features/administration/admin-settings";
import { PaymentPageState } from "@/shared/payment-page-state";
import { CashAdvanceDetail } from "../cash-advance-detail";
import { CashAdvanceManagerAcknowledgement } from "../shared/cash-advance-manager-acknowledgement";

export function CashAdvanceManagerReview({ id }: { id: string }) {
  const [record, setRecord] = useState<CashAdvanceRecord | null>(null);
  const [account] = useState<ReturnType<typeof readBetaSession>>(() =>
    readBetaSession(),
  );
  const [error, setError] = useState("");
  useEffect(() => {
    fetchCashAdvance(id)
      .then(setRecord)
      .catch((caught) =>
        setError(
          caught instanceof Error
            ? caught.message
            : "Cash Advance could not be loaded.",
        ),
      );
  }, [id]);
  if (error && !record)
    return (
      <PaymentPageState
        title="Cash Advance not found"
        copy={error}
        backHref="/beta/project-manager/payment-requests/cash-advance"
        backLabel="Back to Cash Advances"
      />
    );
  if (!record)
    return (
      <PaymentPageState
        title="Loading request"
        copy="Reading the Cash Advance details…"
        backHref="/beta/project-manager/payment-requests/cash-advance"
        backLabel="Back to Cash Advances"
      />
    );
  if (
    !account ||
    !isProjectManagerAccount(account) ||
    record.managerApproverId !== account.id
  )
    return (
      <PaymentPageState
        title="Manager access required"
        copy="This request is not assigned to one of your projects."
        backHref="/beta/dashboard"
        backLabel="Back to dashboard"
      />
    );
  const actions = (
    <CashAdvanceManagerAcknowledgement
      record={record}
      userId={account.id}
      onAcknowledged={setRecord}
    />
  );
  return (
    <CashAdvanceDetail
      actions={actions}
      backHref="/beta/project-manager/payment-requests/cash-advance"
      record={record}
    />
  );
}
