import { resolveBulkAccountOptions, resolveBulkSubprojectOptions } from "@/domain/payment-vouchers/bulk-google-sheet";
import { auth } from "@/auth";
import { hiddenProjectCodes } from "@/lib/administration/subproject-directory";
import { prisma } from "@/lib/db/prisma";

const privateHeaders = { "Cache-Control": "private, no-store" };

/** Read-only Apps Script directory. Google verifies the caller; no browser cookie is reused. */
async function appsScriptDirectory(request: Request) {
  if (process.env.ESTUARY_PV_SHEET_SYNC_ENABLED !== "true")
    return Response.json({ message: "Sheet sync is not enabled on this Estuary server. Ask the administrator." }, { status: 403, headers: privateHeaders });
  const authorization = request.headers.get("authorization") ?? "";
  if (!/^Bearer [^\s]{1,4096}$/.test(authorization))
    return Response.json({ message: "Authorize the Sheet with your Estuary employee Google account." }, { status: 401, headers: privateHeaders });
  try {
    // Token stays in Authorization headers, never in URLs, storage or responses.
    const response = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: authorization },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok)
      return Response.json({ message: "Google authorization expired or was denied. Enable sync again in your Sheet." }, { status: 401, headers: privateHeaders });
    const identity = (await response.json()) as { email?: unknown; verified_email?: unknown; id?: unknown };
    if (identity.verified_email !== true || typeof identity.email !== "string" || !identity.email.trim() || typeof identity.id !== "string" || !identity.id)
      return Response.json({ message: "A verified Google employee email is required." }, { status: 401, headers: privateHeaders });
    const organization = new URL(request.url).searchParams.get("organizationId")?.trim();
    if (organization && organization.length > 200)
      return Response.json({ message: "Invalid organization selection." }, { status: 400, headers: privateHeaders });
    const memberships = await prisma.userOrgMembership.findMany({
      where: {
        is_active: true,
        membership_status: "ACTIVE",
        user: { email: { equals: identity.email.trim(), mode: "insensitive" } },
        ...(organization ? { organization_id: organization } : {}),
      },
      select: { organization_id: true },
      take: 2,
    });
    if (memberships.length !== 1)
      return Response.json({ message: memberships.length ? "Set the organization ID in the master script; your Google account belongs to several organizations." : "This Google email is not an active Estuary employee in this organization. Use the Google account matching your employee email." }, { status: 403, headers: privateHeaders });
    const projects = await prisma.project.findMany({
      where: { organization_id: memberships[0].organization_id, is_active: true, is_archived: false, code: { notIn: hiddenProjectCodes } },
      orderBy: { code: "asc" },
      select: { code: true, subprojects: { orderBy: { suffix: "asc" }, select: { suffix: true, is_active: true } } },
    });
    return Response.json({
      projects: projects.map((project) => ({ code: project.code, subprojects: resolveBulkSubprojectOptions(project.subprojects).subprojects })),
    }, { headers: privateHeaders });
  } catch {
    return Response.json({ message: "Could not sync the Admin directory. Existing Sheet values were kept; try again later." }, { status: 503, headers: privateHeaders });
  }
}

export async function GET(request?: Request) {
  if (request && new URL(request.url).searchParams.get("source") === "apps-script")
    return appsScriptDirectory(request);
  const actor = (await auth())?.user;
  if (!actor)
    return Response.json({ message: "Sign in to load Payment Voucher choices." }, { status: 401 });
  const organizationId = actor.organizationId;
  const membership = await prisma.userOrgMembership.findFirst({
    where: {
      organization_id: organizationId,
      user_id: actor.userId,
      is_active: true,
      membership_status: "ACTIVE",
    },
    select: { id: true },
  });
  if (!membership)
    return Response.json({ message: "Active organization membership required." }, { status: 403 });

  const now = new Date();
  const [projects, directors, accounts, testManager, activeManagers] = await Promise.all([
    prisma.project.findMany({
      where: {
        organization_id: organizationId,
        is_active: true,
        is_archived: false,
        code: { notIn: hiddenProjectCodes },
      },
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
            membership: {
              organization_id: organizationId,
              is_active: true,
              membership_status: "ACTIVE",
            },
          },
          select: {
            membership: {
              select: { user_id: true, user: { select: { name: true, email: true } } },
            },
          },
        },
      },
    }),
    prisma.user.findMany({
      where: {
        memberships: {
          some: {
            organization_id: organizationId,
            is_active: true,
            membership_status: "ACTIVE",
            roles: { some: { role: "DIRECTOR" } },
          },
        },
        id: { not: actor.userId },
        ...(actor.developer ? {} : { NOT: { email: { endsWith: "@estuary.invalid" } } }),
      },
      orderBy: [{ name: "asc" }, { email: "asc" }],
      select: { id: true, name: true, email: true },
    }),
    prisma.glAccount.findMany({
      where: { organization_id: organizationId },
      orderBy: { code: "asc" },
      select: { code: true, name: true, is_active: true },
    }),
    actor.developer && actor.userId !== "estuary-developer-manager"
      ? prisma.projectManagerAssignment.findFirst({
          where: {
            is_active: true,
            effective_from: { lte: now },
            OR: [{ effective_until: null }, { effective_until: { gt: now } }],
            project: { organization_id: organizationId, is_active: true, is_archived: false },
            membership: {
              organization_id: organizationId,
              user_id: "estuary-developer-manager",
              is_active: true,
              membership_status: "ACTIVE",
            },
          },
          select: { id: true },
        })
      : null,
    prisma.projectManagerAssignment.findMany({
      where: {
        is_active: true,
        effective_from: { lte: now },
        OR: [{ effective_until: null }, { effective_until: { gt: now } }],
        project: { organization_id: organizationId, is_active: true, is_archived: false },
        membership: {
          organization_id: organizationId,
          is_active: true,
          membership_status: "ACTIVE",
          user_id: { not: actor.userId },
        },
      },
      select: {
        membership: { select: { user_id: true, user: { select: { name: true, email: true } } } },
      },
    }),
  ]);
  const accountChoices = resolveBulkAccountOptions(accounts);
  return Response.json(
    {
      projects: projects.map((project) => {
        const [assignment] = project.manager_assignments;
        const manager = project.manager_assignments.length === 1 ? assignment.membership : null;
        const managerEmail = manager?.user.email ?? "";
        return {
          code: project.code,
          managerEmail,
          managerId: manager?.user_id,
          managerName: manager?.user.name || managerEmail,
          managerCount: project.manager_assignments.length,
          subprojects: resolveBulkSubprojectOptions(project.subprojects).subprojects,
          subprojectSource: resolveBulkSubprojectOptions(project.subprojects).source,
        };
      }),
      requester: { id: actor.userId, role: actor.primaryRole },
      accounts: accountChoices.options.map(({ value }) => value),
      accountOptions: accountChoices.options,
      accountSource: accountChoices.source,
      ...(testManager
        ? {
            developerManager: {
              id: "estuary-developer-manager",
              name: "Developer Test Manager",
              email: "estuary-developer-manager@estuary.invalid",
            },
          }
        : {}),
      managers: [
        ...new Map(
          activeManagers
            .filter(
              ({ membership }) =>
                actor.developer || !membership.user.email.endsWith("@estuary.invalid"),
            )
            .map(({ membership }) => [
              membership.user_id,
              {
                id: membership.user_id,
                name: membership.user.name || membership.user.email,
                email: membership.user.email,
              },
            ]),
        ).values(),
      ],
      directors,
    },
    { headers: privateHeaders },
  );
}
