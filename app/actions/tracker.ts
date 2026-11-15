'use server';

import { ADMIN_SESSION_ENDED } from '@/lib/auth/messages';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSession } from '@/lib/admin/guard';
import { logBriefEvent } from '@/lib/activity';
import { dealState } from '@/lib/data/dealState';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { isHttpUrl } from '@/lib/safeUrl';
import { ROUTES } from '@/lib/routes';

export interface TrackerActionResult {
  ok: boolean;
  message: string;
}

const NEEDS_0048 = 'This needs migration 0048. Apply it in the Supabase SQL Editor first.';

const optionalLink = (what: string) =>
  z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === '' || isHttpUrl(v), `${what}: paste a full link starting with https://`);

const money = (what: string) =>
  z
    .number({ error: `${what}: numbers only, e.g. 3000.` })
    .int(`${what}: whole rupees.`)
    .min(0, `${what}: numbers only, e.g. 3000.`)
    .max(10_000_000, `${what}: check the amount.`)
    .nullable();

const detailsSchema = z.object({
  products: z
    .array(
      z.object({
        name: z.string().trim().min(1, 'Give every product a name, or remove the row.').max(120),
        mrp: money('MRP'),
        size: z.string().trim().max(40),
        link: optionalLink('Product link'),
      })
    )
    .max(10, '10 products at most.'),
  /** BCN's own note, the sheet's "Remarks". Never shown to anyone else. */
  note: z.string().trim().max(500),
})
  // Each is saved from where it sits in the creator's panel (products on
  // Product shipping, the note on its own), so either can be sent alone.
  .partial();

export type CreatorDetailsInput = z.input<typeof detailsSchema>;

/**
 * Saves BCN's columns for one creator on a campaign: the products sent
 * (name, MRP, size), BCN's note, or both. Turnaround isn't set here: due
 * dates use the creator's own profile answer (lib/data/autoDue.ts). What the creator is
 * paid isn't here (it's the brief's creator pay), and neither is their
 * invoice, which is on the Payment step (saveInvoiceLink). An upsert only
 * writes the columns it's given, so everything else is left as it is.
 */
export async function saveCreatorDetails(
  briefId: string,
  creatorId: string,
  brandId: string,
  input: CreatorDetailsInput
): Promise<TrackerActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };

  const parsed = detailsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const details = parsed.data;

  const admin = createAdminClient();
  const { data: link } = await admin
    .from('brief_creators')
    .select('creator_id')
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId)
    .maybeSingle();
  if (!link) return { ok: false, message: 'This creator is no longer on the brief.' };

  const { error } = await admin.from('brief_creator_tracking').upsert({
    brief_id: briefId,
    creator_id: creatorId,
    ...(details.products !== undefined
      ? { products: details.products.map((p) => ({ name: p.name, mrp: p.mrp, size: p.size || null, link: p.link || null })) }
      : {}),
    ...(details.note !== undefined ? { note: details.note || null } : {}),
    updated_at: new Date().toISOString(),
    updated_by: session.email,
  });
  if (isMissingSchema(error)) return { ok: false, message: NEEDS_0048 };
  if (error) return { ok: false, message: 'Could not save. Try again.' };

  const what = [
    details.products !== undefined && 'products',
    details.note !== undefined && 'note',
  ].filter(Boolean);
  const { data: creator } = await admin.from('creators').select('full_name').eq('id', creatorId).maybeSingle();
  await logBriefEvent({ briefId, creatorId, actor: session.email, summary: `Updated ${creator?.full_name ?? 'a creator'}'s ${what.join(' and ')}` });

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  revalidatePath(ROUTES.admin.briefs);
  return { ok: true, message: 'Saved.' };
}

/**
 * The creator's invoice, on their Payment step: a link to it (usually
 * Drive). Owners only, like the rest of a creator's payment details; the
 * internal team sees only whether it has come in. An empty link clears it.
 */
export async function saveInvoiceLink(
  briefId: string,
  creatorId: string,
  brandId: string,
  invoiceLink: string
): Promise<TrackerActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  if (session.role !== 'owner') return { ok: false, message: 'Only owners can add invoices.' };
  if ((await dealState(briefId, creatorId)).agreed) {
    return { ok: false, message: 'Invoices are made on the platform now. The creator sends theirs from Earnings, Invoices, and you pay it from the campaign’s Payments tab.' };
  }

  const parsed = optionalLink('Invoice link').safeParse(invoiceLink);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const link = parsed.data || null;

  const admin = createAdminClient();
  const { data: existing, error: readError } = await admin
    .from('brief_creator_tracking')
    .select('invoice_received_at')
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId)
    .maybeSingle();
  if (isMissingSchema(readError)) return { ok: false, message: NEEDS_0048 };

  const { error } = await admin.from('brief_creator_tracking').upsert({
    brief_id: briefId,
    creator_id: creatorId,
    invoice_link: link,
    invoice_received_at: link ? existing?.invoice_received_at ?? new Date().toISOString() : null,
    updated_at: new Date().toISOString(),
    updated_by: session.email,
  });
  if (error) return { ok: false, message: 'Could not save the invoice. Try again.' };

  const { data: creator } = await admin.from('creators').select('full_name').eq('id', creatorId).maybeSingle();
  await logBriefEvent({
    briefId,
    creatorId,
    actor: session.email,
    summary: link ? `Added ${creator?.full_name ?? 'a creator'}'s invoice` : `Removed ${creator?.full_name ?? 'a creator'}'s invoice`,
  });

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  return { ok: true, message: link ? 'Invoice saved.' : 'Invoice removed.' };
}

