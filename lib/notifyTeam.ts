import 'server-only';
import { recordSystemEvent } from '@/lib/health/events';
import { inBackground } from '@/lib/background';
import { ROUTES } from '@/lib/routes';
import { siteOrigin } from '@/lib/siteUrl';
import type { TeamUpdate } from '@/lib/teamUpdates';

/** The admin page for a brief, as a full link. */
export async function adminBriefLink(brandId: string | null | undefined, briefId: string): Promise<string | null> {
  if (!brandId) return null;
  return `${await siteOrigin()}${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`;
}

export async function adminLink(path: string): Promise<string> {
  return `${await siteOrigin()}${path}`;
}

/** Slack's own formatting characters, so what someone typed shows as typed. */
const slackText = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function slackPayload(update: TeamUpdate) {
  const lines = [`*${slackText(update.title)}*`];
  for (const [label, value] of update.fields ?? []) lines.push(`${slackText(label)}: ${slackText(value)}`);
  if (update.quote?.trim()) {
    lines.push(
      update.quote
        .trim()
        .slice(0, 1500)
        .split('\n')
        .map((line) => `> ${slackText(line)}`)
        .join('\n')
    );
  }
  const blocks: object[] = [{ type: 'section', text: { type: 'mrkdwn', text: lines.join('\n') } }];
  if (update.link) {
    blocks.push({
      type: 'actions',
      elements: [{ type: 'button', text: { type: 'plain_text', text: 'Open in admin' }, url: update.link }],
    });
  }
  return { text: slackText(update.title), blocks };
}

/**
 * Posts an update to the team's Slack channel (SLACK_UPDATES_WEBHOOK_URL,
 * a Slack incoming webhook). The team gets no emails: what needs doing is
 * also on Admin → Inbox. Never throws, so a Slack problem can't fail the
 * creator's or brand's action; a post that doesn't go through shows in
 * System health. Resolves true when Slack took it.
 */
export function notifyTeam(update: TeamUpdate): Promise<void> {
  inBackground('Slack update', () => postTeamUpdate(update));
  return Promise.resolve();
}

/** Posts now and says whether Slack took it. notifyTeam is the one to use
 *  from actions; this is for checks that need the answer (System health). */
export async function postTeamUpdate(update: TeamUpdate): Promise<boolean> {
  const webhook = process.env.SLACK_UPDATES_WEBHOOK_URL?.trim();
  if (!webhook) {
    console.warn(`[team] SLACK_UPDATES_WEBHOOK_URL not set, skipping: ${update.title}`);
    return false;
  }
  try {
    const res = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(slackPayload(update)),
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) return true;
    await recordSystemEvent('warning', 'slack', `Slack update not posted: Slack answered ${res.status}`, { title: update.title.slice(0, 120) });
  } catch (err) {
    await recordSystemEvent('warning', 'slack', 'Slack update not posted: could not reach Slack', {
      title: update.title.slice(0, 120),
      error: err instanceof Error ? err.message : 'unknown',
    });
  }
  return false;
}
