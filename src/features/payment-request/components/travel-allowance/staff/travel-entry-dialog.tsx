"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import styles from "./travel-allowance.module.css";

export function TravelEntryDialog({
  children,
  onCancel,
  onSave,
  total,
  canAddAnother,
  title,
}: {
  children: ReactNode;
  onCancel: () => void;
  onSave: (another: boolean) => void;
  total: string;
  canAddAnother: boolean;
  title: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      dialog?.close();
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);
  if (typeof document === "undefined") return null;
  return createPortal(
    <dialog
      ref={dialogRef}
      className={styles.entryDialog}
      aria-labelledby="travel-entry-title"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <header className={styles.dialogHeader}>
        <div>
          <small>TRAVEL ENTRY</small>
          <h2 id="travel-entry-title">{title}</h2>
          <p>One travel date, who travelled and which meals to claim.</p>
        </div>
        <button
          type="button"
          aria-label="Close travel entry"
          onClick={onCancel}
        >
          ×
        </button>
      </header>
      <div className={styles.dialogBody}>{children}</div>
      <footer className={styles.dialogFooter}>
        <div>
          Entry total <strong>{total}</strong>
        </div>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          disabled={!canAddAnother}
          onClick={() => onSave(true)}
        >
          Save &amp; add another
        </button>
        <button
          type="button"
          className={styles.dialogSave}
          onClick={() => onSave(false)}
        >
          Save entry
        </button>
      </footer>
    </dialog>,
    document.body,
  );
}
