import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Instagram API with Instagram Login (Meta). A creator taps "Verify with
 * Instagram", approves on Instagram, and comes back here: that proves they
 * own the account, and lets BCN read their followers, reach, views,
 * engagement and audience. Works for Business and Creator accounts.
 *
 * Needs INSTAGRAM_APP_ID and INSTAGRAM_APP_SECRET from a Meta developer app
 * with Instagram Login, the scopes below approved in Meta's app review, and
 * https://<site>/api/instagram/callback as a valid redirect address. Until
 * both are set, the platform hides the button and works as before.
 *
 * Every call has a timeout and fails soft: a metric Instagram won't give
 * (a small account, a personal account) is left empty, never an error.
 */

const GRAPH = 'https://graph.instagram.com/v23.0';
const SCOPES = ['instagram_business_basic', 'instagram_business_manage_insights'];

export function instagramEnabled(): boolean {
  return Boolean(process.env.INSTAGRAM_APP_ID && process.env.INSTAGRAM_APP_SECRET);
}

export function instagramAuthUrl(redirectUri: string, state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.INSTAGRAM_APP_ID ?? '',
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: SCOPES.join(','),
    state,
  });
  return `https://www.instagram.com/oauth/authorize?${params}`;
}

async function getJson<T>(url: string, init?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/** The code from the redirect, swapped for a long-lived token (60 days). */
export async function exchangeCode(code: string, redirectUri: string): Promise<{ token: string; expiresAt: string } | null> {
  const body = new URLSearchParams({
    client_id: process.env.INSTAGRAM_APP_ID ?? '',
    client_secret: process.env.INSTAGRAM_APP_SECRET ?? '',
    grant_type: 'authorization_code',
    redirect_uri: redirectUri,
    code,
  });
  const short = await getJson<{ access_token: string }>('https://api.instagram.com/oauth/access_token', { method: 'POST', body });
  if (!short?.access_token) return null;
  const long = await getJson<{ access_token: string; expires_in: number }>(
    `https://graph.instagram.com/access_token?${new URLSearchParams({
      grant_type: 'ig_exchange_token',
      client_secret: process.env.INSTAGRAM_APP_SECRET ?? '',
      access_token: short.access_token,
    })}`
  );
  const token = long?.access_token ?? short.access_token;
  const seconds = long?.expires_in ?? 60 * 60;
  return { token, expiresAt: new Date(Date.now() + seconds * 1000).toISOString() };
}

/** Extends a long-lived token another 60 days (allowed once it's a day old). */
export async function refreshToken(token: string): Promise<{ token: string; expiresAt: string } | null> {
  const res = await getJson<{ access_token: string; expires_in: number }>(
    `https://graph.instagram.com/refresh_access_token?${new URLSearchParams({ grant_type: 'ig_refresh_token', access_token: token })}`
  );
  return res ? { token: res.access_token, expiresAt: new Date(Date.now() + res.expires_in * 1000).toISOString() } : null;
}

export interface InstagramSnapshot {
  igUserId: string;
  /** The app-scoped ID (`id` on /me). Meta's disconnect and deletion
   *  requests may name the account by this one. */
  igAppUserId: string | null;
  username: string;
  accountType: string | null;
  name: string | null;
  profilePictureUrl: string | null;
  biography: string | null;
  followers: number | null;
  follows: number | null;
  mediaCount: number | null;
  reach28d: number | null;
  views28d: number | null;
  engaged28d: number | null;
  interactions28d: number | null;
  avgLikes: number | null;
  avgComments: number | null;
  engagementRate: number | null;
  demographics: Partial<Record<'age' | 'gender' | 'city' | 'country', Record<string, number>>>;
}

type InsightResponse = {
  data?: { name: string; total_value?: { value?: number; breakdowns?: { results?: { dimension_values: string[]; value: number }[] }[] } }[];
};

/** Everything BCN keeps about a connected account, read live. */
export async function readSnapshot(token: string): Promise<InstagramSnapshot | null> {
  const me = await getJson<{
    user_id?: string;
    id?: string;
    username: string;
    account_type?: string;
    name?: string;
    profile_picture_url?: string;
    biography?: string;
    followers_count?: number;
    follows_count?: number;
    media_count?: number;
  }>(
    `${GRAPH}/me?${new URLSearchParams({
      fields: 'id,user_id,username,account_type,name,profile_picture_url,biography,followers_count,follows_count,media_count',
      access_token: token,
    })}`
  );
  if (!me?.username) return null;
  const userId = me.user_id ?? me.id ?? '';

  const until = Math.floor(Date.now() / 1000);
  const since = until - 28 * 86_400;
  const totals = await getJson<InsightResponse>(
    `${GRAPH}/${userId}/insights?${new URLSearchParams({
      metric: 'reach,views,accounts_engaged,total_interactions',
      period: 'day',
      metric_type: 'total_value',
      since: String(since),
      until: String(until),
      access_token: token,
    })}`
  );
  const total = (name: string) => totals?.data?.find((d) => d.name === name)?.total_value?.value ?? null;

  // Audience shares, one breakdown at a time (Instagram allows one per call).
  const demographics: InstagramSnapshot['demographics'] = {};
  for (const breakdown of ['age', 'gender', 'city', 'country'] as const) {
    const res = await getJson<InsightResponse>(
      `${GRAPH}/${userId}/insights?${new URLSearchParams({
        metric: 'follower_demographics',
        period: 'lifetime',
        metric_type: 'total_value',
        breakdown,
        access_token: token,
      })}`
    );
    const results = res?.data?.[0]?.total_value?.breakdowns?.[0]?.results ?? [];
    const sum = results.reduce((s, r) => s + r.value, 0);
    if (sum > 0) {
      demographics[breakdown] = Object.fromEntries(
        results
          .sort((a, b) => b.value - a.value)
          .slice(0, breakdown === 'city' || breakdown === 'country' ? 8 : 10)
          .map((r) => [r.dimension_values.join(' '), Math.round((r.value / sum) * 1000) / 1000])
      );
    }
  }

  // Engagement from the latest posts.
  const media = await getJson<{ data?: { like_count?: number; comments_count?: number }[] }>(
    `${GRAPH}/me/media?${new URLSearchParams({ fields: 'like_count,comments_count', limit: '12', access_token: token })}`
  );
  const posts = media?.data ?? [];
  const avg = (key: 'like_count' | 'comments_count') =>
    posts.length ? Math.round(posts.reduce((s, p) => s + (p[key] ?? 0), 0) / posts.length) : null;
  const avgLikes = avg('like_count');
  const avgComments = avg('comments_count');
  const engagementRate =
    me.followers_count && avgLikes !== null && avgComments !== null
      ? Math.round(((avgLikes + avgComments) / me.followers_count) * 10_000) / 10_000
      : null;

  return {
    igUserId: userId,
    igAppUserId: me.id ?? null,
    username: me.username,
    accountType: me.account_type ?? null,
    name: me.name ?? null,
    profilePictureUrl: me.profile_picture_url ?? null,
    biography: me.biography ?? null,
    followers: me.followers_count ?? null,
    follows: me.follows_count ?? null,
    mediaCount: me.media_count ?? null,
    reach28d: total('reach'),
    views28d: total('views'),
    engaged28d: total('accounts_engaged'),
    interactions28d: total('total_interactions'),
    avgLikes,
    avgComments,
    engagementRate,
    demographics,
  };
}

/** The columns of creator_instagram for a snapshot. */
export function snapshotColumns(s: InstagramSnapshot) {
  return {
    ig_user_id: s.igUserId,
    ig_app_user_id: s.igAppUserId,
    username: s.username,
    account_type: s.accountType,
    name: s.name,
    profile_picture_url: s.profilePictureUrl,
    biography: s.biography,
    followers_count: s.followers,
    follows_count: s.follows,
    media_count: s.mediaCount,
    reach_28d: s.reach28d,
    views_28d: s.views28d,
    accounts_engaged_28d: s.engaged28d,
    interactions_28d: s.interactions28d,
    avg_likes: s.avgLikes,
    avg_comments: s.avgComments,
    engagement_rate: s.engagementRate,
    demographics: s.demographics,
    refreshed_at: new Date().toISOString(),
    refresh_error: null,
  };
}

/**
 * Meta's signed_request (sent when someone removes the app on Instagram or
 * asks for their data to be deleted): `signature.payload`, both base64url,
 * the signature an HMAC-SHA256 of the payload string with the app secret.
 * Returns the account ID it names, or null if it isn't genuine.
 */
export function readSignedRequest(signed: string | null | undefined): string | null {
  const secret = process.env.INSTAGRAM_APP_SECRET;
  if (!secret || !signed) return null;
  const [sig, payload] = signed.split('.', 2);
  if (!sig || !payload) return null;
  const expected = createHmac('sha256', secret).update(payload).digest();
  const given = Buffer.from(sig, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { user_id?: string | number; algorithm?: string };
    if (data.algorithm && data.algorithm.toUpperCase() !== 'HMAC-SHA256') return null;
    return data.user_id !== undefined && data.user_id !== null ? String(data.user_id) : null;
  } catch {
    return null;
  }
}
