import Link from "next/link";

import type { PaymentVoucherRecord } from "@/domain/payment-vouchers/types";
import styles from "./payment-voucher-correction-card.module.css";

function date(value: string) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-MY", { day: "2-digit", month: "short", year: "numeric" });
}

export function PaymentVoucherCorrectionCard({
  canAmend: _canAmend,
  directorName,
  voucher,
}: {
  canAmend: boolean;
  directorName: string;
  voucher: PaymentVoucherRecord;
}) {
  void _canAmend;
  if (voucher.status !== "REJECTED") return null;

  return (
    <section className={styles.card}>
      <header>
        <strong>Rejected</strong>
        <span>Action required</span>
      </header>
      <div className={styles.meta}>
        Rejected by {voucher.rejectedByRole === "FINANCE" ? "Finance" : directorName} ·{" "}
        {date(voucher.updatedAt)}
      </div>
      <p className={styles.remark}>
        <strong>Rejection reason:</strong> {voucher.rejectionRemarks || "This request is closed."}
      </p>
      <p>This Payment Voucher is closed for audit. Submit a new form if payment is still needed.</p>
      <Link href="/beta/payment-vouchers/new">Request a new Payment Voucher →</Link>
    </section>
  );
}
