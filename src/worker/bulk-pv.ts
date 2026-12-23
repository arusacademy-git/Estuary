import { deliverNextBulkVoucherNotice, runNextBulkVoucherJob } from "@/data/payment-vouchers/bulk-voucher-job";
import { prisma } from "@/lib/db/prisma";

const worker = globalThis as typeof globalThis & { estuaryBulkVoucherWorker?: boolean };

export function startBulkVoucherWorker() {
  if (worker.estuaryBulkVoucherWorker) return;
  worker.estuaryBulkVoucherWorker = true;
  poll(runNextBulkVoucherJob, 5000);
  poll(deliverNextBulkVoucherNotice, 2000);
  poll(() => prisma.jobQueue.deleteMany({
    where: { job_type: "PV_PRIVATE_SHEET", available_at: { lt: new Date() } },
  }), 60_000);
}

function poll(task: () => Promise<unknown>, interval: number) {
  let busy = false;
  setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      await task();
    } catch (error) {
      console.error("Bulk PV background work failed", error);
    } finally {
      busy = false;
    }
  }, interval).unref();
}
