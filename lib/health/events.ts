import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import type { Json } from '@/lib/database.types';

export type SystemEventLevel = 'error' | 'warning';

/**
 * Writes one problem to the health log (system_events, migration 0047), so
 * owners see it in Settings → Health instead of someone having to ask. The
 * same problem again (same source and message) adds to that row's count.
 *
 * Never throws: recording a problem must not cause another one. Keep
 * `details` free of passwords, tokens and payment details.
 */
export async function recordSystemEvent(
  level: SystemEventLevel,
  source: string,
  message: string,
  details: Record<string, unknown> = {}
): Promise<void> {
  // `next dev` shares the live database, so problems from a laptop (half-saved
  // files mid-edit, missing local env) would show on the live health page.
  // In development they go to the terminal instead.
  if (process.env.NODE_ENV !== 'production') {
    console.warn(`[health] ${level} ${source}: ${message}`);
    return;
  }
  try {
    // Ids and numbers vary between occurrences of the same problem, so
    // they're left out of the fingerprint.
    const shape = message.replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, ':id').replace(/\d+/g, '#');
    // Web Crypto, not node:crypto: instrumentation.ts is bundled for the edge too.
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${source}|${shape}`));
    const fingerprint = Array.from(new Uint8Array(digest).slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
    await createAdminClient().rpc('record_system_event', {
      p_level: level,
      p_source: source,
      p_message: message.slice(0, 1000),
      p_details: details as Json,
      p_fingerprint: fingerprint,
    });
  } catch {
    // Health log unavailable (e.g. before migration 0047): nothing else to do.
  }
}

/**
 * The database said no behind a "Could not ..." answer. The person gets the
 * plain sentence; the real error goes to the health log, so a screen that
 * keeps failing shows up in Settings, Health instead of only in one person's
 * toast. Use it wherever an action turns a database error into a message.
 */
export async function failed(
  source: string,
  message: string,
  error: { message?: string; code?: string } | null | undefined,
  details: Record<string, unknown> = {}
): Promise<{ ok: false; message: string }> {
  await recordSystemEvent('warning', `action:${source}`, message, { ...details, error: error?.message ?? null, code: error?.code ?? null });
  return { ok: false, message };
}
