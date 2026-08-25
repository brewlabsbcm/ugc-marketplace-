import { createAdminClient } from '@/lib/supabase/admin';
import type { Brief } from '@/lib/types';

/**
 * BCM-side reads for client briefs. Same shape as lib/data/admin.ts: no RLS
 * to lean on since briefs has none, service-role client throughout, gated
 * by the admin session cookie at the call site.
 */

export interface BriefRow extends Brief {
  creator_count: number;
}

export async function getBriefs(): Promise<BriefRow[]> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('briefs')
    .select('*, brief_creators(count)')
    .order('created_at', { ascending: false });

  if (error) throw error;

  return data.map((row) => {
    const { brief_creators, ...brief } = row as typeof row & { brief_creators: { count: number }[] };
    return { ...brief, creator_count: brief_creators[0]?.count ?? 0 };
  });
}

export async function getBrief(id: string): Promise<{ brief: Brief; creatorIds: string[] } | null> {
  const supabase = createAdminClient();

  const { data: brief, error } = await supabase.from('briefs').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!brief) return null;

  const { data: links, error: linksError } = await supabase
    .from('brief_creators')
    .select('creator_id')
    .eq('brief_id', id);
  if (linksError) throw linksError;

  return { brief, creatorIds: links.map((l) => l.creator_id) };
}
