import { describe, expect, it } from 'vitest';

import { buildRecipientSigningUrl } from './recipient-signing-url';

describe('buildRecipientSigningUrl', () => {
  it.each([
    'http://localhost:3000',
    'https://estuary.example.com',
    'https://estuary-test.trycloudflare.com',
  ])('uses the canonical public route on %s', (origin) => {
    expect(buildRecipientSigningUrl('test-token', origin)).toBe(
      `${origin}/recipient/test-token`,
    );
  });

  it('encodes the token as one path segment', () => {
    expect(
      buildRecipientSigningUrl('token/with?punctuation#', 'http://localhost:3000'),
    ).toBe('http://localhost:3000/recipient/token%2Fwith%3Fpunctuation%23');
  });
});
