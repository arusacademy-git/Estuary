/** Run once after migrations, with ESTUARY_DEVELOPER_EMAILS set in the server environment. */
import { MembershipStatus, OrgRole, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const organizationId = process.env.ESTUARY_DEFAULT_ORGANIZATION_ID?.trim() || 'beta-arus-org';
const email = 'estuarydev@arusacademy.org.my';
const personas = [
  { key: 'staff', name: 'Developer Test Staff', roles: [OrgRole.STAFF] },
  { key: 'manager', name: 'Developer Test Manager', roles: [OrgRole.STAFF] },
  { key: 'director', name: 'Developer Test Director', roles: [OrgRole.DIRECTOR] },
  { key: 'finance', name: 'Developer Test Finance', roles: [OrgRole.FINANCE_ADMIN] },
  { key: 'admin', name: 'Developer Test Administrator', roles: [OrgRole.OWNER, OrgRole.STAFF] },
] as const;

async function main() {
  const configured = (process.env.ESTUARY_DEVELOPER_EMAILS ?? '')
    .split(',').map((value) => value.trim().toLowerCase());
  if (!configured.includes(email)) {
    throw new Error(`Set ESTUARY_DEVELOPER_EMAILS=${email} before provisioning.`);
  }
  const organization = await prisma.organization.findUnique({ where: { id: organizationId } });
  if (!organization) throw new Error(`Organization ${organizationId} does not exist.`);

  const accounts = [
    { id: 'estuary-developer', name: 'Estuary Developer', email, roles: [OrgRole.STAFF] },
    ...personas.map((persona) => ({
      id: `estuary-developer-${persona.key}`,
      name: persona.name,
      email: `estuary-developer-${persona.key}@estuary.invalid`,
      roles: [...persona.roles],
    })),
  ];
  for (const account of accounts) {
    const existing = await prisma.user.findUnique({ where: { email: account.email } });
    if (existing && existing.id !== account.id) {
      throw new Error(`${account.email} already belongs to another user. Refusing to relink it.`);
    }
    const existingId = await prisma.user.findUnique({ where: { id: account.id } });
    if (existingId && existingId.email.toLowerCase() !== account.email) {
      throw new Error(`${account.id} has another email. Refusing to overwrite it.`);
    }
    await prisma.user.upsert({
      where: { id: account.id },
      create: { id: account.id, name: account.name, email: account.email },
      update: { name: account.name },
    });
    const membership = await prisma.userOrgMembership.upsert({
      where: { user_id_organization_id: { user_id: account.id, organization_id: organizationId } },
      create: {
        id: `membership-${account.id}`,
        user_id: account.id,
        organization_id: organizationId,
        membership_status: MembershipStatus.ACTIVE,
        is_active: true,
      },
      update: { membership_status: MembershipStatus.ACTIVE, is_active: true },
    });
    for (const role of account.roles) {
      await prisma.userOrgRole.upsert({
        where: { membership_id_role: { membership_id: membership.id, role } },
        create: { membership_id: membership.id, role },
        update: {},
      });
    }
  }

  // A dedicated programme lets the Manager persona approve without taking over a real programme.
  const existingProject = await prisma.project.findUnique({
    where: { organization_id_code: { organization_id: organizationId, code: 'DEV-TEST' } },
  });
  if (existingProject && existingProject.id !== 'estuary-developer-test-project') {
    throw new Error('DEV-TEST is already used by another project. Refusing to alter its Manager.');
  }
  const project = await prisma.project.upsert({
    where: { organization_id_code: { organization_id: organizationId, code: 'DEV-TEST' } },
    create: {
      id: 'estuary-developer-test-project',
      organization_id: organizationId,
      code: 'DEV-TEST',
      name: 'Developer Test Programme',
    },
    update: {},
  });
  const managerMembership = await prisma.userOrgMembership.findUniqueOrThrow({
    where: {
      user_id_organization_id: {
        user_id: 'estuary-developer-manager',
        organization_id: organizationId,
      },
    },
  });
  await prisma.projectManagerAssignment.upsert({
    where: { project_id_membership_id: { project_id: project.id, membership_id: managerMembership.id } },
    create: { project_id: project.id, membership_id: managerMembership.id },
    update: { is_active: true, effective_until: null },
  });
  console.log('Developer sign-in and five isolated test personas are provisioned.');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(async () => prisma.$disconnect());
