import Link from 'next/link';
import BrandShell from '@/components/brand/BrandShell';
import BrandVideos from '@/components/brand/BrandVideos';
import { requireBrand } from '@/lib/auth/current';
import { createAdminClient } from '@/lib/supabase/admin';
import { getBrandBriefVideos } from '@/lib/data/videos';
import { brandBriefPath } from '@/lib/routes';

export const metadata = { title: 'Videos · blackcoffee network' };

/**
 * Every video for the brand as soon as the creator sends it, newest brief
 * first, with where it stands and the comment box. BCN approves; the brand
 * watches and comments.
 */
export default async function BrandVideosPage() {
  const brand = await requireBrand();
  // The brand id is from the signed-in session: only its own briefs.
  const { data: briefs, error } = await createAdminClient().from('briefs').select('id, title').eq('brand_id', brand.id).order('created_at', { ascending: false });
  if (error) throw error;
  const groups = (await Promise.all(briefs.map(async (b) => ({ ...b, videos: await getBrandBriefVideos(brand.id, b.id) })))).filter((g) => g.videos.length);

  return (
    <BrandShell pageTitle="Videos">
      {groups.length === 0 ? (
        <div className="rounded-lg border bg-card px-4 py-10 text-center">
          <p className="text-sm font-medium">No videos yet. You get an email when the first one arrives.</p>
        </div>
      ) : (
        <div className="grid gap-8">
          {groups.map((g) => (
            <section key={g.id} aria-label={g.title} className="grid gap-3">
              <h2 className="text-sm font-semibold">
                <Link href={brandBriefPath(g.id)} className="underline-offset-4 hover:underline">
                  {g.title}
                </Link>
              </h2>
              <BrandVideos videos={g.videos} />
            </section>
          ))}
        </div>
      )}
    </BrandShell>
  );
}
