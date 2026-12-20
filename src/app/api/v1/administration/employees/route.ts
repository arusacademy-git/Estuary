import { MembershipStatus, OrgRole, Prisma } from '@prisma/client';
import { z } from 'zod';

import { auth } from '@/auth';
import {
  EMPLOYEE_PHONE_MAX_LENGTH,
  EMPLOYEE_POSITION_MAX_LENGTH,
  type EmployeeAccessRecord,
  type EmployeeAccessRole,
} from '@/features/administration/employee-access';
import { dataResponse } from '@/lib/api/response';
import { emailMatchesGoogleDomain } from '@/lib/auth/google-profile';
import { prisma } from '@/lib/db/prisma';
import { adminAuditRow, changedFields, writeAdminAudit } from '@/lib/administration/audit';

export const dynamic = 'force-dynamic';

const managedRoles = [
  OrgRole.STAFF,
  OrgRole.DIRECTOR,
  OrgRole.FINANCE_ADMIN,
  OrgRole.MANAGER,
];

const roleByAccessRole: Record<EmployeeAccessRole, OrgRole> = {
  staff: OrgRole.STAFF,
  director: OrgRole.DIRECTOR,
  finance: OrgRole.FINANCE_ADMIN,
};

const employeeSchema = z.object({
  id: z.string().trim().min(1).optional(),
  name: z.string().trim().min(1).max(160),
  email: z.string().trim().email().max(320),
  role: z.enum(['staff', 'director', 'finance']),
  position: z.string().trim().max(EMPLOYEE_POSITION_MAX_LENGTH).nullable().optional(),
  phoneNumber: z.string().trim()
    .max(EMPLOYEE_PHONE_MAX_LENGTH, 'Phone number can contain up to 40 characters.')
    .refine((value) => !value || (/^\+?[0-9 ().-]+$/.test(value) && /[0-9]/.test(value)), {
      message: 'Enter a valid phone number.',
    })
    .nullable()
    .optional(),
  active: z.boolean(),
  employmentStartDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) =>
    !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
    new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value,
  ).nullable(),
});

const deleteEmployeeSchema = z.object({
  id: z.string().trim().min(1),
});

function organizationId() {
  return process.env.ESTUARY_DEFAULT_ORGANIZATION_ID?.trim() || 'beta-arus-org';
}

function allowedDomain() {
  return (
    process.env.ESTUARY_GOOGLE_ALLOWED_DOMAIN?.trim() || 'arusacademy.org.my'
  );
}

async function administrator() {
  const session = await auth();
  return session?.user?.isAdministrator && session.user.organizationId === organizationId()
    ? session.user
    : null;
}

function accessRole(roles: OrgRole[]): EmployeeAccessRole {
  if (roles.includes(OrgRole.DIRECTOR) || roles.includes(OrgRole.OWNER)) {
    return 'director';
  }
  if (roles.includes(OrgRole.FINANCE_ADMIN)) return 'finance';
  return 'staff';
}

async function directory(): Promise<EmployeeAccessRecord[]> {
  const rows = await prisma.user.findMany({
    where: {
      memberships: { some: { organization_id: organizationId() } },
    },
    orderBy: [{ name: 'asc' }, { email: 'asc' }],
    select: {
      id: true,
      name: true,
      email: true,
      memberships: {
        where: { organization_id: organizationId() },
        take: 1,
        select: {
          membership_status: true,
          is_active: true,
          created_at: true,
          employment_start_date: true,
          position: true,
          phone_number: true,
          slack_user_id: true,
          roles: { select: { role: true } },
        },
      },
    },
  });

  return rows.flatMap((row) => {
    if (row.email.toLowerCase().endsWith('@estuary.invalid')) return [];
    const membership = row.memberships[0];
    if (!membership) return [];

    return [
      {
        id: row.id,
        name: row.name,
        email: row.email,
        role: accessRole(membership.roles.map(({ role }) => role)),
        active:
          membership.is_active &&
          membership.membership_status === MembershipStatus.ACTIVE,
        joinedAt: membership.created_at.toISOString().slice(0, 10),
        employmentStartDate: membership.employment_start_date?.toISOString().slice(0, 10) ?? null,
        position: membership.position,
        phoneNumber: membership.phone_number,
        slackUserId: membership.slack_user_id,
      },
    ];
  });
}

