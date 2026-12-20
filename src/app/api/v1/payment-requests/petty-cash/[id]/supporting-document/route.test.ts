import { beforeEach, expect, it, vi } from "vitest";

const { auth, readDocument } = vi.hoisted(() => ({ auth: vi.fn(), readDocument: vi.fn() }));
vi.mock("@/auth", () => ({ auth }));
vi.mock("@/data/payment-requests/petty-cash/prisma-repository", () => ({
  readPettyCashSupportingDocument: readDocument,
}));

import { GET } from "./route";

const user = { userId: "staff-1", organizationId: "org-1" };
function requestDocument() {
  return GET(new Request("http://localhost/petty-cash/pc-1/supporting-document"), {
    params: Promise.resolve({ id: "pc-1" }),
  });
}

beforeEach(() => vi.resetAllMocks());

it("requires a session before looking up the document", async () => {
  expect((await requestDocument()).status).toBe(401);
  expect(readDocument).not.toHaveBeenCalled();
});

it("serves the document to an authorized user with private caching", async () => {
  auth.mockResolvedValue({ user });
  readDocument.mockResolvedValue({
    bytes: Buffer.from("%PDF-1.7"),
    fileName: "Supplier quote.pdf",
    mimeType: "application/pdf",
  });

  const response = await requestDocument();
  expect(response.status).toBe(200);
  expect(response.headers.get("Content-Type")).toBe("application/pdf");
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(await response.text()).toBe("%PDF-1.7");
  expect(readDocument).toHaveBeenCalledExactlyOnceWith("pc-1", user);
});
