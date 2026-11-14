import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ headers: async () => new Headers() }));
vi.mock('@/lib/health/events', () => ({ recordSystemEvent: vi.fn(async () => undefined) }));

describe('Slack team updates', async () => {
  const { slackPayload, postTeamUpdate: notifyTeam } = await import('./notifyTeam');
  const { brandMessageUpdate } = await import('./teamUpdates');

  it('escapes what people typed and adds the admin button', () => {
    const payload = slackPayload(brandMessageUpdate('<!channel> Co', 'Launch', 'hi <@U1>\nsecond & line', 'https://x.test/a'));
    const text = JSON.stringify(payload);
    expect(text).not.toContain('<!channel>');
    expect(text).not.toContain('<@U1>');
    expect(text).toContain('&lt;!channel&gt;');
    expect(text).toContain('> second &amp; line');
    expect(text).toContain('Open in admin');
  });

  it('does nothing without a webhook, and never throws', async () => {
    delete process.env.SLACK_UPDATES_WEBHOOK_URL;
    await expect(notifyTeam({ title: 'x' })).resolves.toBe(false);
    process.env.SLACK_UPDATES_WEBHOOK_URL = 'http://127.0.0.1:9/nothing-here'; // secret-scan:allow (unreachable test address)
    await expect(notifyTeam({ title: 'x' })).resolves.toBe(false);
    delete process.env.SLACK_UPDATES_WEBHOOK_URL;
  });
});
