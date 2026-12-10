'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSession } from '@/lib/admin/guard';
import { can } from '@/lib/permissions';
import { ADMIN_SESSION_ENDED } from '@/lib/auth/messages';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { ROUTES } from '@/lib/routes';

/**
 * Admin, Settings, Lists: the choices creators and briefs pick from.
 * Every admin can edit them. An item is never deleted, only hidden: values
 * already saved on creators keep their label, and hiding is undone with
 * one click. The stored value (slug) never changes once made, so renaming
 * is always safe.
 */

export type ListKey = 'category' | 'style' | 'language' | 'equipment';

export interface ListActionResult {
  ok: boolean;
  message: string;
}

const labelSchema = z.string().trim().min(1, 'Type a name.').max(80, 'Keep it under 80 characters.');
const listSchema = z.enum(['category', 'style', 'language', 'equipment']);

const NEEDS_0053 = 'Editing languages and equipment needs migration 0053. Apply it in the Supabase SQL Editor first.';

function slugify(label: string): string {
  return (
    label
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^\p{L}\p{N}]+/gu, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 50) || `item_${Date.now().toString(36)}`
  );
}

function done(message: string): ListActionResult {
  revalidatePath(`${ROUTES.admin.settings}/lists`);
  revalidatePath(ROUTES.becomeCreatorApply);
  return { ok: true, message };
}

/** The lists feed the public forms and briefs: Super Admins and Executors change them, Finance + HR does not. */
async function listsRefusal(): Promise<{ ok: false; message: string } | null> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  return can(session.role, 'campaigns.create') ? null : { ok: false, message: 'Your role cannot change these lists.' };
}

export async function addListItem(list: ListKey, rawLabel: string): Promise<ListActionResult> {
  const refused = await listsRefusal();
  if (refused) return refused;
  const parsedList = listSchema.safeParse(list);
  const parsed = labelSchema.safeParse(rawLabel);
  if (!parsedList.success) return { ok: false, message: 'That list doesn’t exist.' };
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const label = parsed.data;
  const slug = slugify(label);
  const admin = createAdminClient();

  if (list === 'category' || list === 'style') {
    const table = list === 'category' ? 'categories' : 'content_styles';
    const { data: last } = await admin.from(table).select('sort_order').order('sort_order', { ascending: false }).limit(1).maybeSingle();
    const { error } = await admin.from(table).insert({ slug, label, sort_order: (last?.sort_order ?? 0) + 10, is_active: true });
    if (error?.code === '23505') return { ok: false, message: `“${label}” is already on this list. Show it again if it’s hidden.` };
    if (error) return { ok: false, message: 'We couldn’t add that. Try again.' };
    return done(`Added “${label}”.`);
  }

  const { data: last, error: readError } = await admin
    .from('option_items')
    .select('sort_order')
    .eq('list', list)
    .order('sort_order', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (isMissingSchema(readError)) return { ok: false, message: NEEDS_0053 };
  const { error } = await admin.from('option_items').insert({ list, value: slug, label, sort_order: (last?.sort_order ?? 0) + 10 });
  if (error?.code === '23505') return { ok: false, message: `“${label}” is already on this list. Show it again if it’s hidden.` };
  if (error) return { ok: false, message: 'We couldn’t add that. Try again.' };
  return done(`Added “${label}”.`);
}

function tableFor(list: ListKey) {
  return list === 'category' ? 'categories' : list === 'style' ? 'content_styles' : 'option_items';
}

export async function renameListItem(list: ListKey, id: string, rawLabel: string): Promise<ListActionResult> {
  const refused = await listsRefusal();
  if (refused) return refused;
  const parsed = labelSchema.safeParse(rawLabel);
  if (!listSchema.safeParse(list).success || !z.string().uuid().safeParse(id).success) return { ok: false, message: 'That item doesn’t exist.' };
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const { error } = await createAdminClient().from(tableFor(list)).update({ label: parsed.data }).eq('id', id);
  if (isMissingSchema(error)) return { ok: false, message: NEEDS_0053 };
  if (error) return { ok: false, message: 'We couldn’t rename that. Try again.' };
  return done('Renamed.');
}

export async function setListItemActive(list: ListKey, id: string, active: boolean): Promise<ListActionResult> {
  const refused = await listsRefusal();
  if (refused) return refused;
  if (!listSchema.safeParse(list).success || !z.string().uuid().safeParse(id).success) return { ok: false, message: 'That item doesn’t exist.' };

  const { error } = await createAdminClient().from(tableFor(list)).update({ is_active: active }).eq('id', id);
  if (isMissingSchema(error)) return { ok: false, message: NEEDS_0053 };
  if (error) return { ok: false, message: 'We couldn’t change that. Try again.' };
  return done(active ? 'Shown on forms again.' : 'Hidden from forms. Creators who already chose it keep it.');
}

/** Moves an item one place up or down by swapping its order with the
 *  neighbour's. */
export async function moveListItem(list: ListKey, id: string, direction: 'up' | 'down'): Promise<ListActionResult> {
  const refused = await listsRefusal();
  if (refused) return refused;
  if (!listSchema.safeParse(list).success || !z.string().uuid().safeParse(id).success) return { ok: false, message: 'That item doesn’t exist.' };

  const admin = createAdminClient();
  const table = tableFor(list);
  const { data: rows, error } =
    table === 'option_items'
      ? await admin.from('option_items').select('id, sort_order').eq('list', list as 'language' | 'equipment').order('sort_order')
      : await admin.from(table).select('id, sort_order').order('sort_order');
  if (isMissingSchema(error)) return { ok: false, message: NEEDS_0053 };
  if (error || !rows) return { ok: false, message: 'We couldn’t reorder that. Try again.' };

  const index = rows.findIndex((r) => r.id === id);
  const other = rows[direction === 'up' ? index - 1 : index + 1];
  if (index < 0 || !other) return { ok: true, message: 'Already at the end.' };

  // Re-number evenly first, so equal sort orders can still be swapped.
  const ordered = rows.map((r, i) => ({ id: r.id, sort_order: (i + 1) * 10 }));
  const a = ordered[index];
  const b = ordered[direction === 'up' ? index - 1 : index + 1];
  [a.sort_order, b.sort_order] = [b.sort_order, a.sort_order];
  const results = await Promise.all(ordered.map((r) => admin.from(table).update({ sort_order: r.sort_order }).eq('id', r.id)));
  if (results.some((r) => r.error)) return { ok: false, message: 'We couldn’t reorder that. Refresh and try again.' };
  return done('Moved.');
}