function invalidEmailResponse() {
  return Response.json(
    {
      message: `Employee email must belong to @${allowedDomain()}.`,
    },
    { status: 400 }
  );
}

function mutationError(error: unknown) {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  ) {
    return Response.json(
      { message: 'That Google email is already assigned to another user.' },
      { status: 409 }
    );
  }

  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2025'
  ) {
    return Response.json(
      { message: 'Employee membership was not found.' },
      { status: 404 }
    );
  }

  return Response.json(
    {
      message:
        error instanceof Error
          ? error.message
          : 'Employee access could not be saved.',
    },
    { status: 503 }
  );
}

export async function GET() {
  if (!(await administrator())) {
    return Response.json(
      { message: 'Administrator access required.' },
      { status: 403 }
    );
  }

  try {
    return dataResponse(await directory());
  } catch (error) {
    return mutationError(error);
  }
}

export async function POST(request: Request) {
  const actor = await administrator();
  if (!actor) {
    return Response.json(
      { message: 'Administrator access required.' },
      { status: 403 }
    );
  }

  const parsed = employeeSchema
    .omit({ id: true })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      {
        message: parsed.error.issues.find((issue) => issue.path[0] === 'phoneNumber')?.message
          ?? 'Check the employee details. Position can contain up to 120 characters.',
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const email = input.email.toLocaleLowerCase();
  if (!emailMatchesGoogleDomain(email, allowedDomain())) {
    return invalidEmailResponse();
  }

  try {
    await prisma.$transaction(async (tx) => {
    const created = await tx.user.upsert({
      where: { email },
      update: {
        name: input.name,
        memberships: {
          create: {
            organization_id: organizationId(),
            position: input.position || null,
            phone_number: input.phoneNumber || null,
            employment_start_date: input.employmentStartDate ? new Date(`${input.employmentStartDate}T00:00:00Z`) : null,
            is_active: input.active,
            membership_status: input.active
              ? MembershipStatus.ACTIVE
              : MembershipStatus.SUSPENDED,
            roles: {
              create: { role: roleByAccessRole[input.role] },
            },
          },
        },
      },
      create: {
        name: input.name,
        email,
        memberships: {
          create: {
            organization_id: organizationId(),
            position: input.position || null,
            phone_number: input.phoneNumber || null,
            employment_start_date: input.employmentStartDate ? new Date(`${input.employmentStartDate}T00:00:00Z`) : null,
            is_active: input.active,
            membership_status: input.active
              ? MembershipStatus.ACTIVE
              : MembershipStatus.SUSPENDED,
            roles: {
              create: { role: roleByAccessRole[input.role] },
            },
          },
        },
      },
    });
    await writeAdminAudit(tx, [adminAuditRow({
      actor,
      action: 'employee.created',
      subjectId: created.id,
      subject: `${input.name} (${email})`,
      changes: changedFields(
        { name: null, email: null, role: null, active: null, employmentStartDate: null, position: null, phoneNumber: null },
        { name: input.name, email, role: input.role, active: input.active, employmentStartDate: input.employmentStartDate, position: input.position || null, phoneNumber: input.phoneNumber || null },
      ),
    })]);
    });

    return dataResponse(await directory(), { status: 201 });
  } catch (error) {
    return mutationError(error);
  }
}

export async function PATCH(request: Request) {
  const actor = await administrator();
  if (!actor) {
    return Response.json(
      { message: 'Administrator access required.' },
      { status: 403 }
    );
  }

  const parsed = employeeSchema
    .required({ id: true })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      {
        message: parsed.error.issues.find((issue) => issue.path[0] === 'phoneNumber')?.message
          ?? 'Check the employee details. Position can contain up to 120 characters.',
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const email = input.email.toLocaleLowerCase();
  if (!emailMatchesGoogleDomain(email, allowedDomain())) {
    return invalidEmailResponse();
  }
  if (input.id === actor.userId && !input.active) {
    return Response.json(
      { message: 'You cannot deactivate your own administrator account.' },
      { status: 400 }
    );
  }
  if (input.id === actor.userId && email !== actor.email.toLocaleLowerCase()) {
    return Response.json(
      {
        message:
          'Another administrator must change your Google email while you are signed out.',
      },
      { status: 400 }
    );
  }

  try {
    const membership = await prisma.userOrgMembership.findUnique({
      where: {
        user_id_organization_id: {
          user_id: input.id,
          organization_id: organizationId(),
        },
      },
      select: {
        id: true,
        is_active: true,
        employment_start_date: true,
        position: true,
        phone_number: true,
        user: { select: { name: true, email: true } },
        roles: { select: { role: true } },
      },
    });
    if (!membership) {
      return Response.json(
        { message: 'Employee membership was not found.' },
        { status: 404 }
      );
    }

    const oldRole = accessRole(membership.roles.map(({ role }) => role));
    const position = input.position === undefined ? membership.position : input.position || null;
    const phoneNumber = input.phoneNumber === undefined ? membership.phone_number : input.phoneNumber || null;
    const changes = changedFields(
      { name: membership.user.name, email: membership.user.email, role: oldRole, active: membership.is_active, employmentStartDate: membership.employment_start_date?.toISOString().slice(0, 10) ?? null, position: membership.position, phoneNumber: membership.phone_number },
      { name: input.name, email, role: input.role, active: input.active, employmentStartDate: input.employmentStartDate, position, phoneNumber },
    );
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: input.id },
        data: { name: input.name, email },
      });
      await tx.userOrgMembership.update({
        where: { id: membership.id },
        data: {
          is_active: input.active,
          ...(input.position !== undefined ? { position } : {}),
          ...(input.phoneNumber !== undefined ? { phone_number: phoneNumber } : {}),
          employment_start_date: input.employmentStartDate ? new Date(`${input.employmentStartDate}T00:00:00Z`) : null,
          membership_status: input.active
            ? MembershipStatus.ACTIVE
            : MembershipStatus.SUSPENDED,
        },
      });
      if (input.role !== oldRole) {
        await tx.userOrgRole.deleteMany({
          where: { membership_id: membership.id, role: { in: managedRoles } },
        });
        await tx.userOrgRole.create({
          data: {
            membership_id: membership.id,
            role: roleByAccessRole[input.role],
          },
        });
      }
      if (changes.length) await writeAdminAudit(tx, [adminAuditRow({
        actor,
        action: 'employee.updated',
        subjectId: input.id,
        subject: `${input.name} (${email})`,
        changes,
      })]);
    });

    return dataResponse(await directory());
  } catch (error) {
    return mutationError(error);
  }
}

