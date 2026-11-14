import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * A creator's own categories. creator_categories has no creator-facing
 * policy (migration 0006), so it's read with the service role, scoped to
 * the id of the creator the caller already proved they are.
 */
export async function getOwnCategoryIds(creatorId: string): Promise<string[]> {
  const { data, error } = await createAdminClient().from('creator_categories').select('category_id').eq('creator_id', creatorId);
  if (error) throw error;
  return data.map((r) => r.category_id);
}
