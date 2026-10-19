import { createClient } from '@/lib/supabase/server';
import { CURRENT_AGREEMENT_VERSION } from '@/lib/agreement';

/** RLS scopes this to the caller's own creator row — see migration 0023. */
export async function hasAcceptedCurrentAgreement(creatorId: string): Promise<boolean> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('creator_agreement_acceptances')
    .select('id')
    .eq('creator_id', creatorId)
    .eq('agreement_version', CURRENT_AGREEMENT_VERSION)
    .maybeSingle();

  if (error) throw error;
  return !!data;
}
