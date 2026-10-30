import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createAdminClient } from '@/lib/supabase/admin';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import type { Database } from '@/lib/database.types';

/**
 * Reads for the admin's day-to-day tools from migration 0042: a brief's
 * timeline, its thread with the brand, applicant reviews and leads. Every
 * one returns empty, not an error, until that migration is applied, so the
 * pages around them keep working.
 */

function soft<T>(label: string, error: { code?: string; message: string } | null, data: T[] | null): T[] {
  if (error) {
    if (!isMissingSchema(error)) console.error(`[operations] ${label}:`, error.message);
    return [];
  }
  return data ?? [];
}

export interface TimelineEntry {
  id: string;
  kind: 'activity' | 'note' | 'email';
  actor: string | null;
  summary: string;
  at: string;
  /** Emails only: whether the provider accepted it. */
  delivered?: boolean;
}

/** Activity, internal notes and every email sent about the brief, newest first. */
export async function getBriefTimeline(briefId: string): Promise<TimelineEntry[]> {
  const admin = createAdminClient();
  const [events, emails] = await Promise.all([
    admin.from('brief_events').select('*').eq('brief_id', briefId).order('created_at', { ascending: false }).limit(300),
    admin.from('email_log').select('*').eq('brief_id', briefId).order('created_at', { ascending: false }).limit(300),
  ]);

  const entries: TimelineEntry[] = [
    ...soft('timeline events', events.error, events.data).map((e) => ({
      id: e.id,
      kind: e.kind,
      actor: e.actor,
      summary: e.summary,
      at: e.created_at,
    })),
    ...soft('timeline emails', emails.error, emails.data).map((m) => ({
      id: m.id,
      kind: 'email' as const,
      actor: null,
      summary: `Email to ${m.to_email}: "${m.subject}"`,
      at: m.created_at,
      delivered: m.delivered,
    })),
  ];
  return entries.sort((a, b) => b.at.localeCompare(a.at));
}

export interface BriefMessage {
  id: string;
  author: 'bcn' | 'brand';
  authorEmail: string | null;
  body: string;
  at: string;
}

/** The brief's thread with the brand, oldest first. Admin passes the
 *  service role; the brand passes its own session (RLS keeps it to its own
 *  briefs). */
export async function getBriefMessages(supabase: SupabaseClient<Database>, briefId: string): Promise<BriefMessage[]> {
  const { data, error } = await supabase
    .from('brief_messages')
    .select('*')
    .eq('brief_id', briefId)
    .order('created_at', { ascending: true });
  return soft('messages', error, data).map((m) => ({
    id: m.id,
    author: m.author,
    authorEmail: m.author_email,
    body: m.body,
    at: m.created_at,
  }));
}

export type Lead = Database['public']['Tables']['leads']['Row'];

export async function getLeads(): Promise<Lead[]> {
  const { data, error } = await createAdminClient().from('leads').select('*').order('created_at', { ascending: false });
  return soft('leads', error, data);
}

/** Threads for several briefs at once, by brief id (the brand's Briefs
 *  page). Same RLS rule as getBriefMessages. */
export async function getMessagesForBriefs(
  supabase: SupabaseClient<Database>,
  briefIds: string[]
): Promise<Record<string, BriefMessage[]>> {
  if (briefIds.length === 0) return {};
  const { data, error } = await supabase
    .from('brief_messages')
    .select('*')
    .in('brief_id', briefIds)
    .order('created_at', { ascending: true });
  const byBrief: Record<string, BriefMessage[]> = {};
  for (const m of soft('messages', error, data)) {
    (byBrief[m.brief_id] ??= []).push({ id: m.id, author: m.author, authorEmail: m.author_email, body: m.body, at: m.created_at });
  }
  return byBrief;
}

export interface ReferenceFile {
  id: string;
  name: string;
}

/** Files brands attached to briefs (migration 0043), by brief id. Callers
 *  pass only brief ids the caller has already been shown to own (the
 *  brand's own RLS-read briefs) or is admin for. */
export async function getReferenceFiles(briefIds: string[]): Promise<Record<string, ReferenceFile[]>> {
  if (briefIds.length === 0) return {};
  const { data, error } = await createAdminClient()
    .from('brief_reference_files')
    .select('id, brief_id, name')
    .in('brief_id', briefIds)
    .order('created_at', { ascending: true });
  const byBrief: Record<string, ReferenceFile[]> = {};
  for (const f of soft('reference files', error, data)) (byBrief[f.brief_id] ??= []).push({ id: f.id, name: f.name });
  return byBrief;
}
