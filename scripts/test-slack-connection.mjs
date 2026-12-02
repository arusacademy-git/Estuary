const token = process.env.SLACK_BOT_TOKEN?.trim();
const channel = process.env.SLACK_TEST_CHANNEL_ID?.trim();

if (!token || !channel) {
  console.error(
    'Set SLACK_BOT_TOKEN and SLACK_TEST_CHANNEL_ID in .env.server first.'
  );
  process.exitCode = 1;
} else {
  try {
    const response = await fetch('https://slack.com/api/chat.postMessage', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json; charset=utf-8',
      },
      body: JSON.stringify({
        channel,
        text: 'Estuary Slack connection test. Payment Voucher submission notifications will appear here.',
        unfurl_links: false,
        unfurl_media: false,
      }),
      signal: AbortSignal.timeout(5_000),
    });
    const result = await response.json();
    if (!response.ok || !result.ok) {
      throw new Error(result.error ?? `HTTP ${response.status}`);
    }
    console.log(`Estuary test message delivered to Slack channel ${channel}.`);
  } catch (error) {
    console.error(
      'Estuary Slack connection test failed:',
      error instanceof Error ? error.message : error
    );
    process.exitCode = 1;
  }
}
