import { randomBytes } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getApprovedCreator } from '@/lib/auth/current';
import { exchangeCode, readSnapshot, snapshotColumns } from '@/lib/instagram';
import { createSignedValue, readSignedValue, shortCookieOptions } from '@/lib/admin/session';
import { IG_CLAIM_COOKIE, IG_CLAIM_SECONDS, IG_STATE_COOKIE } from '@/lib/instagramCookies';
import { encryptPayoutValue, payoutEncryptionReady } from '@/lib/payoutCrypto';
import { recordSystemEvent } from '@/lib/health/events';
import { siteOrigin } from '@/lib/siteUrl';
import { ROUTES } from '@/lib/routes';

/**
 * Where Instagram sends the creator back. Swaps the code for a token, reads
 * the account, and stores it: on the creator's own record (from their
 * profile), or held by a signed claim until their application is sent.
 * Every way out lands back on the page they came from with ?instagram=.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const saved = await readSignedValue(request.cookies.get(IG_STATE_COOKIE)?.value, 'ig_state');
  const [nonce, from] = saved?.split(':') ?? [];
  const back = from === 'profile' ? ROUTES.creator.profile : ROUTES.becomeCreatorApply;
  const finish = (result: string, extra?: (r: NextResponse) => void) => {
    const response = NextResponse.redirect(new URL(`${back}?instagram=${result}`, request.url));
    response.cookies.delete(IG_STATE_COOKIE);
    extra?.(response);
    return response;
  };

  if (!nonce || params.get('state') !== nonce) return finish('expired');
  if (params.get('error')) return finish('denied');
  const code = params.get('code');
  if (!code) return finish('error');

  const origin = await siteOrigin();
  const token = await exchangeCode(code, `${origin}/api/instagram/callback`);
  const snapshot = token ? await readSnapshot(token.token) : null;
  if (!token || !snapshot) {
    await recordSystemEvent('warning', 'instagram', 'Instagram verification failed', { step: token ? 'read account' : 'exchange code' });
    return finish('error');
  }
  // Instagram Login only works for Business and Creator accounts; a
  // personal one comes back without the numbers BCN needs.
  if (snapshot.accountType && !['BUSINESS', 'MEDIA_CREATOR', 'CREATOR'].includes(snapshot.accountType.toUpperCase())) {
    return finish('personal');
  }

  if (!payoutEncryptionReady()) return finish('failed');

  const admin = createAdminClient();
  const columns = {
    ...snapshotColumns(snapshot),
    access_token_enc: encryptPayoutValue(token.token),
    token_expires_at: token.expiresAt,
  };

  // One Instagram account, one creator.
  const { data: existing } = await admin.from('creator_instagram').select('id, creator_id').eq('ig_user_id', snapshot.igUserId).maybeSingle();

  if (from === 'profile') {
    const creator = await getApprovedCreator();
    if (!creator) return finish('expired');
    if (existing?.creator_id && existing.creator_id !== creator.id) return finish('taken');
    if (existing && !existing.creator_id) await admin.from('creator_instagram').delete().eq('id', existing.id);
    const { error } = await admin
      .from('creator_instagram')
      .upsert({ ...columns, creator_id: creator.id, claim_token: null }, { onConflict: 'creator_id' });
    if (error) return finish('error');
    // Their Instagram on the profile becomes the verified one.
    await admin
      .from('creator_social_profiles')
      .upsert(
        { creator_id: creator.id, platform: 'instagram', handle: snapshot.username, follower_count: snapshot.followers, is_primary: true },
        { onConflict: 'creator_id,platform' }
      );
    return finish('connected');
  }

  if (existing?.creator_id) return finish('taken');
  const claim = randomBytes(24).toString('hex');
  const { error } = existing
    ? await admin.from('creator_instagram').update({ ...columns, claim_token: claim }).eq('id', existing.id)
    : await admin.from('creator_instagram').insert({ ...columns, claim_token: claim });
  if (error) return finish('error');
  const cookie = await createSignedValue('ig_claim', claim, IG_CLAIM_SECONDS);
  return finish('connected', (r) => r.cookies.set(IG_CLAIM_COOKIE, cookie, shortCookieOptions(IG_CLAIM_SECONDS)));
}
