export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production" ||
      process.env.NEXT_PHASE === "phase-production-build" || !process.env.DATABASE_URL) return;
  const { startBulkVoucherWorker } = await import("./worker/bulk-pv");
  startBulkVoucherWorker();
}
