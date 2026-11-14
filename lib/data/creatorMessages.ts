import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isMissingSchema } from '@/lib/data/schemaGuard';

/**
 * Messages between BCN and a creator on one campaign (migration 0053). The
 * brand never sees these; its thread is brief_messages. Before the
 * migration is applied every read returns nothing and the thread says
 * messages aren't on yet.
 */

export interface CreatorMessage {
  id: string;
  author: 'bcn' | 'creator';
  body: string;
  at: string;
  readAt: string | null;
}

export interface CreatorThreads {
  available: boolean;
  /** By brief id. */
  byBrief: Record<string, CreatorMessage[]>;
}

const toMessage = (m: { id: string; author: 'bcn' | 'creator'; body: string; created_at: string; read_at: string | null }): CreatorMessage => ({
  id: m.id,
  author: m.author,
  body: m.body,
  at: m.created_at,
  readAt: m.read_at,
});

/** The signed-in creator's threads, under their own session. */
export async function getOwnCreatorThreads(): Promise<CreatorThreads> {
  const { data, error } = await createClient()
    .from('creator_messages')
    .select('id, brief_id, author, body, created_at, read_at')
    .order('created_at', { ascending: true });
  if (error) {
    if (!isMissingSchema(error)) console.error('[creator messages] could not read:', error.message);
    return { available: !isMissingSchema(error), byBrief: {} };
  }
  const byBrief: Record<string, CreatorMessage[]> = {};
  for (const m of data) (byBrief[m.brief_id] ??= []).push(toMessage(m));
  return { available: true, byBrief };
}

/** One brief's threads with every creator on it, for admin. By creator id. */
export async function getBriefCreatorThreads(briefId: string): Promise<{ available: boolean; byCreator: Record<string, CreatorMessage[]> }> {
  const { data, error } = await createAdminClient()
    .from('creator_messages')
    .select('id, creator_id, author, body, created_at, read_at')
    .eq('brief_id', briefId)
    .order('created_at', { ascending: true });
  if (error) return { available: !isMissingSchema(error), byCreator: {} };
  const byCreator: Record<string, CreatorMessage[]> = {};
  for (const m of data) (byCreator[m.creator_id] ??= []).push(toMessage(m));
  return { available: true, byCreator };
}

export interface UnreadCreatorMessage {
  briefId: string;
  creatorId: string;
  body: string;
  at: string;
}

/** Creator messages BCN hasn't read, newest first, for the Inbox. */
export async function getUnreadCreatorMessages(): Promise<UnreadCreatorMessage[]> {
  const { data, error } = await createAdminClient()
    .from('creator_messages')
    .select('brief_id, creator_id, body, created_at')
    .eq('author', 'creator')
    .is('read_at', null)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) return [];
  return data.map((m) => ({ briefId: m.brief_id, creatorId: m.creator_id, body: m.body, at: m.created_at }));
}
