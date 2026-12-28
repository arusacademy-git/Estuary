"use client";

import Link from "next/link";
import styles from "./approval-result-banner.module.css";

export type ApprovalResult = {
    tone: "success" | "warning" | "error" | "info";
    title: string;
    detail?: string;
};

/** Carry only record identity; My Requests reads the actual owned record for its message. */
export function requestFeedbackHref(type: string, request?: string | string[], feedback = "submitted") {
    const query = new URLSearchParams({ scope: "mine", type, feedback });
    if (Array.isArray(request)) {
        if (request.length) query.set("requests", request.slice(0, 100).join(","));
    } else if (request) query.set("request", request);
    if (feedback === "draft") query.set("summary", "DRAFT");
    return `/beta/payment-records?${query}`;
}

type BannerAction = { label: string } & ({ href: string; onClick?: never } | { onClick: () => void; href?: never });

export function ApprovalResultBanner({ result, onDismiss, variant = "standalone", action }: {
    result: ApprovalResult;
    onDismiss: () => void;
    variant?: "standalone" | "inline";
    action?: BannerAction;
}) {
    return (
        <div aria-live={result.tone === "error" ? "assertive" : "polite"}
            className={styles.banner} data-tone={result.tone} data-variant={variant}
            role={result.tone === "error" ? "alert" : "status"}>
            <span aria-hidden="true" className={styles.icon}>
                {result.tone === "success" ? "✓" : result.tone === "info" ? "i" : result.tone === "warning" ? "!" : "×"}
            </span>
            <p><strong>{result.title}</strong>{result.detail && <span> {result.detail}</span>}</p>
            <div className={styles.actions}>
                {action && (action.href ? <Link className={styles.action} href={action.href}>{action.label}</Link>
                    : <button className={styles.action} onClick={action.onClick} type="button">{action.label}</button>)}
                <button aria-label={variant === "inline" ? "Dismiss message" : undefined} className={styles.dismiss} onClick={onDismiss} type="button">
                    {variant === "inline" ? "×" : "Dismiss"}
                </button>
            </div>
        </div>
    );
}
