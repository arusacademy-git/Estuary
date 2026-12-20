import type { Prisma } from "@prisma/client";

export function findActiveRequesterProfile(
  db: Pick<Prisma.TransactionClient, "userOrgMembership">,
  organizationId: string,
  userId: string,
) {
  return db.userOrgMembership.findFirst({
    where: {
      user_id: userId,
      organization_id: organizationId,
      is_active: true,
      membership_status: "ACTIVE",
    },
    select: { phone_number: true, position: true },
  });
}
