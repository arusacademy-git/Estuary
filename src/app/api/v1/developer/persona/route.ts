import { ActorType } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/auth";
import {
  DEVELOPER_COOKIE,
  developerPersonas,
  developerPersonaMatchesIdentity,
  isDeveloperEmail,
  personaEmail,
  personaUserId,
  signDeveloperPersona,
} from "@/lib/auth/developer-personas";
import { findEstuaryIdentityByEmail } from "@/lib/auth/estuary-identity";
import { hasMatchingRequestOrigin } from "@/lib/auth/request-origin";
import { prisma } from "@/lib/db/prisma";

const selection = z.object({ persona: z.enum(developerPersonas) });

export async function POST(request: Request) {
  if (!hasMatchingRequestOrigin(request)) {
    return NextResponse.json(
      { message: "Invalid request origin." },
      { status: 403 },
    );
  }
  const user = (await auth())?.user;
  const signedInEmail = user?.developer?.signedInEmail ?? user?.email;
  const signedInUserId = user?.developer?.signedInUserId ?? user?.userId;
  if (
    !user ||
    !signedInEmail ||
    !signedInUserId ||
    !isDeveloperEmail(signedInEmail)
  ) {
    return NextResponse.json(
      { message: "Developer access required." },
      { status: 403 },
    );
  }
  const parsed = selection.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Invalid test persona." },
      { status: 400 },
    );
  }
  const persona = parsed.data.persona;
  const identity = await findEstuaryIdentityByEmail(personaEmail(persona));
  if (
    !identity ||
    identity.userId !== personaUserId(persona) ||
    identity.organizationId !== user.organizationId
  ) {
    return NextResponse.json(
      {
        message:
          "Test persona is unavailable. Restore developer accounts with scripts/provision-developer-access.ts, then sign in again.",
      },
      { status: 409 },
    );
  }
  if (!developerPersonaMatchesIdentity(persona, identity)) {
    return NextResponse.json(
      {
        message: `The ${persona} test account is missing its required database role or Manager assignment. Run scripts/provision-developer-access.ts against this environment, then sign out and sign in again.`,
      },
      { status: 409 },
    );
  }
  await prisma.auditEvent.create({
    data: {
      organization_id: user.organizationId,
      event_type: "developer.persona_selected",
      actor_type: ActorType.INTERNAL_USER,
      actor_user_id: signedInUserId,
      payload_json: { persona, actingUserId: identity.userId },
      request_ip: request.headers.get("cf-connecting-ip") ?? undefined,
    },
  });
  const response = NextResponse.json({
    persona,
    actingUserId: identity.userId,
    primaryRole: identity.primaryRole,
  });
  response.cookies.set(
    DEVELOPER_COOKIE,
    signDeveloperPersona(signedInUserId, persona),
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 8 * 60 * 60,
    },
  );
  return response;
}
