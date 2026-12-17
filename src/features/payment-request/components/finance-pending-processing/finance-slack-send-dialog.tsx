"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { FinancePaymentListItem } from "@/features/payment-request/finance-slack/finance-payment-list";
import styles from "./finance-pending-processing.module.css";
type Preparation = {
  channelId: string;
  directors: Array<{ id: string; name: string }>;
  items: Array<{
    key: string;
    directorId: string;
    needsAssignment: boolean;
    lockedDirectorId?: string;
    issue?: string;
  }>;
};
export function FinanceSlackSendDialog({
  items,
  financeId,
  onClose,
  onSent,
}: {
  items: FinancePaymentListItem[];
  financeId: string;
  onClose: () => void;
  onSent: () => void;
}) {
  const [rows] = useState(items);
  const [included, setIncluded] = useState(() => rows.map((item) => item.key));
  const [preparation, setPreparation] = useState<Preparation | null>(null);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState("");
  const [sending, setSending] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialogRef.current,
      previous = document.activeElement as HTMLElement | null,
      overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    d?.showModal();
    return () => {
      d?.close();
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);
  useEffect(() => {
    let active = true;
    fetch("/api/v1/finance/payment-lists/prepare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: rows.map(({ key, type }) => ({ key, type })),
      }),
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok)
          throw Error(body.message || "Could not load assignments.");
        if (active) {
          setPreparation(body.data);
          setChoices(
            Object.fromEntries(
              body.data.items.map((item: Preparation["items"][number]) => [
                item.key,
                item.directorId,
              ]),
            ),
          );
        }
      })
      .catch((error) => {
        if (active) setError(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [rows]);
  const selected = rows.filter((item) => included.includes(item.key));
  const ready =
    Boolean(preparation) &&
    selected.length > 0 &&
    selected.every((item) => {
      const state = preparation?.items.find((row) => row.key === item.key);
      return state && !state.issue && !state.needsAssignment;
    });
  async function saveDirector(item: FinancePaymentListItem) {
    setSaving(item.key);
    setError("");
    try {
      const response = await fetch("/api/v1/finance/payment-lists/prepare", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: item.key,
          type: item.type,
          directorId: choices[item.key],
        }),
      });
      const body = await response.json();
      if (!response.ok) throw Error(body.message || "Could not save Director.");
      setPreparation((current) =>
        current
          ? {
              ...current,
              items: current.items.map((row) =>
                row.key === item.key
                  ? {
                      ...row,
                      directorId: body.data.directorId,
                      needsAssignment: false,
                      issue: undefined,
                    }
                  : row,
              ),
            }
          : current,
      );
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Could not save Director.",
      );
    } finally {
      setSaving("");
    }
  }
  async function send() {
    setSending(true);
    setError("");
    try {
      const response = await fetch("/api/v1/finance/payment-lists/slack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: selected, financeId }),
      });
      const body = await response.json();
      if (!response.ok)
        throw Error(body.message || "Could not send payment list.");
      if (body.data?.mode !== "live")
        throw Error("Slack is in mock mode. No message was sent.");
      onSent();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Could not send payment list.",
      );
    } finally {
      setSending(false);
    }
  }
  if (typeof document === "undefined") return null;
  return createPortal(
    <dialog
      ref={dialogRef}
      className={`${styles.slackModal} ${styles.slackEditableDialog}`}
      aria-labelledby="finance-slack-editor-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!sending && !saving) onClose();
      }}
    >
      <header>
        <div>
          <span>Send to Director</span>
          <h2 id="finance-slack-editor-title">Prepare Slack payment list</h2>
          <p>
            Choose payments to send. Excluded payments remain in the waiting
            queue.
          </p>
        </div>
        <button
          aria-label="Close payment list"
          type="button"
          disabled={sending || Boolean(saving)}
          onClick={onClose}
        >
          ×
        </button>
      </header>
      <p className={styles.editorChannel}>
        Destination:{" "}
        {preparation?.channelId || "configured Finance approval channel"}
      </p>
      {loading ? (
        <p role="status">Loading Director assignments…</p>
      ) : (
        <div className={styles.editorRows}>
          {rows.map((item) => {
            const state = preparation?.items.find(
                (row) => row.key === item.key,
              ),
              checked = included.includes(item.key);
            return (
              <article key={item.key} className={styles.editorRow}>
                <label className={styles.editorInclude}>
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={sending || Boolean(saving)}
                    onChange={() =>
                      setIncluded((current) =>
                        checked
                          ? current.filter((key) => key !== item.key)
                          : [...current, item.key],
                      )
                    }
                  />
                  <span>
                    <strong>{item.reference}</strong>
                    <small>
                      {item.type} · {item.requester} · RM{" "}
                      {item.amount.toFixed(2)}
                    </small>
                  </span>
                </label>
                {checked && state?.issue && <p role="alert">{state.issue}</p>}
                {checked && state?.needsAssignment && (
                  <div className={styles.editorAssignment}>
                    <label>
                      Bank-approval Director
                      <select
                        aria-label={`Director for ${item.reference}`}
                        value={choices[item.key] || ""}
                        disabled={sending || Boolean(saving)}
                        onChange={(event) =>
                          setChoices((current) => ({
                            ...current,
                            [item.key]: event.target.value,
                          }))
                        }
                      >
                        <option value="">Choose Director</option>
                        {preparation?.directors
                          .filter(
                            (person) =>
                              !state.lockedDirectorId ||
                              person.id === state.lockedDirectorId,
                          )
                          .map((person) => (
                            <option key={person.id} value={person.id}>
                              {person.name}
                            </option>
                          ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      disabled={
                        !choices[item.key] ||
                        sending ||
                        Boolean(saving) ||
                        Boolean(state.issue)
                      }
                      onClick={() => void saveDirector(item)}
                    >
                      {saving === item.key ? "Saving…" : "Save Director"}
                    </button>
                  </div>
                )}
                {checked && state && !state.needsAssignment && !state.issue && (
                  <p className={styles.editorAssigned}>
                    Director:{" "}
                    {preparation?.directors.find(
                      (person) => person.id === state.directorId,
                    )?.name || state.directorId}
                  </p>
                )}
                {!checked && (
                  <p>Excluded from this send; request stays in the queue.</p>
                )}
              </article>
            );
          })}
        </div>
      )}
      <p className={styles.editorTotal}>
        {selected.length} payments · RM{" "}
        {selected.reduce((sum, item) => sum + item.amount, 0).toFixed(2)}
      </p>
      <p className={styles.editorNotice}>
        Save Director updates a missing stored assignment. Sending does not
        approve payments.
      </p>
      {error && (
        <p role="alert" className={styles.slackSendError}>
          {error}
        </p>
      )}
      <footer>
        <button
          type="button"
          disabled={sending || Boolean(saving)}
          onClick={onClose}
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={!ready || loading || sending || Boolean(saving)}
          onClick={() => void send()}
        >
          {sending ? "Preparing PDF…" : "Send selected to Slack"}
        </button>
      </footer>
    </dialog>,
    document.body,
  );
}
