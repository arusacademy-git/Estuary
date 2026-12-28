import styles from "./finance-pending-processing.module.css";

export function FinanceCurrentNextProcess({
  title,
  copy,
  status,
  reconciliation = false,
}: {
  title: string;
  copy: string;
  status: string;
  reconciliation?: boolean;
}) {
  const stages = [
    {
      key: "processing",
      title: "Finance processing",
      copy: "Finance checks the details and processes the payment in Maybank2u Biz.",
    },
    {
      key: "director",
      title: "Waiting for Director",
      copy: "The payment was processed and is waiting for bank approval.",
    },
    {
      key: "bank",
      title: "Approved in bank",
      copy: "The Director approved the payment in Maybank2u Biz.",
    },
    {
      key: "proof",
      title: "Transaction proof uploaded",
      copy: "Finance closes the payment and sends the receipt to the requester.",
    },
    ...(reconciliation
      ? [
          {
            key: "reconciliation",
            title: "Reconciliation",
            copy: "The requester submits receipts and balance details; Finance verifies the reconciliation.",
          },
        ]
      : []),
    {
      key: "complete",
      title: "Completed",
      copy: "The payment record is complete and has left the Finance queue.",
    },
  ];
  const currentIndex = financeStageIndex(status, reconciliation);

  return (
    <section className={styles.financeWorkflow}>
      <header>
        <span>Finance workflow</span>
        <strong>{title}</strong>
        <p>{copy}</p>
      </header>
      <ol>
        {stages.map((stage, index) => {
          const state =
            index < currentIndex
              ? "complete"
              : index === currentIndex
                ? "active"
                : "pending";
          return (
            <li data-state={state} key={stage.key}>
              <i aria-hidden="true">{state === "complete" ? "✓" : ""}</i>
              <div>
                <strong>{stage.key === "proof" && state === "active" ? "Upload transaction proof" : stage.title}</strong>
                <span>{stage.copy}</span>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function financeStageIndex(status: string, reconciliation: boolean) {
  if (["COMPLETED", "PAID", "RECONCILED"].includes(status))
    return reconciliation ? 6 : 5;
  if (
    reconciliation &&
    ["PENDING_RECONCILIATION", "PENDING_FINANCE_RECONCILIATION", "RECON_PENDING_CHILD_CLOSURE"].includes(
      status,
    )
  )
    return 4;
  if (status === "TRANSACTION_PROOF_UPLOADED") return 4;
  if (["FINANCE_VERIFIED", "APPROVED_IN_BANK"].includes(status)) return 3;
  if (["PAYMENT_PROCESSED", "PENDING_DIRECTOR_BANK_APPROVAL"].includes(status))
    return 1;
  return 0;
}
