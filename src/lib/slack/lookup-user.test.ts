import { afterEach, describe, expect, it, vi } from 'vitest';

import { lookupSlackUserByEmail } from './lookup-user';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('Slack email matching', () => {
  it('returns the Slack member ID only for the exact email', async () => {
    vi.stubEnv('SLACK_BOT_TOKEN', 'test-token');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, user: { id: 'U12345678', profile: { email: 'staff@arusacademy.org.my' } } }),
    });
    vi.stubGlobal('fetch', fetchMock);
    await expect(lookupSlackUserByEmail('staff@arusacademy.org.my')).resolves.toBe('U12345678');
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer test-token');
  });

  it('does not link an account whose returned email differs', async () => {
    vi.stubEnv('SLACK_BOT_TOKEN', 'test-token');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, user: { id: 'U12345678', profile: { email: 'other@arusacademy.org.my' } } }),
    }));
    await expect(lookupSlackUserByEmail('staff@arusacademy.org.my')).resolves.toBeNull();
  });
});
