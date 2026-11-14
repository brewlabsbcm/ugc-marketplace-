'use server';

import { createClient } from '@/lib/supabase/server';
import { getApprovedCreator } from '@/lib/auth/current';
import { SESSION_ENDED_MESSAGE } from '@/lib/auth/messages';
import { CURRENT_AGREEMENT_VERSION } from '@/lib/agreement';
import type { ActionResult } from '@/app/actions/auth';

/**
 * Called directly from a click handler (see components/creator/AgreementGate.tsx),
 * not a <form action> — doesn't redirect itself, same reason loginWithPassword
 * doesn't: a server action ending in redirect() breaks when invoked as a plain
 * function. The caller navigates to the dashboard on ok:true.
 */
export async function acceptAgreement(): Promise<ActionResult> {
  const creator = await getApprovedCreator();
  if (!creator) return { ok: false, message: SESSION_ENDED_MESSAGE };

  const supabase = createClient();
  const { error } = await supabase.from('creator_agreement_acceptances').insert({
    creator_id: creator.id,
    agreement_version: CURRENT_AGREEMENT_VERSION,
  });

  // A unique-violation here means this version was already accepted (e.g. a
  // double click) — not a real failure, just treat it as success.
  if (error && error.code !== '23505') {
    return { ok: false, message: 'We couldn’t record your acceptance. Try again.' };
  }

  return { ok: true, message: 'Accepted.' };
}
