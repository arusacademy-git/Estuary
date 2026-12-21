import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

import { findEstuaryIdentityByEmail } from "./estuary-identity";
import type { EstuaryIdentity } from "./types";

export const DEVELOPER_COOKIE = "estuary-developer-persona";
export const developerPersonas = [
  "staff",
  "manager",
  "director",
  "finance",
  "admin",
] as const;
export type DeveloperPersona = (typeof developerPersonas)[number];

export function isDeveloperEmail(email: string) {
  return (process.env.ESTUARY_DEVELOPER_EMAILS ?? "")
    .split(",")
    .some((entry) => entry.trim().toLowerCase() === email.trim().toLowerCase());
}

export function personaUserId(persona: DeveloperPersona) {
  return `estuary-developer-${persona}`;
}

export function personaEmail(persona: DeveloperPersona) {
  return `${personaUserId(persona)}@estuary.invalid`;
}

/** Validate persisted permissions; never manufacture roles from a cookie. */
export function developerPersonaMatchesIdentity(
  persona: DeveloperPersona,
  identity: EstuaryIdentity,
) {
  switch (persona) {
    case "director":
      return (
        identity.primaryRole === "director" &&
        identity.roles.includes("DIRECTOR")
      );
    case "finance":
      return (
        identity.primaryRole === "finance" &&
        identity.roles.includes("FINANCE_ADMIN")
      );
    case "manager":
      return identity.primaryRole === "manager" && identity.isProjectManager;
    case "admin":
      return identity.isAdministrator && identity.roles.includes("OWNER");
    case "staff":
      return (
        identity.primaryRole === "staff" && identity.roles.includes("STAFF")
      );
  }
}

function secret() {
  const value = process.env.AUTH_SECRET;
  if (!value || value === "change-me")
    throw new Error("AUTH_SECRET is required for developer access.");
  return value;
}

export function signDeveloperPersona(
  userId: string,
  persona: DeveloperPersona,
) {
  const payload = `${userId}:${persona}`;
  const signature = createHmac("sha256", secret())
    .update(payload)
    .digest("hex");
  return `${payload}:${signature}`;
}

export function verifyDeveloperPersona(
  value: string | undefined,
  userId: string,
): DeveloperPersona | null {
  if (!value) return null;
  const [cookieUserId, persona, signature, extra] = value.split(":");
  if (
    extra ||
    cookieUserId !== userId ||
    !developerPersonas.includes(persona as DeveloperPersona)
  )
    return null;
  const expected = createHmac("sha256", secret())
    .update(`${userId}:${persona}`)
    .digest("hex");
  if (
    !signature ||
    !/^[a-f0-9]{64}$/.test(signature) ||
    signature.length !== expected.length ||
    !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  )
    return null;
  return persona as DeveloperPersona;
}

export async function resolveDeveloperIdentity(
  base: EstuaryIdentity,
): Promise<EstuaryIdentity> {
  if (!isDeveloperEmail(base.email)) return base;
  const cookie = (await cookies()).get(DEVELOPER_COOKIE)?.value;
  const persona = verifyDeveloperPersona(cookie, base.userId) ?? "staff";
  const identity = await findEstuaryIdentityByEmail(personaEmail(persona));
  if (
    !identity ||
    identity.userId !== personaUserId(persona) ||
    identity.organizationId !== base.organizationId
  )
    return base;

  return {
    ...identity,
    ...(persona === "admin"
      ? { primaryRole: "staff" as const, position: "Administrator" }
      : {}),
    developer: {
      signedInUserId: base.userId,
      signedInEmail: base.email,
      persona,
    },
  };
}
