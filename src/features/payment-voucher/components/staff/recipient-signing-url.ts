export function buildRecipientSigningUrl(token: string, origin: string) {
  return new URL(`/recipient/${encodeURIComponent(token)}`, origin).toString();
}
