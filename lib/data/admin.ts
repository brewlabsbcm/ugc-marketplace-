import type { SupabaseClient } from '@supabase/supabase-js';
import { createAdminClient } from '@/lib/supabase/admin';
import type { AdminNote, Creator, SocialPlatform } from '@/lib/types';
import type { Database } from '@/lib/database.types';

/**
 * BCN-side reads. Admins have no Supabase session (see lib/admin/session.ts),
 * so there's no RLS to lean on here — the service-role client bypasses it
 * entirely, and the admin session cookie (checked by middleware and by each
 * caller) is what actually gates access to these functions.
 */

export interface CreatorCategoryTag {
  id: string;
  label: string;
}

export interface CreatorRow extends Creator {
  categories: CreatorCategoryTag[];
  social_profiles: { platform: SocialPlatform; handle: string; follower_count: number | null }[];
  sample_links: string[];
}

const CREATOR_SELECT = `*,
       creator_social_profiles ( platform, handle, follower_count ),
       creator_sample_links ( url )`;

function toCreatorRow(row: object, categories: CreatorCategoryTag[]): CreatorRow {
  const { creator_social_profiles, creator_sample_links, ...creator } = row as typeof row & {
    creator_social_profiles: { platform: SocialPlatform; handle: string; follower_count: number | null }[];
    creator_sample_links: { url: string }[];
  };

  return {
    ...(creator as Creator),
    categories,
    social_profiles: creator_social_profiles,
    sample_links: creator_sample_links.map((l) => l.url),
  };
}

/**
 * creator_categories -> categories is embedded from creator_categories
 * itself, one hop, rather than nested two hops under creators. Two flat
 * queries merged in code, not because a one-hop embed avoids the type-level
 * SelectQueryError below — it doesn't, this hand-maintained database.types.ts
 * has no Relationships metadata for any table, so every embed here hits it —
 * but because a real two-hop nested embed can silently return the wrong
 * shape at runtime too, not just fail to typecheck, and that's a much worse
 * class of bug to chase. The intersection cast below is the same trick the
 * rest of this file already uses: PostgREST returns the real joined rows
 * regardless of what TypeScript can prove about them.
 */
export async function getCategoryTagsByCreator(
  supabase: SupabaseClient<Database>,
  creatorIds?: string[]
): Promise<Map<string, CreatorCategoryTag[]>> {
  let query = supabase.from('creator_categories').select('creator_id, categories ( id, label )');
  if (creatorIds) query = query.in('creator_id', creatorIds);

  const { data, error } = await query;
  if (error) throw error;

  const byCreator = new Map<string, CreatorCategoryTag[]>();
  for (const row of data) {
    const link = row as typeof row & { creator_id: string; categories: CreatorCategoryTag | null };
    if (!link.categories) continue;
    const list = byCreator.get(link.creator_id) ?? [];
    list.push(link.categories);
    byCreator.set(link.creator_id, list);
  }
  return byCreator;
}

/** Every creator, or only those with `status` (the shortlist picker needs
 *  approved creators only, so it doesn't load the whole roster). */
export async function getCreatorQueue(options: { status?: Creator['status'] } = {}): Promise<CreatorRow[]> {
  const supabase = createAdminClient();
  let query = supabase.from('creators').select(CREATOR_SELECT).order('created_at', { ascending: false });
  if (options.status) query = query.eq('status', options.status);

  const [{ data, error }, categoriesByCreator] = await Promise.all([
    query,
    getCategoryTagsByCreator(supabase),
  ]);

  if (error) throw error;

  return data.map((row) => toCreatorRow(row, categoriesByCreator.get((row as { id: string }).id) ?? []));
}

export async function getCreatorForEdit(creatorId: string): Promise<CreatorRow | null> {
  // A mistyped link is "not found", not a database error.
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(creatorId)) return null;
  const supabase = createAdminClient();

  const [{ data, error }, categoriesByCreator] = await Promise.all([
    supabase.from('creators').select(CREATOR_SELECT).eq('id', creatorId).maybeSingle(),
    getCategoryTagsByCreator(supabase, [creatorId]),
  ]);

  if (error) throw error;
  if (!data) return null;

  return toCreatorRow(data, categoriesByCreator.get(creatorId) ?? []);
}

export async function getNotesFor(creatorId: string): Promise<AdminNote[]> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('admin_notes')
    .select('*')
    .eq('creator_id', creatorId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data;
}

export interface CreatorContact {
  /** Null for creators imported without one (no login yet): skip their emails. */
  email: string | null;
  fullName: string;
}

/** Small shared lookup for the journey-status emails (app/actions/brief.ts,
 *  journey.ts, brand-portal.ts) — each of those only has a creatorId on
 *  hand, not the email/name needed to send anything. Takes the caller's own
 *  admin client rather than making a new one, since every call site already
 *  has one open for the write it just made. */
export async function getCreatorContact(
  supabase: SupabaseClient<Database>,
  creatorId: string
): Promise<CreatorContact | null> {
  const { data } = await supabase.from('creators').select('email, full_name').eq('id', creatorId).maybeSingle();
  if (!data) return null;
  return { email: data.email, fullName: data.full_name };
}
