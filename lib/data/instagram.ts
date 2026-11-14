import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';

/** What any screen may show about a verified Instagram account. The access
 *  token is never read here. */
export interface InstagramSummary {
  username: string;
  accountType: string | null;
  profilePictureUrl: string | null;
  followers: number | null;
  mediaCount: number | null;
  reach28d: number | null;
  views28d: number | null;
  engaged28d: number | null;
  avgLikes: number | null;
  avgComments: number | null;
  engagementRate: number | null;
  demographics: Partial<Record<'age' | 'gender' | 'city' | 'country', Record<string, number>>>;
  refreshedAt: string;
}

const COLUMNS =
  'creator_id, claim_token, username, account_type, profile_picture_url, followers_count, media_count, reach_28d, views_28d, accounts_engaged_28d, avg_likes, avg_comments, engagement_rate, demographics, refreshed_at';

type Row = {
  creator_id: string | null;
  username: string;
  account_type: string | null;
  profile_picture_url: string | null;
  followers_count: number | null;
  media_count: number | null;
  reach_28d: number | null;
  views_28d: number | null;
  accounts_engaged_28d: number | null;
  avg_likes: number | null;
  avg_comments: number | null;
  engagement_rate: number | null;
  demographics: unknown;
  refreshed_at: string;
};

function toSummary(r: Row): InstagramSummary {
  return {
    username: r.username,
    accountType: r.account_type,
    profilePictureUrl: r.profile_picture_url,
    followers: r.followers_count,
    mediaCount: r.media_count,
    reach28d: r.reach_28d,
    views28d: r.views_28d,
    engaged28d: r.accounts_engaged_28d,
    avgLikes: r.avg_likes === null ? null : Number(r.avg_likes),
    avgComments: r.avg_comments === null ? null : Number(r.avg_comments),
    engagementRate: r.engagement_rate === null ? null : Number(r.engagement_rate),
    demographics: (r.demographics ?? {}) as InstagramSummary['demographics'],
    refreshedAt: r.refreshed_at,
  };
}

/** Verified Instagram by creator id. Empty before migration 0055. */
export async function getInstagramByCreator(creatorIds: string[]): Promise<Map<string, InstagramSummary>> {
  if (creatorIds.length === 0) return new Map();
  const { data, error } = await createAdminClient().from('creator_instagram').select(COLUMNS).in('creator_id', creatorIds);
  if (error || !data) return new Map();
  return new Map((data as Row[]).map((r) => [r.creator_id!, toSummary(r)]));
}

/** An application's connected account, before the creator exists. */
export async function getInstagramByClaim(claimToken: string): Promise<InstagramSummary | null> {
  const { data, error } = await createAdminClient().from('creator_instagram').select(COLUMNS).eq('claim_token', claimToken).maybeSingle();
  if (error || !data) return null;
  return toSummary(data as Row);
}

/**
 * Deletes everything BCN keeps from an Instagram account (Meta's
 * disconnect or deletion request): the verified numbers and the token.
 * The handle the creator typed on their profile stays; it's theirs, not
 * Instagram's. Matches either ID Meta may send. Returns how many rows went.
 */
/** A creator's own Disconnect: deletes their verified numbers and the token. */
export async function forgetInstagramForCreator(creatorId: string): Promise<number> {
  const { data, error } = await createAdminClient().from('creator_instagram').delete().eq('creator_id', creatorId).select('id');
  if (error) throw error;
  return data.length;
}

export async function forgetInstagramAccount(instagramId: string): Promise<number> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('creator_instagram')
    .delete()
    .or(`ig_user_id.eq.${instagramId},ig_app_user_id.eq.${instagramId}`)
    .select('id');
  if (error) throw error;
  return data.length;
}
