import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/lib/database.types';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import type { TrackerFields, TrackerProduct } from '@/lib/tracker';

/** Products as stored (jsonb), cleaned into the shape the tracker uses.
 *  Anything malformed is dropped rather than breaking the page. */
export function parseProducts(value: Json): TrackerProduct[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
    const name = typeof item.name === 'string' ? item.name : '';
    if (!name) return [];
    return [
      {
        name,
        mrp: typeof item.mrp === 'number' ? item.mrp : null,
        size: typeof item.size === 'string' && item.size ? item.size : null,
        link: typeof item.link === 'string' && item.link ? item.link : null,
      },
    ];
  });
}

/**
 * BCN's tracker columns (migration 0048) by "briefId:creatorId". Service
 * role only: the table has no policies. `includeInvoice` is false for the
 * internal team, who see that an invoice came in but not the file.
 * Before 0048 is applied this is empty, not an error.
 */
export async function getTrackingByCreator(
  admin: SupabaseClient<Database>,
  briefIds: string[],
  { includeInvoice }: { includeInvoice: boolean }
): Promise<Map<string, TrackerFields>> {
  if (briefIds.length === 0) return new Map();
  const { data, error } = await admin
    .from('brief_creator_tracking')
    // Every column, so a column from a later migration (product_returned_at,
    // 0051) is read when it's there and simply missing before.
    .select('*')
    .in('brief_id', briefIds);
  if (error) {
    if (!isMissingSchema(error)) console.error('[tracker] could not read:', error.message);
    return new Map();
  }
  return new Map(
    data.map((r) => [
      `${r.brief_id}:${r.creator_id}`,
      {
        turnaroundDays: r.turnaround_days,
        products: parseProducts(r.products),
        invoiceLink: includeInvoice ? r.invoice_link : null,
        invoiceReceivedAt: r.invoice_received_at,
        productReturnedAt: r.product_returned_at ?? null,
        note: r.note,
        dealVideos: r.videos ?? null,
        dealFee: r.rate_per_video ?? null,
        dealStatics: r.statics ?? 0,
        dealStaticFee: r.rate_per_static ?? null,
        dealOtherFees: (r.ad_rights_fee ?? 0) + (r.posting_fee ?? 0) + (r.extra_fee ?? 0),
        dealState: r.offer_state ?? null,
      },
    ])
  );
}
