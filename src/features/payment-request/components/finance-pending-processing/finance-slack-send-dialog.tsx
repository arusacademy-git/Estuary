"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { FinancePaymentListItem } from "@/features/payment-request/finance-slack/finance-payment-list";
import styles from "./finance-pending-processing.module.css";
import { FinanceBankProgress } from "./finance-payment-method-dialog";
import type { FinanceBankReviewItem } from "./finance-payment-method-dialog";
type Preparation = {
  channelId: string;
  directors: Array<{ id: string; name: string }>;
  items: Array<{
    key: string;
    directorId: string;
    needsAssignment: boolean;
    lockedDirectorId?: string;
    testDirectorId?: string;
    issue?: string;
  }>;
};
export function FinanceSlackSendDialog({
  items,
  financeId,
  onClose,
  onSent,
  initialIncludedKeys,
  fixedSelection = false,
  startInReview = false,
  batchId,
}: {
  items: FinanceBankReviewItem[];
  financeId: string;
  onClose: () => void;
  onSent: () => void;
  initialIncludedKeys?: string[];
  fixedSelection?: boolean;
  startInReview?: boolean;
  batchId?: string;
}) {
  const [rows] = useState(items);
  const [included, setIncluded] = useState(() =>
    initialIncludedKeys
      ? rows
        .filter((item) => initialIncludedKeys.includes(item.key))
        .map((item) => item.key)
      : rows.map((item) => item.key),
  );
  const [step, setStep] = useState<"CHOOSE" | "REVIEW">(
    startInReview ? "REVIEW" : "CHOOSE",
  );
  const [typeFilter, setTypeFilter] = useState("ALL");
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
          <span>
            {fixedSelection
              ? `Bulk payment${batchId ? ` · Batch ${batchId}` : ""}`
              : "Send to Director"}
          </span>
          <h2 id="finance-slack-editor-title">
            {fixedSelection && step === "REVIEW"
              ? "Send to Director on Slack"
              : step === "CHOOSE"
                ? "Choose payments to send"
                : "Review before sending"}
          </h2>
          <p>
            {step === "CHOOSE"
              ? fixedSelection
                ? "This send includes the confirmed workbook group. Check the Director assignments."
                : "Processed payments waiting for bank approval. Tick the ones you want to send."
              : "Review the payment list and Director assignments before sending to Slack."}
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
      {fixedSelection ? (
        <FinanceBankProgress step={4} />
      ) : (
        <ol className={styles.flowSteps}>
          <li data-active={step === "CHOOSE"}>1 · Choose payments</li>
          <li data-active={step === "REVIEW"}>2 · Review &amp; send</li>
        </ol>
      )}
      <p className={styles.editorChannel}>
        Destination:{" "}
        {preparation?.channelId || "configured Finance approval channel"}
      </p>
      {step === "CHOOSE" && (
        <div className={styles.flowTypeTabs}>
          {["ALL", ...new Set(rows.map((row) => row.type))].map((type) => (
            <button
              key={type}
              type="button"
              aria-pressed={typeFilter === type}
              onClick={() => setTypeFilter(type)}
            >
              {type === "ALL" ? "All" : type}{" "}
              <small>
                {type === "ALL"
                  ? rows.length
                  : rows.filter((r) => r.type === type).length}
              </small>
            </button>
          ))}
        </div>
      )}
      <div hidden={step !== "CHOOSE"}>
        {loading ? (
          <p role="status">Loading Director assignments…</p>
        ) : (
          <div className={styles.flowTable}>
            <table>
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      aria-label="Include all visible payments"
                      disabled={fixedSelection || sending || Boolean(saving)}
                      checked={
                        rows.filter(
                          (item) =>
                            typeFilter === "ALL" || item.type === typeFilter,
                        ).length > 0 &&
                        rows
                          .filter(
                            (item) =>
                              typeFilter === "ALL" || item.type === typeFilter,
                          )
                          .every((item) => included.includes(item.key))
                      }
                      onChange={(e) => {
                        const visible = rows
                          .filter(
                            (item) =>
                              typeFilter === "ALL" || item.type === typeFilter,
                          )
                          .map((item) => item.key);
                        setIncluded((current) =>
                          e.target.checked
                            ? [...new Set([...current, ...visible])]
                            : current.filter((key) => !visible.includes(key)),
                        );
                      }}
                    />
                  </th>
                  <th>Reference</th>
                  <th>Type</th>
                  <th>Pay to / requester</th>
                  <th>Director</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {rows
                  .filter(
                    (item) => typeFilter === "ALL" || item.type === typeFilter,
                  )
                  .map((item) => {
                    const state = preparation?.items.find(
                      (row) => row.key === item.key,
                    ),
                      checked = included.includes(item.key);
                    return (
                      <tr
                        className={styles.editorRow}
                        data-included={checked}
                        key={item.key}
                      >
                        <td>
                          <input
                            aria-label={`Include ${item.reference}`}
                            type="checkbox"
                            checked={checked}
                            disabled={
                              fixedSelection || sending || Boolean(saving)
                            }
                            onChange={() =>
                              setIncluded((current) =>
                                checked
                                  ? current.filter((key) => key !== item.key)
                                  : [...current, item.key],
                              )
                            }
                          />
                        </td>
                        <td>
                          <strong>{item.reference}</strong>
                          {!checked && <small>Stays in waiting queue</small>}
                        </td>
                        <td>{item.type}</td>
                        <td>{item.requester}</td>
                        <td>
                          {checked && state?.issue && (
                            <p role="alert" className={styles.slackSendError}>
                              {state.issue}
                            </p>
                          )}
                          {checked && state?.needsAssignment ? (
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
                                        person.id === state.lockedDirectorId ||
                                        person.id === state.testDirectorId,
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
                                {saving === item.key
                                  ? "Saving…"
                                  : "Save Director"}
                              </button>
                            </div>
                          ) : (
                            <span>
                              {preparation?.directors.find(
                                (person) => person.id === state?.directorId,
                              )?.name ||
                                state?.directorId ||
                                "Assignment required"}
                            </span>
                          )}
                        </td>
                        <td>RM {item.amount.toFixed(2)}</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {step === "REVIEW" && (
        <div className={styles.slackReviewBody}>
          {loading && <p role="status">Loading Director assignments…</p>}
          {!loading && !ready && (
            <p role="alert" className={styles.slackSendError}>
              Some payments need an assignment or are no longer available.{" "}
              <button type="button" onClick={() => setStep("CHOOSE")}>
                Check Directors
              </button>
            </p>
          )}
          <p className={styles.flowDirectorNames}>
            Directors:{" "}
            {[
              ...new Set(
                selected.map((item) => {
                  const id = preparation?.items.find(
                    (r) => r.key === item.key,
                  )?.directorId;
                  return (
                    preparation?.directors.find((d) => d.id === id)?.name ||
                    "Assignment required"
                  );
                }),
              ),
            ].join(", ")}
          </p>
          <section
            className={styles.slackPreview}
            aria-label="Slack payment list preview"
          >
            <strong>
              Estuary <small>Preview</small>
            </strong>
            <h3>
              {fixedSelection
                ? "Bulk payment waiting for bank approval"
                : "Payments in M2U to approve"}{" "}
              · {selected.length} payments · RM{" "}
              {(
                selected.reduce(
                  (sum, item) => sum + Math.round(item.amount * 100),
                  0,
                ) / 100
              ).toFixed(2)}
            </h3>
            {[...new Set(selected.map((item) => item.type))].map((type) => (
              <div key={type}>
                <h4>{type}</h4>
                <ul>
                  {selected
                    .filter((item) => item.type === type)
                    .map((item) => (
                      <li key={item.key}>
                        {item.reference}
                        {item.beneficiaryName
                          ? ` · ${item.beneficiaryName}`
                          : ""}{" "}
                        · RM {item.amount.toFixed(2)}
                      </li>
                    ))}
                </ul>
              </div>
            ))}
            <div
              className={styles.previewActions}
              aria-label="Slack button preview"
            >
              <span>✓ Approved in bank</span>
              <span>Return to Finance</span>
            </div>
          </section>
          <p className={styles.editorNotice}>
            Sending does not approve payments. The assigned Director records the
            bank decision in Slack. Lists for different Directors are sent
            separately.
          </p>
        </div>
      )}
      <p className={styles.editorTotal}>
        {selected.length} payments · RM{" "}
        {selected.reduce((sum, item) => sum + item.amount, 0).toFixed(2)}
      </p>
      {!fixedSelection && (
        <p className={styles.editorNotice}>
          Save Director updates a missing stored assignment. Sending does not
          approve payments.
        </p>
      )}
      {error && (
        <p role="alert" className={styles.slackSendError}>
          {error}
        </p>
      )}
      <footer>
        {step === "REVIEW" && (
          <button
            type="button"
            disabled={sending || Boolean(saving)}
            onClick={() => setStep("CHOOSE")}
          >
            {fixedSelection ? "Check Directors" : "← Back to selection"}
          </button>
        )}
        <button
          type="button"
          disabled={sending || Boolean(saving)}
          onClick={onClose}
        >
          Cancel
        </button>
        {step === "CHOOSE" ? (
          <button
            type="button"
            disabled={!ready || loading || sending || Boolean(saving)}
            onClick={() => {
              setError("");
              setStep("REVIEW");
            }}
          >
            Review {selected.length} payments →
          </button>
        ) : (
          <button
            type="button"
            disabled={!ready || loading || sending || Boolean(saving)}
            onClick={() => void send()}
          >
            {sending ? "Sending…" : `Send ${selected.length} to Slack`}
          </button>
        )}
      </footer>
    </dialog>,
    document.body,
  );
}

export {
  FinancePaymentMethodDialog,
  populateMaybankTemplate,
} from "./finance-payment-method-dialog";
export type { FinanceBankReviewItem } from "./finance-payment-method-dialog";
