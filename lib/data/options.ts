import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { LANGUAGES } from '@/lib/languages';
import { EQUIPMENT_OPTIONS } from '@/lib/options';
import type { Option } from '@/components/shared/OptionTile';
import type { Category, ContentStyle } from '@/lib/types';

/**
 * Option lists live in the database so BCN can edit them in Admin,
 * Settings, Lists. Nothing in a component hardcodes these. Read once per
 * request.
 */

export const getCategories = cache(async (): Promise<Category[]> => {
  const { data, error } = await createClient().from('categories').select('*').eq('is_active', true).order('sort_order');
  if (error) throw error;
  return data;
});

export const getContentStyles = cache(async (): Promise<ContentStyle[]> => {
  const { data, error } = await createClient().from('content_styles').select('*').eq('is_active', true).order('sort_order');
  if (error) throw error;
  return data;
});

/** The lists kept in `option_items` (migration 0053). */
export type OptionListKey = 'language' | 'equipment';

export const OPTION_LIST_LABELS: Record<OptionListKey, string> = { language: 'Languages', equipment: 'Equipment' };

/** What each list held before it moved to the database: used until
 *  migration 0053 is applied, and as its seed. */
export const OPTION_LIST_DEFAULTS: Record<OptionListKey, { value: string; label: string; rtl?: boolean }[]> = {
  language: LANGUAGES.map((l) => ({ value: l.value, label: l.label, rtl: l.rtl })),
  equipment: EQUIPMENT_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
};

function toOption(list: OptionListKey, row: { value: string; label: string; rtl?: boolean | null }): Option {
  return {
    value: row.value,
    label: row.label,
    // Language names are written in their own script.
    script: list === 'language' && row.value !== 'english' ? true : undefined,
    rtl: row.rtl ?? undefined,
  };
}

/** The active items of one list, in order. */
export const getOptionList = cache(async (list: OptionListKey): Promise<Option[]> => {
  const { data, error } = await createClient()
    .from('option_items')
    .select('value, label, rtl')
    .eq('list', list)
    .eq('is_active', true)
    .order('sort_order');
  if (error) {
    if (!isMissingSchema(error)) console.error(`[options] could not read ${list}:`, error.message);
    return OPTION_LIST_DEFAULTS[list].map((row) => toOption(list, row));
  }
  return data.map((row) => toOption(list, row));
});

export const categoryOptions = (categories: Category[]): Option[] => categories.map((c) => ({ value: c.id, label: c.label }));
export const styleOptions = (styles: ContentStyle[]): Option[] => styles.map((s) => ({ value: s.slug, label: s.label }));
