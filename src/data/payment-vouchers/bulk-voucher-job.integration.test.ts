import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const deps = vi.hoisted(() => {
  const dir = process.env.ESTUARY_BULK_TEST_DEPS;
  if (dir) {
    process.env.DATABASE_URL = "postgresql://postgres:postgres@127.0.0.1:18643/postgres?connection_limit=1&pool_timeout=30";
    delete process.env.SLACK_BOT_TOKEN;
    delete process.env.SLACK_TEST_CHANNEL_ID;
  }
  return dir;
});
vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/slack/request-thread", () => ({ deliverSlackRequestNotice: vi.fn() }));

import { prisma } from "@/lib/db/prisma";
import { startBulkVoucherJob, getBulkVoucherJob, processBulkVoucherJob, runNextBulkVoucherJob, bulkVoucherSheetStatuses, canSubmitBulkVouchers } from "./bulk-voucher-job";
import { readPrivatePvSheet } from "./private-sheet-transfer";
import { bulkVoucherSheetKey } from "@/domain/payment-vouchers/bulk-voucher-job";
import { GET as sheetStatus, POST as sendSheet } from "@/app/api/v1/payment-vouchers/bulk/google-sheet/transfer/route";
import { issuePvSheetCode } from "@/lib/auth/pv-sheet-code";
import { createPaymentVoucherInDatabase } from "./prisma-payment-voucher-repository";

