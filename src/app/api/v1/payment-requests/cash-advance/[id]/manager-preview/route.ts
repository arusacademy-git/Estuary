import { cashAdvanceActor } from "@/data/payment-requests/cash-advance/cash-advance-validation";
import { z } from "zod";
import { previewCashAdvanceByManagerInDatabase } from "@/data/payment-requests/cash-advance/prisma-cash-advance-repository";
import { cashAdvanceError } from "@/data/payment-requests/cash-advance/cash-advance-validation";
import { dataResponse } from "@/lib/api/response";

type Context = { params: Promise<{ id: string }> };

const schema = z.object({
  managerId: z.string().min(1),
});

export async function POST(request: Request, context: Context) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ message: "Manager is required." }, { status: 400 });
  }

  try {
    const { id } = await context.params;
    await cashAdvanceActor(
      decodeURIComponent(id),
      parsed.data.managerId,
      "manager",
    );
    return dataResponse(
      await previewCashAdvanceByManagerInDatabase(
        decodeURIComponent(id),
        parsed.data.managerId,
      ),
    );
  } catch (error) {
    return cashAdvanceError(error, "The Manager preview could not be saved.");
  }
}
