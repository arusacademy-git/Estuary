import { z } from "zod";
import { auth } from "@/auth";
import {
  getPaymentWorkflowSettingsForAdmin,
  saveInvoiceManagerApprovalSetting,
} from "@/data/administration/prisma-admin-repository";
import { dataResponse } from "@/lib/api/response";
export const dynamic = "force-dynamic";
const schema = z
  .object({
    paymentType: z.enum(["INVOICE_PAYMENT", "CASH_ADVANCE", "PETTY_CASH"]),
    managerApprovalEnabled: z.boolean(),
    expectedManagerApprovalEnabled: z.boolean(),
  })
  .strict();
function failure(error: unknown) {
  const message =
    error instanceof Error
      ? error.message
      : "Payment approval settings are unavailable.";
  return Response.json(
    { message },
    {
      status:
        message === "Administrator access required."
          ? 403
          : message.includes("settings changed")
            ? 409
            : 503,
    },
  );
}
export async function GET() {
  const actor = (await auth())?.user;
  if (!actor)
    return Response.json({ message: "Sign in required." }, { status: 401 });
  if (!actor.isAdministrator)
    return Response.json(
      { message: "Administrator access required." },
      { status: 403 },
    );
  try {
    return dataResponse(await getPaymentWorkflowSettingsForAdmin(actor));
  } catch (error) {
    return failure(error);
  }
}
export async function PUT(request: Request) {
  const actor = (await auth())?.user;
  if (!actor)
    return Response.json({ message: "Sign in required." }, { status: 401 });
  if (!actor.isAdministrator)
    return Response.json(
      { message: "Administrator access required." },
      { status: 403 },
    );
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      {
        message:
          "Only Invoice, Cash Advance and Petty Cash Manager approval settings are available. Reload and try again.",
      },
      { status: 400 },
    );
  try {
    return dataResponse(
      await saveInvoiceManagerApprovalSetting(
        actor,
        parsed.data.managerApprovalEnabled,
        parsed.data.expectedManagerApprovalEnabled,
        parsed.data.paymentType,
      ),
    );
  } catch (error) {
    return failure(error);
  }
}
