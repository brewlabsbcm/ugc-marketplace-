'use server';

import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSession } from '@/lib/admin/guard';
import { can } from '@/lib/permissions';
import { visibleCampaignIds } from '@/lib/admin/scope';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { ROUTES } from '@/lib/routes';

export interface SearchHit {
  kind: 'brand' | 'brief' | 'creator' | 'lead';
  id: string;
  title: string;
  detail: string;
  href: string;
}

/** Strips the characters PostgREST's `or` filter syntax treats specially. */
const clean = (q: string) => q.replace(/[%,()*\\]/g, ' ').trim();

/**
 * Admin's one search box (⌘K): brands by name or email, briefs by title,
 * creators by name, email, city or social handle, leads by brand, name or
 * email. A handful of each, best first.
 */
export async function adminSearch(query: string): Promise<SearchHit[]> {
  const session = await getAdminSession();
  if (!session) return [];
  const q = clean(query);
  if (q.length < 2) return [];
  const like = `%${q}%`;
  const admin = createAdminClient();

  const [brands, briefs, creators, handles, leads] = await Promise.all([
    admin.from('brands').select('id, name, contact_email').or(`name.ilike.${like},contact_email.ilike.${like}`).limit(5),
    admin.from('briefs').select('id, title, brand_id, campaign_id').ilike('title', like).neq('review_status', 'draft').limit(20),
    admin
      .from('creators')
      .select('id, full_name, city, status')
      .or(`full_name.ilike.${like},email.ilike.${like},city.ilike.${like}`)
      .limit(6),
    admin.from('creator_social_profiles').select('creator_id, handle').ilike('handle', `%${q.replace(/^@/, '')}%`).limit(6),
    admin.from('leads').select('id, brand_name, name, email').or(`brand_name.ilike.${like},name.ilike.${like},email.ilike.${like}`).limit(4),
  ]);

  // An Executor only finds briefs on campaigns they may open.
  const only = await visibleCampaignIds(session);
  const foundBriefs = (briefs.data ?? []).filter((b) => only === null || (b.campaign_id && only.includes(b.campaign_id))).slice(0, 6);
  // Creators found by handle, not already found by name.
  const known = new Set((creators.data ?? []).map((c) => c.id));
  const extraIds = (handles.data ?? []).map((h) => h.creator_id).filter((id) => !known.has(id));
  const extra = extraIds.length
    ? (await admin.from('creators').select('id, full_name, city, status').in('id', extraIds)).data ?? []
    : [];

  const brandName = new Map((brands.data ?? []).map((b) => [b.id, b.name]));
  const briefBrandIds = foundBriefs.map((b) => b.brand_id).filter((id) => !brandName.has(id));
  if (briefBrandIds.length) {
    const { data } = await admin.from('brands').select('id, name').in('id', briefBrandIds);
    for (const b of data ?? []) brandName.set(b.id, b.name);
  }

  const hits: SearchHit[] = [
    ...(brands.data ?? []).map((b) => ({
      kind: 'brand' as const,
      id: b.id,
      title: b.name,
      detail: b.contact_email ?? '',
      href: `${ROUTES.admin.brands}/${b.id}`,
    })),
    ...foundBriefs.map((b) => ({
      kind: 'brief' as const,
      id: b.id,
      title: b.title,
      detail: brandName.get(b.brand_id) ?? '',
      href: `${ROUTES.admin.brands}/${b.brand_id}/briefs/${b.id}`,
    })),
    ...[...(creators.data ?? []), ...extra].map((c) => ({
      kind: 'creator' as const,
      id: c.id,
      title: c.full_name,
      detail: [c.city, c.status === 'approved' ? null : c.status.replace('_', ' ')].filter(Boolean).join(' · '),
      href: `${ROUTES.admin.creators}/${c.id}`,
    })),
    ...(isMissingSchema(leads.error) ? [] : leads.data ?? []).map((l) => ({
      kind: 'lead' as const,
      id: l.id,
      title: l.brand_name,
      detail: `Lead · ${l.name} · ${l.email}`,
      href: ROUTES.admin.leads,
    })),
  ];

  // Exact and prefix matches first, within the order above.
  const lower = q.toLowerCase();
  const score = (h: SearchHit) => (h.title.toLowerCase() === lower ? 0 : h.title.toLowerCase().startsWith(lower) ? 1 : 2);
  // Only results this person can open.
  const open = hits.filter((h) => (h.kind === 'brand' ? can(session.role, 'brands.create') : h.kind === 'lead' ? can(session.role, 'enquiries.view') : h.kind === 'creator' ? can(session.role, 'creators.approve') || can(session.role, 'payments.bank_and_pan') : true));
  return open.map((h, i) => ({ h, i })).sort((a, b) => score(a.h) - score(b.h) || a.i - b.i).map(({ h }) => h);
}
