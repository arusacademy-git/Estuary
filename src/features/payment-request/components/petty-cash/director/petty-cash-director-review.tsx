"use client";
import { useEffect, useState } from "react";
import {
  approvePettyCashByDirector,
  returnPettyCashByDirector,
  fetchPettyCashRequest,
} from "@/data/payment-requests/petty-cash/api";
import type { PettyCashRecord } from "@/domain/payment-requests/petty-cash/types";
import { readBetaSession } from "@/lib/auth/beta-accounts";
import { PettyCashReviewModal } from "../shared/petty-cash-review-modal";
export function PettyCashDirectorReview({ requestId }: { requestId: string }) {
  const [account] = useState(() => readBetaSession()),
    [record, setRecord] = useState<PettyCashRecord | null>(null),
    [error, setError] = useState(""),
    [saving, setSaving] = useState(false),
    [rejectOpen, setRejectOpen] = useState(false),
    [reason, setReason] = useState("");
  useEffect(() => {
    let active = true;
    void fetchPettyCashRequest(requestId)
      .then((r) => {
        if (active) setRecord(r);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [requestId]);
  async function act(reject: boolean) {
    if (!account || !record) return;
    setSaving(true);
    setError("");
    try {
      setRecord(
        reject
          ? await returnPettyCashByDirector(record.id, account.id, reason)
          : await approvePettyCashByDirector(record.id, account.id),
      );
      setRejectOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed.");
    } finally {
      setSaving(false);
    }
  }
  if (!record) return <p role="status">{error || "Loading Petty Cash…"}</p>;
  if (account?.role !== "director" || record.directorApproverId !== account.id)
    return <p>Assigned Director access required.</p>;
  return (
    <PettyCashReviewModal
      record={record}
      mode="director"
      actorId={account.id}
      readOnly={account.id === record.requesterId}
      position="1 of 1"
      previousDisabled
      nextDisabled
      onPrevious={() => {}}
      onNext={() => {}}
      onClose={() => window.history.back()}
      saving={saving}
      error={error}
      rejectOpen={rejectOpen}
      rejectReason={reason}
      onRejectReasonChange={setReason}
      onOpenReject={() => setRejectOpen(true)}
      onCancelReject={() => setRejectOpen(false)}
      onApprove={() => void act(false)}
      onReject={() => void act(true)}
    />
  );
}