export async function DELETE(request: Request) {
  const actor = await administrator();
  if (!actor) {
    return Response.json(
      { message: 'Administrator access required.' },
      { status: 403 }
    );
  }

  const parsed = deleteEmployeeSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return Response.json(
      { message: 'Select a valid employee to remove.' },
      { status: 400 }
    );
  }

  if (parsed.data.id === actor.userId) {
    return Response.json(
      { message: 'You cannot remove your own administrator account.' },
      { status: 400 }
    );
  }

  try {
    const membership = await prisma.userOrgMembership.findUnique({
      where: {
        user_id_organization_id: {
          user_id: parsed.data.id,
          organization_id: organizationId(),
        },
      },
      select: { id: true, user: { select: { name: true, email: true } }, roles: { select: { role: true } }, is_active: true },
    });
    if (!membership) return Response.json({ message: 'Employee membership was not found.' }, { status: 404 });
    await prisma.$transaction(async (tx) => {
      await tx.userOrgMembership.delete({ where: { id: membership.id } });
      await writeAdminAudit(tx, [adminAuditRow({
        actor,
        action: 'employee.removed',
        subjectId: parsed.data.id,
        subject: `${membership.user.name} (${membership.user.email})`,
        changes: changedFields(
          { active: membership.is_active, role: accessRole(membership.roles.map(({ role }) => role)) },
          { active: false, role: null },
        ),
      })]);
    });

    return dataResponse(await directory());
  } catch (error) {
    return mutationError(error);
  }
}
