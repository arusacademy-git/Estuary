import { deliverNextBulkVoucherNotice, runNextBulkVoucherJob } from "@/data/payment-vouchers/bulk-voucher-job";

const worker = globalThis as typeof globalThis & { estuaryBulkVoucherWorker?: boolean };

export function startBulkVoucherWorker() {
  if (worker.estuaryBulkVoucherWorker) return;
  worker.estuaryBulkVoucherWorker = true;
  poll(runNextBulkVoucherJob, 5000);
  poll(deliverNextBulkVoucherNotice, 2000);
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
