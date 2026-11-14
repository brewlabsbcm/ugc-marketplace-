import Link from 'next/link';
import AuthPageShell from '@/components/shared/AuthPageShell';
import RegisterWizard from '@/components/creator/RegisterWizard';
import { getCategories, getContentStyles, getOptionList } from '@/lib/data/options';
import { ROUTES } from '@/lib/routes';
import { cookies } from 'next/headers';
import { readSignedValue } from '@/lib/admin/session';
import { IG_CLAIM_COOKIE } from '@/lib/instagramCookies';
import { getInstagramByClaim } from '@/lib/data/instagram';
import { instagramEnabled } from '@/lib/instagram';

export const metadata = { title: 'Apply as a creator · blackcoffee network' };

export default async function CreatorApplyPage() {
  const claim = await readSignedValue((await cookies()).get(IG_CLAIM_COOKIE)?.value, 'ig_claim');
  const [categories, contentStyles, languageOptions, equipmentOptions, verifiedInstagram] = await Promise.all([
    getCategories(),
    getContentStyles(),
    getOptionList('language'),
    getOptionList('equipment'),
    claim ? getInstagramByClaim(claim) : Promise.resolve(null),
  ]);

  return (
    <AuthPageShell
      title="Lights, camera, apply."
      sub="Five short steps, about four minutes. Your answers are saved on this device as you go."
      audience="creator"
      wide
      footer={
        <>
          Already applied? <Link href={ROUTES.login}>Log in</Link>
        </>
      }
    >
      <RegisterWizard
        categories={categories}
        contentStyles={contentStyles}
        languageOptions={languageOptions}
        equipmentOptions={equipmentOptions}
        instagram={{ enabled: instagramEnabled(), verified: verifiedInstagram }}
      />
    </AuthPageShell>
  );
}
