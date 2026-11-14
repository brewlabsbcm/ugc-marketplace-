import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { inBackground } from '@/lib/background';

/**
 * A brief's timeline (migration 0042, `brief_events`): what happened, who
 * did it, and BCN's internal notes, shown on the brief's Timeline tab.
 * Logging never blocks or fails the action it describes: it's written
 * after the response, and before the migration is applied, or if the
 * insert fails, it's skipped quietly.
 */
export async function logBriefEvent(event: {
  briefId: string;
  summary: string;
  /** An admin's email, or the brand's or creator's name. */
  actor?: string | null;
  creatorId?: string | null;
  kind?: 'activity' | 'note';
}): Promise<void> {
  inBackground('brief event', () => writeBriefEvent(event));
  return Promise.resolve();
}

async function writeBriefEvent(event: Parameters<typeof logBriefEvent>[0]): Promise<void> {
  try {
    const { error } = await createAdminClient()
      .from('brief_events')
      .insert({
        brief_id: event.briefId,
        creator_id: event.creatorId ?? null,
        actor: event.actor ?? null,
        summary: event.summary.slice(0, 4000),
        kind: event.kind ?? 'activity',
      });
    if (error && !isMissingSchema(error)) console.error('[activity] could not log brief event:', error.message);
  } catch (err) {
    console.error('[activity] could not log brief event:', err);
  }
}

export interface EmailContext {
  briefId?: string | null;
  creatorId?: string | null;
  brandId?: string | null;
}

/** One row per email sent (migration 0042, `email_log`), so "did they get
 *  it?" has an answer on the brief's timeline and the creator's page. Same
 *  never-fails rule as logBriefEvent. */
export async function logEmail(entry: { to: string; subject: string; delivered: boolean } & EmailContext) {
  try {
    const { error } = await createAdminClient()
      .from('email_log')
      .insert({
        to_email: entry.to,
        subject: entry.subject,
        delivered: entry.delivered,
        brief_id: entry.briefId ?? null,
        creator_id: entry.creatorId ?? null,
        brand_id: entry.brandId ?? null,
      });
    if (error && !isMissingSchema(error)) console.error('[activity] could not log email:', error.message);
  } catch (err) {
    console.error('[activity] could not log email:', err);
  }
}
