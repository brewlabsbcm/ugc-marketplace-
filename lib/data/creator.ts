import { createClient } from '@/lib/supabase/server';
import type { Creator, SampleLink, SocialProfile } from '@/lib/types';

/**
 * Server-side reads for the signed-in creator. Every query here runs under
 * the user's own session, so RLS is what scopes it to their row. None of
 * these functions filter by id defensively, because the database already
 * refuses to return anyone else's.
 */

export async function getCurrentCreator(): Promise<Creator | null> {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase.from('creators').select('*').maybeSingle();
  if (error) throw error;
  return data;
}

export async function getSocialProfiles(creatorId: string): Promise<SocialProfile[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('creator_social_profiles')
    .select('*')
    .eq('creator_id', creatorId)
    .order('is_primary', { ascending: false })
    .order('created_at');

  if (error) throw error;
  return data;
}

export async function getSampleLinks(creatorId: string): Promise<SampleLink[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('creator_sample_links')
    .select('*')
    .eq('creator_id', creatorId)
    .order('created_at');

  if (error) throw error;
  return data;
}
