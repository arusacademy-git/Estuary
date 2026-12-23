import { decode, encode } from "next-auth/jwt";

import { auth } from "@/auth";
import { hiddenProjectCodes } from "@/lib/administration/subproject-directory";
import { prisma } from "@/lib/db/prisma";

const salt = "estuary-pv-sheet-options";
const maxAge = 5 * 60;
const privateHeaders = { "Cache-Control": "private, no-store" };
const secret = () => process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;

export async function POST() {
  const actor = (await auth())?.user;
  if (!actor) return Response.json({ message: "Sign in to Estuary first." }, { status: 401 });
  const key = secret();
  if (!key) return Response.json({ message: "Sheet refresh is unavailable." }, { status: 503 });
  const code = await encode({
    token: { sub: actor.userId, organizationId: actor.organizationId, purpose: salt },
    secret: key,
    salt,
    maxAge,
  });
  return Response.json({ code }, { headers: privateHeaders });
}

export async function GET(request: Request) {
  const code = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  const key = secret();
  const token = code && code.length < 4096 && key
    ? await decode({ token: code, secret: key, salt }).catch(() => null)
    : null;
  const actor = code
    ? token?.purpose === salt && typeof token.sub === "string" && typeof token.organizationId === "string"
      ? { userId: token.sub, organizationId: token.organizationId }
      : null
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
          select: { membership: { select: { user: { select: { email: true } } } } },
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
    projects: projects.map((project) => ({
      code: project.code,
      managerEmail: project.manager_assignments.length === 1 ? project.manager_assignments[0].membership.user.email : "",
      subprojects: project.subprojects.filter((subproject) => subproject.is_active).map(({ suffix }) => suffix),
    })),
    accounts: accounts.map(({ code }) => code),
    directors,
  }, { headers: privateHeaders });
}
