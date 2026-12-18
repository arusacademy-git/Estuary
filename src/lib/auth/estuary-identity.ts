import { MembershipStatus } from '@prisma/client';

import { prisma } from '@/lib/db/prisma';

import type { EstuaryIdentity, SessionBetaRole, SessionOrgRole } from './types';

export function primaryBetaRole(
  roles: SessionOrgRole[],
  isProjectManager: boolean
): SessionBetaRole {
  if (roles.includes('DIRECTOR') || roles.includes('OWNER')) return 'director';
  if (roles.includes('FINANCE_ADMIN')) return 'finance';
  if (isProjectManager) return 'manager';
  return 'staff';
}

function rolePresentation(role: SessionBetaRole) {
  switch (role) {
    case 'finance':
      return { position: 'Finance Administrator', department: 'Finance' };
    case 'director':
      return { position: 'Director', department: 'Management' };
    case 'manager':
      return { position: 'Project Manager', department: 'Programme' };
    default:
      return { position: 'Programme Staff', department: 'Programme Staff' };
  }
}

function configuredAdminEmails() {
  return new Set(
    (process.env.ESTUARY_ADMIN_EMAILS ?? '')
      .split(',')
      .map((email) => email.trim().toLocaleLowerCase())
      .filter(Boolean)
  );
}

async function bootstrapAdministratorEmail(
  email: string,
  organizationId: string | undefined
) {
  const bootstrapUserId = process.env.ESTUARY_BOOTSTRAP_ADMIN_USER_ID?.trim();
  if (!bootstrapUserId || !configuredAdminEmails().has(email)) return;

  const existingEmail = await prisma.user.findFirst({
    where: { email: { equals: email, mode: 'insensitive' } },
    select: { id: true },
  });
  if (existingEmail) return;

  const bootstrapUser = await prisma.user.findFirst({
    where: {
      id: bootstrapUserId,
      email: { endsWith: '.example', mode: 'insensitive' },
      memberships: {
        some: {
          is_active: true,
          membership_status: MembershipStatus.ACTIVE,
          ...(organizationId ? { organization_id: organizationId } : {}),
        },
      },
    },
    select: { id: true },
  });
  if (!bootstrapUser) return;

  await prisma.user.update({
    where: { id: bootstrapUser.id },
    data: { email },
  });
}

export async function findEstuaryIdentityByEmail(
  rawEmail: string
): Promise<EstuaryIdentity | null> {
  const email = rawEmail.trim().toLocaleLowerCase();
  if (!email) return null;

  const organizationId = process.env.ESTUARY_DEFAULT_ORGANIZATION_ID?.trim();
  await bootstrapAdministratorEmail(email, organizationId);
  const now = new Date();
  const user = await prisma.user.findFirst({
    where: {
      email: {
        equals: email,
        mode: 'insensitive',
      },
    },
    select: {
      id: true,
      email: true,
      name: true,
      avatar_url: true,
      memberships: {
        where: {
          is_active: true,
          membership_status: MembershipStatus.ACTIVE,
          organization: {
            is: {
              is_active: true,
              ...(organizationId ? { id: organizationId } : {}),
            },
          },
        },
        orderBy: {
          created_at: 'asc',
        },
        take: 1,
        select: {
          organization_id: true,
          organization: {
            select: {
              name: true,
            },
          },
          roles: {
            select: {
              role: true,
            },
          },
          managed_projects: {
            where: {
              is_active: true,
              effective_from: { lte: now },
              project: { is_active: true, is_archived: false },
              OR: [
                { effective_until: null },
                { effective_until: { gt: now } },
              ],
            },
            select: {
              id: true,
            },
          },
        },
      },
    },
  });

  const membership = user?.memberships[0];
  if (!user || !membership) return null;

  const roles = membership.roles.map(({ role }) => role as SessionOrgRole);
  const isProjectManager = membership.managed_projects.length > 0;
  const primaryRole = primaryBetaRole(roles, isProjectManager);
  const presentation = rolePresentation(primaryRole);

  return {
    userId: user.id,
    organizationId: membership.organization_id,
    organizationName: membership.organization.name,
    email: user.email,
    name: user.name,
    image: user.avatar_url,
    roles,
    primaryRole,
    isProjectManager,
    isAdministrator:
      roles.includes('OWNER') || configuredAdminEmails().has(email),
    ...presentation,
  };
}
