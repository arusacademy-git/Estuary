import { auth } from "@/auth";
import { z } from "zod";
import {
  isSubprojectSuffix,
  InvoiceSubprojectSelectionError,
} from "@/features/administration/subprojects";
import { SubprojectError } from "@/lib/administration/subproject-directory";

import {
  createTravelAllowanceInDatabase,
  listManagerTravelAllowanceSummaries,
  listTravelAllowancesFromDatabase,
} from "@/data/payment-requests/travel-allowance/prisma-repository";
import { dataResponse } from "@/lib/api/response";
import { scheduleSlackRequestNotice } from "@/lib/slack/request-thread";

export const dynamic = "force-dynamic";

const documentSchema = z.object({
  id: z.string().min(1),
  fileName: z.string().min(1),
  mimeType: z.string(),
  size: z.number().int().nonnegative(),
  dataUrl: z.string().min(1),
});

const lineSchema = z
  .object({
    id: z.string().min(1),
    employeeId: z.string().min(1),
    employeeName: z.string().trim().min(1),
    travelDate: z.string().min(1),
    projectName: z.string().trim().min(1),
    projectSubCode: z
      .string()
      .trim()
      .toUpperCase()
      .refine(isSubprojectSuffix, "Choose a valid sub-project code."),
    isOtherProject: z.boolean(),
    entryGroupId: z.string().trim().min(1).optional(),
    reason: z.string().trim().min(1),
    meals: z
      .array(z.enum(["BREAKFAST", "LUNCH", "DINNER"]))
      .max(3)
      .refine(
        (meals) => new Set(meals).size === meals.length,
        "Choose each meal at most once.",
      ),
    specialAllowance: z.number().nonnegative(),
    specialAllowanceReason: z.string().trim().optional(),
  })
  .superRefine((line, context) => {
    if (!line.meals.length && line.specialAllowance <= 0)
      context.addIssue({
        code: "custom",
        path: ["meals"],
        message: "Select a meal or enter a special allowance.",
      });
    if (line.specialAllowance > 0 && !line.specialAllowanceReason)
      context.addIssue({
        code: "custom",
        path: ["specialAllowanceReason"],
        message: "Enter the special allowance reason.",
      });
  });

const createSchema = z.object({
  organizationId: z.string().min(1),
  requestDate: z.string().min(1),
  requesterId: z.string().min(1),
  requesterName: z.string().trim().min(1),
  requesterRole: z.enum(["staff", "manager"]),
  requesterPosition: z.string().trim().min(1),
  contact: z.string().trim().min(1),
  managerApproverId: z.string().min(1).default(""),
  managerApproverIds: z.array(z.string().min(1)).optional(),
  projectDirectorId: z.string().min(1),
  currency: z.literal("MYR"),
  lines: z.array(lineSchema).min(1).max(100),
  supportingDocuments: z.array(documentSchema).max(5),
  supportingDocumentLinks: z.array(z.string().url()).max(20).optional(),
  remarks: z.string().trim().optional(),
});

function databaseError(error: unknown) {
  console.error("Travel Allowance database operation failed.", error);
  return Response.json(
    {
      error: "TRAVEL_ALLOWANCE_DATABASE_ERROR",
      message:
        error instanceof Error
          ? error.message
          : "The Travel Allowance database operation failed.",
    },
    {
      status:
        error instanceof SubprojectError
          ? error.status
          : error instanceof InvoiceSubprojectSelectionError
            ? 400
            : 409,
    },
  );
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return Response.json(
      { message: "Sign in to view Travel Allowances." },
      { status: 401 },
    );
  }
  try {
    const url = new URL(request.url);
    const viewer = {
      role: session.user.primaryRole,
      userId: session.user.userId,
      organizationId: session.user.organizationId,
    };
    if (url.searchParams.get("summary") === "1") {
      if (viewer.role !== "manager") {
        return Response.json(
          { message: "Manager access required." },
          { status: 403 },
        );
      }
      return dataResponse(await listManagerTravelAllowanceSummaries(viewer));
    }
    return dataResponse(
      await listTravelAllowancesFromDatabase({
        ...viewer,
        month: url.searchParams.get("month") ?? undefined,
        includeAll: url.searchParams.get("includeAll") === "1",
        approvalOnly: url.searchParams.get("approvalOnly") === "1",
      }),
    );
  } catch (error) {
    return databaseError(error);
  }
}

export async function POST(request: Request) {
  const user = (await auth())?.user;
  if (!user)
    return Response.json({ message: "Sign in required." }, { status: 401 });
  if (!user.isProjectManager)
    return Response.json(
      {
        message: "Only an active project Manager can request Travel Allowance.",
      },
      { status: 403 },
    );
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      {
        error: "INVALID_TRAVEL_ALLOWANCE",
        message: "Complete all required Travel Allowance fields.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const record = await createTravelAllowanceInDatabase({
      ...parsed.data,
      organizationId: user.organizationId,
      requesterId: user.userId,
      requesterName: user.name,
      requesterPosition: user.position || parsed.data.requesterPosition,
      requesterRole: "manager",
    });
    scheduleSlackRequestNotice(record.id, "submitted");
    return dataResponse(record, { status: 201 });
  } catch (error) {
    return databaseError(error);
  }
}
