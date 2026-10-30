/** True when a query failed only because a table or column from a migration
 *  that hasn't been applied yet isn't there: PostgREST's "not in the schema
 *  cache" (table PGRST205, column PGRST204) or Postgres' undefined table
 *  (42P01) / column (42703). Reads use it to fall back to "nothing yet"
 *  instead of breaking the page; writes use it to say which migration to
 *  apply. */
export function isMissingSchema(error: { code?: string } | null | undefined): boolean {
  return ['PGRST205', 'PGRST204', '42P01', '42703'].includes(error?.code ?? '');
}

export const NEEDS_0042 = 'This needs migration 0042. Apply it in the Supabase SQL Editor first.';

/** Video due dates by "briefId:creatorId" (migration 0042), read on their
 *  own so a missing column doesn't break the bigger query they sit beside. */
export async function getVideoDueDates(
  supabase: { from: (table: 'brief_creators') => any },
  briefIds: string[]
): Promise<Map<string, string | null>> {
  if (briefIds.length === 0) return new Map();
  const { data, error } = await supabase
    .from('brief_creators')
    .select('brief_id, creator_id, video_due_date')
    .in('brief_id', briefIds);
  if (error) {
    if (!isMissingSchema(error)) console.error('[due dates] could not read:', error.message);
    return new Map();
  }
  return new Map(
    (data as { brief_id: string; creator_id: string; video_due_date: string | null }[]).map((r) => [
      `${r.brief_id}:${r.creator_id}`,
      r.video_due_date,
    ])
  );
}