/**
 * On a brief whose product goes back after the shoot: marks this creator's
 * product as returned (or not yet), shown on their Product shipping step
 * and in the sheet (migration 0051).
 */
export async function markProductReturned(
  briefId: string,
  creatorId: string,
  brandId: string,
  returned: boolean
): Promise<TrackerActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };

  const admin = createAdminClient();
  const { error } = await admin.from('brief_creator_tracking').upsert({
    brief_id: briefId,
    creator_id: creatorId,
    product_returned_at: returned ? new Date().toISOString() : null,
    updated_at: new Date().toISOString(),
    updated_by: session.email,
  });
  if (isMissingSchema(error)) return { ok: false, message: 'This needs migration 0051. Apply it in the Supabase SQL Editor first.' };
  if (error) return { ok: false, message: 'Could not save. Try again.' };

  const { data: creator } = await admin.from('creators').select('full_name').eq('id', creatorId).maybeSingle();
  await logBriefEvent({
    briefId,
    creatorId,
    actor: session.email,
    summary: returned ? `Marked ${creator?.full_name ?? 'a creator'}'s product as returned` : `Marked ${creator?.full_name ?? 'a creator'}'s product as not returned yet`,
  });
  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  return { ok: true, message: returned ? 'Marked returned.' : 'Marked not returned.' };
}

export interface ListMatch {
  line: string;
  creatorId: string | null;
  name: string | null;
  /** Already on this brief, so adding skips them. */
  onBrief: boolean;
}

/** An Instagram handle from a pasted line: "@name", "name", or a profile
 *  link with any tracking on the end. */
function handleFrom(line: string): string {
  return line
    .trim()
    .replace(/^@/, '')
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
    .replace(/[/?#].*$/, '')
    .toLowerCase();
}

/**
 * Matches a pasted list (one per line: an Instagram handle or link, or a
 * full name, straight out of a sheet column) against approved creators, so
 * a whole campaign's roster can be added at once instead of one search at
 * a time. Read-only: adding them is addManyToShortlist, after the admin
 * has seen who matched.
 */
export async function matchCreatorList(briefId: string, text: string): Promise<{ ok: boolean; message: string; matches: ListMatch[] }> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED, matches: [] };

  const lines = [...new Set(text.split(/[\n,]+/).map((l) => l.trim()).filter(Boolean))].slice(0, 300);
  if (lines.length === 0) return { ok: false, message: 'Paste at least one handle or name.', matches: [] };

  const admin = createAdminClient();
  // Every Instagram handle, matched here rather than in the query: handles
  // are stored as each creator typed them, in any case.
  const [{ data: socials }, { data: creators }, { data: onBrief }] = await Promise.all([
    admin.from('creator_social_profiles').select('creator_id, handle').eq('platform', 'instagram'),
    admin.from('creators').select('id, full_name, status').eq('status', 'approved'),
    admin.from('brief_creators').select('creator_id').eq('brief_id', briefId),
  ]);

  const approved = new Map((creators ?? []).map((c) => [c.id, c.full_name]));
  const byHandle = new Map(
    (socials ?? []).filter((s) => approved.has(s.creator_id)).map((s) => [handleFrom(s.handle), s.creator_id])
  );
  const byName = new Map<string, string | null>();
  for (const [id, name] of approved) {
    const key = name.trim().toLowerCase();
    // Two approved creators with the same name: not a safe match.
    byName.set(key, byName.has(key) ? null : id);
  }
  const already = new Set((onBrief ?? []).map((r) => r.creator_id));

  const matches = lines.map((line) => {
    const creatorId = byHandle.get(handleFrom(line)) ?? byName.get(line.toLowerCase()) ?? null;
    return { line, creatorId, name: creatorId ? approved.get(creatorId) ?? null : null, onBrief: creatorId ? already.has(creatorId) : false };
  });
  const found = matches.filter((m) => m.creatorId).length;
  return { ok: true, message: `Found ${found} of ${lines.length}.`, matches };
}
