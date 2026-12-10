import { isCronRequest } from '@/lib/auth/cronSecret';
import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { readSnapshot, refreshToken, snapshotColumns } from '@/lib/instagram';
import { decryptPayoutValue, encryptPayoutValue, payoutEncryptionReady } from '@/lib/payoutCrypto';
import { recordSystemEvent } from '@/lib/health/events';

export const maxDuration = 300;

/**
 * Weekly (vercel.json): re-reads every verified Instagram account so the
 * numbers stay current, extends each token another 60 days, and clears
 * accounts connected on applications that were never sent. Vercel calls it
 * with the CRON_SECRET; anyone else gets a 404.
 */
export async function GET(request: NextRequest) {
  if (!isCronRequest(request)) return new NextResponse(null, { status: 404 });

  const admin = createAdminClient();
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
  await admin.from('creator_instagram').delete().is('creator_id', null).lt('connected_at', weekAgo);

  const { data: rows, error } = await admin
    .from('creator_instagram')
    .select('id, access_token_enc')
    .not('creator_id', 'is', null)
    .order('refreshed_at', { ascending: true })
    .limit(200);
  if (error) return NextResponse.json({ ok: false }, { status: 500 });

  let refreshed = 0;
  let failed = 0;
  for (const row of rows) {
    const token = row.access_token_enc ? String(decryptPayoutValue(row.access_token_enc)) : null;
    if (!token) continue;
    const renewed = await refreshToken(token);
    const current = renewed?.token ?? token;
    const snapshot = await readSnapshot(current);
    if (!snapshot) {
      failed += 1;
      await admin.from('creator_instagram').update({ refresh_error: 'Instagram didn’t answer, or the creator removed access.' }).eq('id', row.id);
      continue;
    }
    await admin
      .from('creator_instagram')
      .update({
        ...snapshotColumns(snapshot),
        // Without the key the old token is kept as it is: nothing is saved in plain text.
        ...(renewed && payoutEncryptionReady() ? { access_token_enc: encryptPayoutValue(renewed.token), token_expires_at: renewed.expiresAt } : {}),
      })
      .eq('id', row.id);
    refreshed += 1;
  }

  if (failed > 0) await recordSystemEvent('warning', 'instagram', `${failed} Instagram account(s) couldn’t be refreshed`, { refreshed, failed });
  return NextResponse.json({ ok: true, refreshed, failed });
}
