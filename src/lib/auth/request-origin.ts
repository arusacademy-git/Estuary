/** Compare the browser Origin to the host used before a trusted reverse proxy. */
export function hasMatchingRequestOrigin(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  let originHost: string;
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    return false;
  }
  if (request.headers.get('sec-fetch-site') === 'same-origin') return true;
  const hosts = [
    new URL(request.url).host,
    request.headers.get('host'),
    request.headers.get('x-forwarded-host'),
  ];
  return hosts.some((host) => host?.toLowerCase() === originHost);
}
