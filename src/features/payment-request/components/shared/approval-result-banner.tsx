"use client";

import styles from "./approval-result-banner.module.css";

export type ApprovalResult = {
    tone: "success" | "warning" | "error";
    title: string;
    detail?: string;
};

export function ApprovalResultBanner({
    result,
    onDismiss,
}: {
    result: ApprovalResult;
    onDismiss: () => void;
}) {
    return (
        <div
            aria-live="polite"
            className={styles.banner}
            data-tone={result.tone}
            role={result.tone === "error" ? "alert" : "status"}
        >
            <span aria-hidden="true" className={styles.icon}>
                {result.tone === "success"
                    ? "✓"
                    : result.tone === "warning"
                        ? "!"
                        : "×"}
            </span>
            <p>
                <strong>{result.title}</strong>
                {result.detail && <span> · {result.detail}</span>}
            </p>
            <button onClick={onDismiss} type="button">
                Dismiss
            </button>
        </div>
    );
}
