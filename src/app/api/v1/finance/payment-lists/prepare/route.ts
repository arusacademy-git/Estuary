import { z } from "zod";
import { auth } from "@/auth";
import {
  prepareFinancePaymentList,
  assignMissingPaymentDirector,
} from "@/features/payment-request/finance-slack/finance-payment-list-preparation";
const key = z.object({
  key: z.string().min(1),
  type: z.enum(["PV", "INV", "TA", "CA", "PC", "CL"]),
});
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user)
    return Response.json({ message: "Sign in as Finance." }, { status: 401 });
  const parsed = z
    .object({ items: z.array(key).min(1).max(500) })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      { message: "Choose valid payments." },
      { status: 400 },
    );
  try {
    return Response.json({
      data: await prepareFinancePaymentList(session.user, parsed.data.items),
    });
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error
            ? error.message
            : "Could not prepare payment list.",
      },
      { status: 409 },
    );
  }
}
export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user)
    return Response.json({ message: "Sign in as Finance." }, { status: 401 });
  const parsed = key
    .extend({ directorId: z.string().min(1) })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      { message: "Choose a valid payment and Director." },
      { status: 400 },
    );
  try {
    return Response.json({
      data: await assignMissingPaymentDirector(
        session.user,
        parsed.data,
        parsed.data.directorId,
      ),
    });
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error ? error.message : "Could not assign Director.",
      },
      { status: 409 },
    );
  }
}
