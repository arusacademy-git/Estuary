import { auth } from "@/auth";
import { employeeAccessRole } from "@/features/administration/employee-access";
import { hiddenProjectCodes } from "@/lib/administration/subproject-directory";
import { issuePvSheetCode, readPvSheetCode } from "@/lib/auth/pv-sheet-code";
import { prisma } from "@/lib/db/prisma";

const privateHeaders = { "Cache-Control": "private, no-store" };

export async function POST(request?: Request) {
  const actor = (await auth())?.user;
  if (!actor) return Response.json({ message: "Sign in to Estuary first." }, { status: 401 });
  const input = await request?.json().catch(() => null);
  const code = await issuePvSheetCode(actor, input?.purpose === "transfer" ? "transfer" : "options");
  if (!code) return Response.json({ message: "Sheet access codes are unavailable." }, { status: 503 });
  return Response.json({ code }, { headers: privateHeaders });
}

export async function GET(request: Request) {
  const actor = request.headers.has("authorization")
    ? await readPvSheetCode(request, "options")
    : (await auth())?.user;
  if (!actor) {
    return Response.json({ message: "Get a new refresh code in Estuary Bulk PV." }, { status: 401 });
  }
  const organizationId = actor.organizationId;
  const membership = await prisma.userOrgMembership.findFirst({
    where: { organization_id: organizationId, user_id: actor.userId, is_active: true, membership_status: "ACTIVE" },
    select: { id: true },
  });
  if (!membership) return Response.json({ message: "Active organization membership required." }, { status: 403 });

  const now = new Date();
  const [projects, accounts, directors] = await Promise.all([
    prisma.project.findMany({
      where: { organization_id: organizationId, is_active: true, is_archived: false, code: { notIn: hiddenProjectCodes } },
      orderBy: { code: "asc" },
      select: {
        code: true,
        subprojects: {
          orderBy: { suffix: "asc" },
          select: { suffix: true, is_active: true },
        },
        manager_assignments: {
          where: {
            is_active: true,
            effective_from: { lte: now },
            OR: [{ effective_until: null }, { effective_until: { gt: now } }],
            membership: { organization_id: organizationId, is_active: true, membership_status: "ACTIVE" },
          },
          select: { membership: { select: { roles: { select: { role: true } }, user: { select: { email: true } } } } },
        },
      },
    }),
    prisma.glAccount.findMany({
      where: { organization_id: organizationId, is_active: true },
      orderBy: { code: "asc" },
      select: { code: true },
    }),
    prisma.user.findMany({
      where: {
        memberships: { some: { organization_id: organizationId, is_active: true, membership_status: "ACTIVE", roles: { some: { role: "DIRECTOR" } } } },
        NOT: { email: { endsWith: "@estuary.invalid" } },
      },
      orderBy: [{ name: "asc" }, { email: "asc" }],
      select: { name: true, email: true },
    }),
  ]);
  return Response.json({
    projects: projects.map((project) => {
      const [assignment] = project.manager_assignments;
      const manager = project.manager_assignments.length === 1 ? assignment.membership : null;
      const managerEmail = manager &&
        employeeAccessRole(manager.roles.map(({ role }) => role)) === "staff" &&
        !manager.user.email.toLowerCase().endsWith("@estuary.invalid")
        ? manager.user.email : "";
      return {
        code: project.code,
        managerEmail,
        subprojects: project.subprojects.filter((subproject) => subproject.is_active).map(({ suffix }) => suffix),
      };
    }),
    accounts: accounts.map(({ code }) => code),
    directors,
  }, { headers: privateHeaders });
}
