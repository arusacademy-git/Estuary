const slackUserIdPattern = /^[UW][A-Z0-9]{8,20}$/;

export function validSlackUserId(value: string) {
  return slackUserIdPattern.test(value);
}

export async function lookupSlackUserByEmail(email: string): Promise<string | null> {
  const token = process.env.SLACK_BOT_TOKEN?.trim();
  if (!token) throw new Error('Slack bot token is not configured.');

  const url = new URL('https://slack.com/api/users.lookupByEmail');
  url.searchParams.set('email', email);
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error('Slack lookup is temporarily unavailable.');
  const result = await response.json() as {
    ok?: boolean;
    error?: string;
    user?: { id?: string; deleted?: boolean; is_bot?: boolean; profile?: { email?: string } };
  };
  if (result.error === 'users_not_found') return null;
  if (!result.ok) {
    if (result.error === 'missing_scope') {
      throw new Error('Add the users:read.email bot scope and reinstall the Slack app.');
    }
    throw new Error(`Slack lookup failed: ${result.error ?? 'unknown error'}.`);
  }
  const user = result.user;
  if (
    !user || user.deleted || user.is_bot ||
    user.profile?.email?.toLowerCase() !== email.toLowerCase() ||
    !user.id || !validSlackUserId(user.id)
  ) {
    return null;
  }
  return user.id;
}