describe.skipIf(!deps)("Bulk PV with disposable PostgreSQL", () => {
  const actor = { userId: "bulk-fixture-manager", organizationId: "bulk-fixture-org", primaryRole: "manager" };
  const directorId = "bulk-fixture-director";
  const sourceUrl = "https://docs.google.com/spreadsheets/d/isolated-test-fixture/edit?gid=42";
  let db: { exec(sql: string): Promise<unknown>; close(): Promise<void> } | undefined;
  let server: { start(): Promise<void>; stop(): Promise<void> } | undefined;

  beforeAll(async () => {
    const local = createRequire(path.join(deps!, "package.json"));
    const { PGlite } = local("@electric-sql/pglite");
    const { PGLiteSocketServer } = local("@electric-sql/pglite-socket");
    const fixture: NonNullable<typeof db> = await PGlite.create();
    db = fixture;
    const migrations = (await readdir("prisma/migrations", { withFileTypes: true }))
      .filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
    for (const dirname of migrations) {
      await fixture.exec(await readFile(path.join("prisma/migrations", dirname, "migration.sql"), "utf8"));
    }
    const socket: NonNullable<typeof server> = new PGLiteSocketServer({ db, host: "127.0.0.1", port: 18643 });
    server = socket;
    await socket.start();
    await prisma.organization.create({ data: { id: actor.organizationId, name: "Isolated Dummy Org", registration_no: "TEST", registered_address: "Fixture" } });
    for (const [id, role] of [[actor.userId, null], [directorId, "DIRECTOR"]] as const) {
      await prisma.user.create({ data: { id, email: id + "@example.invalid", name: id } });
      await prisma.userOrgMembership.create({ data: { user_id: id, organization_id: actor.organizationId, membership_status: "ACTIVE", ...(role ? { roles: { create: { role } } } : {}) } });
    }
    const project = await prisma.project.create({ data: { organization_id: actor.organizationId, code: "PILOT-A", name: "Dummy", subprojects: { create: { suffix: "TRAVEL", name: "Dummy" } } } });
    await prisma.project.create({
      data: { organization_id: actor.organizationId, code: "PILOT-B", name: "Other project" },
    });
    const manager = await prisma.userOrgMembership.findFirstOrThrow({ where: { user_id: actor.userId } });
    await prisma.projectManagerAssignment.create({ data: { project_id: project.id, membership_id: manager.id } });
    await prisma.glAccount.create({ data: { organization_id: actor.organizationId, code: "900-001", name: "Dummy" } });
  }, 90_000);

  afterAll(async () => {
    vi.unstubAllEnvs();
    await prisma.$disconnect();
    await server?.stop();
    await db?.close();
  }, 30_000);

  it("creates 100 PVs, deduplicates a reordered Sheet, and recovers unfinished work", async () => {
    const voucher = {
      recipientEmail: "", recipientIc: "010101010101", recipientIsMalaysian: true,
      division: "PILOT-A", projectSubCode: "TRAVEL", directorId, pvDate: "2026-12-23",
      paymentMethod: "Cash", purpose: "TEST ONLY", fromGoogleSheet: true, submitForApproval: true,
      lines: [{ accountCode: "900-001", quantity: 1, unitAmount: 10, taxAmount: 0, description: "Fixture" }],
    };
    const row = (recipientName: string) => ({ voucher: { ...voucher, recipientName }, sourceRowKey: randomUUID() });
    const rows = Array.from({ length: 100 }, (_, i) => row(`Dummy ${i}`));
    const sheetKey = bulkVoucherSheetKey(sourceUrl);
    const anotherUser = { ...actor, userId: "different-user" };
    vi.stubEnv("AUTH_SECRET", "disposable-pv-sheet-test-secret");
    const transferUrl = "https://estuary.example/api/v1/payment-vouchers/bulk/google-sheet/transfer";
    const headers = { Authorization: `Bearer ${await issuePvSheetCode(actor, "transfer")}` };
    expect(await canSubmitBulkVouchers(actor)).toBe(true);
    expect(await canSubmitBulkVouchers({ ...actor, userId: directorId })).toBe(true);
    expect((await sendSheet(new Request(transferUrl, { headers, method: "POST", body: JSON.stringify({ url: sourceUrl, csv: "fixture,only" }) }))).status).toBe(200);
    expect(await readPrivatePvSheet(actor, sheetKey)).toBe("fixture,only");
    expect(await readPrivatePvSheet(anotherUser, sheetKey)).toBeNull();
    const start = (entries: typeof rows) => startBulkVoucherJob(actor, { requestId: randomUUID(), sourceUrl, rows: entries });
    const initialTime = performance.now();
    const job = await start(rows);
    await Promise.all([processBulkVoucherJob(actor, job.id), processBulkVoucherJob(actor, job.id)]);
    const completed = await getBulkVoucherJob(actor, job.id);
    expect(completed?.status).toBe("COMPLETE");
    expect(new Set(completed?.items.map(({ voucherNumber }: { voucherNumber?: string }) => voucherNumber)).size).toBe(100);
    expect(await prisma.submission.count()).toBe(100);
    expect(await bulkVoucherSheetStatuses(actor, sheetKey)).toHaveLength(100);
    const statusRequest = () => new Request(`${transferUrl}?url=${encodeURIComponent(sourceUrl)}`, { headers });
    const statuses = await sheetStatus(statusRequest());
    expect(statuses.status).toBe(200);
    expect((await statuses.json()).statuses).toHaveLength(100);
    console.log(`100 dummy PVs written in ${Math.round(performance.now() - initialTime)} ms.`);

    const repeat = await start(rows.slice().reverse());
    await processBulkVoucherJob(actor, repeat.id);
    expect((await getBulkVoucherJob(actor, repeat.id))?.items[0].voucherNumber).toBe(completed?.items[99].voucherNumber);
    expect(await prisma.submission.count()).toBe(100);

    const pending = await start([rows[0], row("Retry fixture")]);
    const account = await prisma.glAccount.findFirstOrThrow();
    await prisma.glAccount.update({ where: { id: account.id }, data: { is_active: false } });
    await processBulkVoucherJob(actor, pending.id);
    expect((await getBulkVoucherJob(actor, pending.id))?.items.map((item: { voucherNumber?: string; error?: string }) => [Boolean(item.voucherNumber), Boolean(item.error)])).toEqual([[true, false], [false, true]]);
    await prisma.glAccount.update({ where: { id: account.id }, data: { is_active: true } });
    await processBulkVoucherJob(actor, pending.id, true);
    expect((await getBulkVoucherJob(actor, pending.id))?.status).toBe("COMPLETE");
    expect(await prisma.submission.count()).toBe(101);

    const interrupted = await start([row("Resume fixture")]);
    await prisma.jobQueue.update({ where: { id: interrupted.id }, data: { status: "RUNNING", locked_by: "stopped fixture worker", locked_at: new Date(Date.now() - 200_000) } });
    await runNextBulkVoucherJob();
    expect((await getBulkVoucherJob(actor, interrupted.id))?.status).toBe("COMPLETE");
    expect(await prisma.submission.count()).toBe(102);
    expect(await getBulkVoucherJob(anotherUser, job.id)).toBeNull();

    for (const division of ["PILOT-A", "PILOT-B"]) {
      const single = await createPaymentVoucherInDatabase(
        {
          ...voucher,
          recipientName: "Single test recipient",
          organizationId: actor.organizationId,
          submitterId: actor.userId,
          division,
          projectManagerId: division === "PILOT-A" ? actor.userId : undefined,
        },
        true,
        false,
        undefined,
        actor,
      );
      expect(single).toMatchObject({ status: "PENDING_DIRECTOR_APPROVAL", directorId });
      expect(single.projectManagerId).toBe(division === "PILOT-A" ? actor.userId : undefined);
    }

    await prisma.projectManagerAssignment.updateMany({ data: { is_active: false } });
    expect(await canSubmitBulkVouchers(actor)).toBe(false);
    expect((await sheetStatus(statusRequest())).status).toBe(401);
  }, 120_000);
});
