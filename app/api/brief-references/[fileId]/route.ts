import { getAuthUserId } from '@/lib/auth/current';
import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { getAdminSession } from '@/lib/admin/guard';
import { maySeeCampaign } from '@/lib/admin/scope';
import { isUuid } from '@/lib/validation/uuid';
import { referenceDownloadUrl } from '@/lib/briefReferences';

/**
 * Opens a file a brand attached to its brief. Open to an admin, or to the
 * brand that owns the brief; anyone else (creators included) gets a 404, so the route never confirms a file
 * exists. Redirects to a one-minute signed Storage URL.
 */
export async function GET(_request: NextRequest, { params: paramsPromise }: { params: Promise<{ fileId: string }> }) {
  const params = await paramsPromise;
  if (!isUuid(params.fileId)) return new NextResponse(null, { status: 404 });
  const admin = createAdminClient();
  const { data: file } = await admin.from('brief_reference_files').select('brief_id, path').eq('id', params.fileId).maybeSingle();
  if (!file) return new NextResponse(null, { status: 404 });

  const staff = await getAdminSession();
  if (staff) {
    const { data: brief } = await admin.from('briefs').select('campaign_id').eq('id', file.brief_id).maybeSingle();
    if (!(await maySeeCampaign(staff, brief?.campaign_id))) return new NextResponse(null, { status: 404 });
  } else {
    const userId = await getAuthUserId();
    if (!userId) return new NextResponse(null, { status: 404 });
    const { data: brief } = await admin.from('briefs').select('brand_id').eq('id', file.brief_id).maybeSingle();
    const { data: brand } = brief
      ? await admin.from('brands').select('id').eq('id', brief.brand_id).eq('auth_user_id', userId).eq('status', 'active').maybeSingle()
      : { data: null };
    if (!brand) return new NextResponse(null, { status: 404 });
  }

  const url = await referenceDownloadUrl(admin, file.path);
  if (!url) return new NextResponse('Could not open the file. Try again.', { status: 502 });
  return NextResponse.redirect(url);
}
