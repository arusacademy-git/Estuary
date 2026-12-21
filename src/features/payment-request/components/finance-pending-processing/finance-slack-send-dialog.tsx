"use client";
import { useEffect, useRef, useState } from "react";
import type { FinanceBankGroup } from "@/data/dashboard/finance-dashboard-api";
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
}: {
  items: FinancePaymentListItem[];
  financeId: string;
  onClose: () => void;
  onSent: () => void;
  initialIncludedKeys?: string[];
  fixedSelection?: boolean;
  startInReview?: boolean;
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
          <span>Send to Director</span>
          <h2 id="finance-slack-editor-title">
            {step === "CHOOSE"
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
      <ol className={styles.flowSteps}>
        <li data-active={step === "CHOOSE"}>1 · Choose payments</li>
        <li data-active={step === "REVIEW"}>2 · Review &amp; send</li>
      </ol>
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
              I have {selected.length} payments in M2U to approve · RM{" "}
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
                        {item.reference} · RM {item.amount.toFixed(2)}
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

export type FinanceBankReviewItem = FinancePaymentListItem & {
  beneficiaryName?: string;
  bankName?: string;
  bankAccountNumber?: string;
};
function amountInCents(value: string): number | null {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value.trim())) return null;
  const [whole, fraction = ""] = value.trim().split(".");
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(result) ? result : null;
}
export function FinancePaymentMethodDialog({
  items,
  onClose,
  onContinue,
  onReserve,
  onCancelGroup,
  initialGroup,
}: {
  items: FinanceBankReviewItem[];
  onClose: () => void;
  onContinue: (
    method: "individual" | "bulk",
    id: string,
    keys: string[],
    count: number,
    totalCents: number,
  ) => Promise<void>;
  onReserve: (
    method: "individual" | "bulk",
    requestKey: string,
  ) => Promise<{ id: string; status: string }>;
  onCancelGroup: (id: string) => Promise<void>;
  initialGroup?: FinanceBankGroup;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const operationKey = useRef(crypto.randomUUID());
  const [reservation, setReservation] = useState<string | null>(
    initialGroup?.id ?? null,
  );
  const [busy, setBusy] = useState(false);
  const [acceptedKeys, setAcceptedKeys] = useState(
    items.map((item) => item.key),
  );
  const accepted = items.filter((item) => acceptedKeys.includes(item.key));
  const acceptedCents = accepted.reduce(
    (sum, item) => sum + Math.round(item.amount * 100),
    0,
  );
  async function reserve() {
    if (reservation) return reservation;
    const group = await onReserve(method, operationKey.current);
    if (group.status !== "RESERVED")
      throw new Error(
        "This group has already advanced. Resume it from By batch.",
      );
    setReservation(group.id);
    return group.id;
  }
  async function exportGroup() {
    setBusy(true);
    setError("");
    try {
      await reserve();
      const link = document.createElement("a");
      link.href = "/templates/maybank/Payment_Template.xlsx";
      link.download = "Payment_Template.xlsx";
      link.click();
      setUploadStep(true);
      setConfirmed(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not reserve the group.");
    } finally {
      setBusy(false);
    }
  }
  async function confirmGroup() {
    setBusy(true);
    setError("");
    try {
      const id = await reserve();
      await onContinue(
        method,
        id,
        acceptedKeys,
        accepted.length,
        acceptedCents,
      );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not confirm bank processing.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function cancelGroup() {
    if (!reservation) return onClose();
    if (
      !window.confirm(
        "Cancel this group only if the bank accepted no payments. If any payment was accepted, record its bank outcome instead. Cancel the unpaid group?",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      await onCancelGroup(reservation);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not cancel group.");
    } finally {
      setBusy(false);
    }
  }
  const [method, setMethod] = useState<"individual" | "bulk">(
      initialGroup?.method ?? "individual",
    ),
    [uploadStep, setUploadStep] = useState(initialGroup?.method === "bulk"),
    [confirmed, setConfirmed] = useState(false),
    [bankCount, setBankCount] = useState(""),
    [bankTotal, setBankTotal] = useState(""),
    [error, setError] = useState("");
  const cents = items.reduce(
      (sum, item) => sum + Math.round(item.amount * 100),
      0,
    ),
    total = (cents / 100).toFixed(2);
  const templateEligible =
    items.length > 0 &&
    items.length <= 100 &&
    cents <= 25000000 &&
    items.every((item) => Math.round(item.amount * 100) >= 100);
  const matches =
    /^\d+$/.test(bankCount) &&
    Number(bankCount) === accepted.length &&
    accepted.length > 0 &&
    amountInCents(bankTotal) === acceptedCents;
  useEffect(() => {
    const dialog = ref.current,
      previous = document.activeElement as HTMLElement | null,
      overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog?.showModal();
    return () => {
      dialog?.close();
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);
  function changeMethod(next: "individual" | "bulk") {
    setMethod(next);
    setUploadStep(false);
    setConfirmed(false);
    setBankCount("");
    setBankTotal("");
    setError("");
  }
  if (typeof document === "undefined") return null;
  return createPortal(
    <dialog
      ref={ref}
      className={`${styles.slackModal} ${styles.paymentMethodDialog}`}
      aria-labelledby="finance-method-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <header>
        <div>
          <span>Bank payment steps</span>
          <h2 id="finance-method-title">
            Process {items.length} payments · RM {total}
          </h2>
          <p>
            Complete the bank payment steps, then review the list for the
            Director.
          </p>
        </div>
        <button
          type="button"
          aria-label="Close bank payment steps"
          disabled={busy}
          onClick={onClose}
        >
          ×
        </button>
      </header>
      <ol className={styles.flowSteps}>
        <li>✓ Choose payments</li>
        <li data-active={!uploadStep}>
          {method === "bulk"
            ? "2 · Prepare Maybank workbook"
            : "2 · Pay in Maybank2u Biz"}
        </li>
        <li data-active={uploadStep}>
          3 · {method === "bulk" ? "Upload & confirm" : "Send to Director"}
        </li>
      </ol>
      <p className={styles.editorNotice}>
        The verified requests remain pending until you confirm bank processing.
        Sending to Slack is a separate step; only the assigned Director confirms
        bank approval.
      </p>
      {reservation && (
        <p className={styles.editorNotice}>
          Bank group {reservation} · saved. Membership is fixed. Close to resume
          later from By batch.
        </p>
      )}
      {!uploadStep && (
        <>
          <div className={styles.flowTable}>
            <table>
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Type</th>
                  <th>Beneficiary</th>
                  <th>Bank account</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.key}>
                    <td>
                      <strong>{item.reference}</strong>
                    </td>
                    <td>{item.type}</td>
                    <td>
                      {item.beneficiaryName || "Finance to verify"}
                      <small>Requester: {item.requester}</small>
                    </td>
                    <td>
                      {item.bankName || "Finance to verify"}
                      <small>
                        {item.bankAccountNumber || "Account not recorded"}
                      </small>
                    </td>
                    <td>RM {item.amount.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th colSpan={4}>Total</th>
                  <th>RM {total}</th>
                </tr>
              </tfoot>
            </table>
          </div>
          <fieldset
            className={styles.methodChoices}
            disabled={busy || Boolean(reservation)}
          >
            <legend>How will you pay these requests in Maybank2u Biz?</legend>
            <label data-selected={method === "individual"}>
              <input
                type="radio"
                name="bank-method"
                checked={method === "individual"}
                onChange={() => changeMethod("individual")}
              />
              <span>
                <strong>One by one</strong>
                <small>Pay each payment in Maybank2u Biz as usual</small>
              </span>
            </label>
            <label data-selected={method === "bulk"}>
              <input
                type="radio"
                name="bank-method"
                checked={method === "bulk"}
                onChange={() => changeMethod("bulk")}
              />
              <span>
                <strong>Bulk upload</strong>
                <small>Complete the Maybank XLSX workbook</small>
              </span>
            </label>
          </fieldset>
          {method === "individual" ? (
            <>
              {!reservation && (
                <p className={styles.editorNotice}>
                  Prepare these verified requests before making payments in
                  Maybank2u Biz. This saves the group and checks that the
                  requests are still ready.
                </p>
              )}
              {reservation && (
                <>
                  <div className={styles.bankInstructions}>
                    <p>
                      <b>1</b> Pay each request in Maybank2u Biz as Maker.
                    </p>
                    <p>
                      <b>2</b> Keep each request reference with its bank
                      payment.
                      <button
                        type="button"
                        onClick={() =>
                          void navigator.clipboard
                            .writeText(
                              items.map((item) => item.reference).join("\n"),
                            )
                            .catch(() =>
                              setError(
                                "Could not copy references. Copy them from the table.",
                              ),
                            )
                        }
                      >
                        Copy IDs
                      </button>
                    </p>
                  </div>
                  <label className={styles.bankConfirmation}>
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(e) => setConfirmed(e.target.checked)}
                    />
                    I checked every request and completed each payment in
                    Maybank2u Biz.
                  </label>
                </>
              )}
            </>
          ) : (
            <section className={styles.workbookInstructions}>
              <h3>Maybank workbook</h3>
              <p>
                Download the blank template and complete its payment details in
                Excel. ID Type and ID Number are filled manually by Finance.
                Keep the bank and ID dropdowns.
              </p>
              <p>
                Reserve this fixed group before downloading. This download is
                the blank master. Enter the selected payments manually.
              </p>
              <p>
                Review names, bank accounts, references and amounts before
                converting the completed file to CSV for M2U Biz upload.
              </p>
              {!templateEligible && (
                <p role="alert">
                  This supplied template has 100 prepared payment rows, requires
                  at least RM1 per payment and allows up to RM250,000 total.
                  Adjust the group before continuing.
                </p>
              )}
            </section>
          )}
        </>
      )}
      {uploadStep && (
        <>
          <div className={styles.bankInstructions}>
            <p>
              <b>1</b> Complete the workbook and upload the required file in
              Maybank2u Biz.
            </p>
            <p>
              <b>2</b> Compare the accepted payment rows with these requests. Do
              not include rejected rows.
            </p>
          </div>
          <div className={styles.flowTable}>
            <table>
              <thead>
                <tr>
                  <th>Accepted by bank</th>
                  <th>Reference</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.key}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Bank accepted ${item.reference}`}
                        checked={acceptedKeys.includes(item.key)}
                        disabled={busy}
                        onChange={(e) => {
                          setAcceptedKeys((keys) =>
                            e.target.checked
                              ? [...keys, item.key]
                              : keys.filter((key) => key !== item.key),
                          );
                          setConfirmed(false);
                        }}
                      />
                    </td>
                    <td>{item.reference}</td>
                    <td>RM {item.amount.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Report the bank’s accepted rows. Unchecked rows stay in the original
            export history as bank rejected and return to pending; the exported
            membership does not change.
          </p>
          <div className={styles.bankTotals}>
            <div>
              <small>Estuary requests</small>
              <strong>
                {accepted.length} accepted records · RM{" "}
                {(acceptedCents / 100).toFixed(2)}
              </strong>
            </div>
            <label>
              Maybank accepted records
              <input
                inputMode="numeric"
                value={bankCount}
                onChange={(e) => {
                  setBankCount(e.target.value);
                  setConfirmed(false);
                }}
              />
            </label>
            <label>
              Maybank accepted total (RM)
              <input
                inputMode="decimal"
                value={bankTotal}
                onChange={(e) => {
                  setBankTotal(e.target.value);
                  setConfirmed(false);
                }}
              />
            </label>
            <span role="status">
              {matches ? "✓ Totals match" : "Count and total must match"}
            </span>
          </div>
          <label className={styles.bankConfirmation}>
            <input
              type="checkbox"
              checked={confirmed}
              disabled={!matches}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            I checked every beneficiary, account, amount and reference; the
            upload accepted the checked payments.
          </label>
          <p className={styles.editorNotice}>
            Match the accepted bank count and total, and check every
            beneficiary. Only the accepted rows will be marked processed and
            sent together to Slack.
          </p>
        </>
      )}
      {error && (
        <p role="alert" className={styles.slackSendError}>
          {error}
        </p>
      )}
      <footer>
        {reservation && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void cancelGroup()}
          >
            Cancel bank group
          </button>
        )}
        {uploadStep && (
          <button
            type="button"
            onClick={() => {
              setUploadStep(false);
              setConfirmed(false);
            }}
          >
            ← Back to workbook
          </button>
        )}
        <button type="button" disabled={busy} onClick={onClose}>
          Cancel
        </button>
        {!reservation || (method === "bulk" && !uploadStep) ? (
          <button
            type="button"
            disabled={busy || (method === "bulk" && !templateEligible)}
            onClick={() => {
              if (method === "bulk") void exportGroup();
              else {
                setBusy(true);
                setError("");
                void reserve()
                  .catch((e) =>
                    setError(
                      e instanceof Error
                        ? e.message
                        : "Could not prepare requests.",
                    ),
                  )
                  .finally(() => setBusy(false));
              }
            }}
          >
            {busy
              ? "Preparing…"
              : method === "bulk"
                ? "Reserve group & download blank XLSX →"
                : "Prepare one-by-one payments →"}
          </button>
        ) : (
          <button
            type="button"
            disabled={
              busy ||
              !confirmed ||
              items.length === 0 ||
              (method === "bulk" && !matches)
            }
            onClick={() => void confirmGroup()}
          >
            {busy
              ? "Saving…"
              : method === "bulk"
                ? "Confirm processed & review Slack →"
                : "Confirm processed & choose Slack payments →"}
          </button>
        )}
      </footer>
    </dialog>,
    document.body,
  );
}
