import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSession } from '@/lib/admin/guard';
import { maySeeCampaign } from '@/lib/admin/scope';
import { getCurrentCreator } from '@/lib/auth/current';
import { agreementDownloadUrl } from '@/lib/agreements';
import { linkedCopy } from '@/lib/agreementLinks';
import { isUuid } from '@/lib/validation/uuid';
import { isHttpUrl } from '@/lib/safeUrl';

/**
 * Opens a campaign agreement file: `agreement` (BCN's PDF) or `signed`
 * (the creator's signed copy, a file or a link they sent). Files open in
 * the browser (the portals also show them in place), not as a download. Open to an admin, or to the creator the
 * row belongs to (who can use `me` as the creator id); anyone else gets a 404, so the route never confirms a
 * file exists. Redirects to a one-minute signed Storage URL.
 */
export async function GET(
  _request: NextRequest,
  { params: paramsPromise }: { params: Promise<{ briefId: string; creatorId: string; kind: string }> }
) {
  const params = await paramsPromise;
  const { briefId, kind } = params;
  if (kind !== 'agreement' && kind !== 'signed' && kind !== 'invoice') return new NextResponse(null, { status: 404 });

  // `me` is the logged-in creator, so the creator portal can link without
  // knowing its own id. Any other id needs an admin session or to be the
  // logged-in creator's own.
  if (!isUuid(briefId) || (params.creatorId !== 'me' && !isUuid(params.creatorId))) return new NextResponse(null, { status: 404 });
  let creatorId = params.creatorId;
  const staff = creatorId !== 'me' ? await getAdminSession() : null;
  const isAdmin = Boolean(staff);
  // Staff open only the agreements of campaigns they may see.
  if (staff) {
    const { data: brief } = await createAdminClient().from('briefs').select('campaign_id').eq('id', briefId).maybeSingle();
    if (!(await maySeeCampaign(staff, brief?.campaign_id))) return new NextResponse(null, { status: 404 });
  }
  if (!isAdmin) {
    const creator = await getCurrentCreator();
    if (!creator || (creatorId !== 'me' && creator.id !== creatorId)) return new NextResponse(null, { status: 404 });
    creatorId = creator.id;
  }

  const admin = createAdminClient();
  let path: string | null | undefined;
  if (kind === 'invoice') {
    const { data } = await admin
      .from('brief_creator_tracking')
      .select('invoice_link')
      .eq('brief_id', briefId)
      .eq('creator_id', creatorId)
      .maybeSingle();
    path = data?.invoice_link;
  } else {
    const { data: row } = await admin
      .from('brief_creators')
      .select('mou_file_path, signed_mou_path')
      .eq('brief_id', briefId)
      .eq('creator_id', creatorId)
      .maybeSingle();
    path = kind === 'agreement' ? row?.mou_file_path : row?.signed_mou_path;
  }
  if (!path) return new NextResponse(null, { status: 404 });

  // A signed copy the creator sent as a link (lib/agreementLinks.ts):
  // checked as http(s) when it was saved, and again here.
  const link = linkedCopy(path);
  if (link) return isHttpUrl(link) ? NextResponse.redirect(link) : new NextResponse(null, { status: 404 });

  const url = await agreementDownloadUrl(admin, path);
  if (!url) return new NextResponse('Could not open the file. Try again.', { status: 502 });
  return NextResponse.redirect(url);
}
