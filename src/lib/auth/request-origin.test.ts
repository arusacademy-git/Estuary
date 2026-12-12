import { describe, expect, it } from 'vitest';

import { hasMatchingRequestOrigin } from './request-origin';

describe('request origin through a reverse proxy', () => {
  it('accepts an ordinary same-origin request', () => {
    const request = new Request('https://estuary.example/api/v1/developer/persona', {
      headers: { origin: 'https://estuary.example', host: 'estuary.example' },
    });
    expect(hasMatchingRequestOrigin(request)).toBe(true);
  });

  it('accepts the public Cloudflare host when the app URL is internal', () => {
    const request = new Request('http://localhost:3000/api/v1/developer/persona', {
      headers: {
        origin: 'https://estuary.example',
        host: 'localhost:3000',
        'x-forwarded-host': 'estuary.example',
      },
    });
    expect(hasMatchingRequestOrigin(request)).toBe(true);
  });

  it('accepts browser-confirmed same-origin requests when the proxy rewrites every host', () => {
    const request = new Request('http://localhost:3000/api/v1/developer/persona', {
      headers: {
        origin: 'https://estuary.example',
        host: 'localhost:3000',
        'sec-fetch-site': 'same-origin',
      },
    });
    expect(hasMatchingRequestOrigin(request)).toBe(true);
  });

  it('rejects another origin and missing Origin', () => {
    const url = 'http://localhost:3000/api/v1/developer/persona';
    const headers = { host: 'localhost:3000', 'x-forwarded-host': 'estuary.example' };
    expect(hasMatchingRequestOrigin(new Request(url, {
      headers: { ...headers, origin: 'https://attacker.example' },
    }))).toBe(false);
    expect(hasMatchingRequestOrigin(new Request(url, { headers }))).toBe(false);
  });
});
