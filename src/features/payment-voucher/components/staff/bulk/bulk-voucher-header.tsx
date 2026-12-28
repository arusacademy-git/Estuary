import styles from "./bulk-payment-voucher.module.css";
type Props = {
  mode: "manual" | "spreadsheet";
  step: 1 | 2 | 3;
  onModeChange?: (mode: "manual" | "spreadsheet") => void;
  onChangeMethod?: () => void;
  onLastSubmission?: () => void;
};
export function BulkVoucherHeader({
  mode,
  step,
  onModeChange,
  onChangeMethod,
  onLastSubmission,
}: Props) {
  return (
    <section className={styles.bulkHeader}>
      <div className={styles.multipleHeaderRow}>
        <div>
          <p className={styles.eyebrow}>
            <b>PV</b> Payment Voucher · Multiple
          </p>
          <h1>Create multiple Payment Vouchers</h1>
          <p className={styles.multipleHeaderCopy}>
            Add vouchers one by one, or import many at once from a Google Sheet. Review them
            together before submitting.
          </p>
        </div>
        <div className={styles.multipleHeaderActions}>
          <span className={styles.multipleDraftBadge}>Draft</span>
          {onLastSubmission && (
            <button type="button" className={styles.changeMethodButton} onClick={onLastSubmission}>
              View last submission
            </button>
          )}
          {onChangeMethod && (
            <button type="button" className={styles.changeMethodButton} onClick={onChangeMethod}>
              Change method
            </button>
          )}
        </div>
      </div>
      <div role="tablist" aria-label="Bulk entry method" className={styles.methodTabs}>
        {(["manual", "spreadsheet"] as const).map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={mode === value}
            aria-controls={value === "manual" ? "manual-entry-panel" : "spreadsheet-upload-panel"}
            id={value === "manual" ? "manual-entry-tab" : "spreadsheet-upload-tab"}
            className={styles.methodTab}
            data-active={mode === value}
            onClick={() => onModeChange?.(value)}
          >
            {value === "manual" ? "Manual Entry" : "Google Sheet Link"}
          </button>
        ))}
      </div>
      {mode === "spreadsheet" && (
        <ol className={styles.googleHeaderProgress} aria-label="Google Sheet import steps">
          {[
            ["Make a copy & fill", "Use the PV template"],
            ["Paste link & choose accounts", "Estuary reads your sheet"],
            ["Review & submit", "Check every voucher"],
          ].map(([title, description], index) => (
            <li
              key={title}
              data-state={index + 1 < step ? "done" : index + 1 === step ? "active" : "waiting"}
              aria-current={index + 1 === step ? "step" : undefined}
            >
              <b>{index + 1 < step ? "✓" : index + 1}</b>
              <div>
                <strong>{title}</strong>
                <span>{description}</span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
