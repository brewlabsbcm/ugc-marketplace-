import CreatorShell from '@/components/creator/CreatorShell';
import ProfileEditor from '@/components/creator/ProfileEditor';
import PayoutDetailsForm from '@/components/creator/PayoutDetailsForm';
import InvoiceDetailsForm from '@/components/creator/InvoiceDetailsForm';
import AddressForm from '@/components/creator/AddressForm';
import Tabs from '@/components/shared/Tabs';
import { getSampleLinks, getSocialProfiles } from '@/lib/data/creator';
import { requireCreator } from '@/lib/auth/current';
import { categoryOptions, getCategories, getContentStyles, getOptionList, styleOptions } from '@/lib/data/options';
import { getPayoutDetails } from '@/lib/data/payout';
import { getShippingAddress } from '@/lib/data/address';
import { getOwnCategoryIds } from '@/lib/data/creatorCategories';
import { ROUTES } from '@/lib/routes';
import InstagramVerify from '@/components/shared/InstagramVerify';
import { getInstagramByCreator } from '@/lib/data/instagram';
import { instagramEnabled } from '@/lib/instagram';
import type { CreatorProfileInput } from '@/lib/schemas/creator';
import styles from '@/components/creator/creator.module.css';

export const metadata = { title: 'Profile · blackcoffee network' };

const TABS = [
  { key: 'profile', label: 'Profile' },
  { key: 'bank', label: 'Payment and tax' },
  { key: 'address', label: 'Shipping address' },
] as const;
type TabKey = (typeof TABS)[number]['key'];

/** Three short tabs instead of one very long page. The tab is in the
 *  address (?tab=), so Back and links like "add your address" land on it. */
export default async function CreatorProfilePage({ searchParams }: { searchParams: Promise<{ tab?: string; instagram?: string }> }) {
  const creator = await requireCreator();
  const { tab: requested, instagram: instagramResult } = await searchParams;
  const tab: TabKey = TABS.some((t) => t.key === requested) ? (requested as TabKey) : 'profile';

  const tabs = (
    <Tabs
      label="Profile sections"
      tabs={TABS.map((t) => ({
        label: t.label,
        href: t.key === 'profile' ? ROUTES.creator.profile : `${ROUTES.creator.profile}?tab=${t.key}`,
        active: t.key === tab,
      }))}
    />
  );

  if (tab === 'bank') {
    const payoutDetails = await getPayoutDetails();
    return (
      <CreatorShell pageTitle="Profile" pageSub="What BCN sees when matching you to work.">
        {tabs}
        <h2 className={styles.sectionTitle}>Bank account</h2>
        <PayoutDetailsForm existing={payoutDetails} />
        <h2 className={styles.sectionTitle}>Details for your invoices</h2>
        <InvoiceDetailsForm existing={payoutDetails} />
      </CreatorShell>
    );
  }

  if (tab === 'address') {
    const address = await getShippingAddress();
    return (
      <CreatorShell pageTitle="Profile" pageSub="What BCN sees when matching you to work.">
        {tabs}
        <AddressForm existing={address} />
      </CreatorShell>
    );
  }

  const [socialProfiles, sampleLinks, categories, contentStyles, languages, categoryIds, instagramByCreator] = await Promise.all([
    getSocialProfiles(creator.id),
    getSampleLinks(creator.id),
    getCategories(),
    getContentStyles(),
    getOptionList('language'),
    getOwnCategoryIds(creator.id),
    getInstagramByCreator([creator.id]),
  ]);

  const profile: CreatorProfileInput = {
    bio: creator.bio,
    categoryIds: categoryIds.length > 0 ? categoryIds : creator.category_id ? [creator.category_id] : [],
    contentStyles: creator.content_styles,
    languages: creator.languages,
    socialProfiles: socialProfiles.map((p) => ({
      platform: p.platform,
      handle: p.handle,
      followerCount: p.follower_count,
    })),
    sampleLinks: sampleLinks.map((l) => l.url),
  };

  return (
    <CreatorShell pageTitle="Profile" pageSub="What BCN sees when matching you to work.">
      {tabs}
      <div className="u-mb-5">
        <InstagramVerify
          from="profile"
          enabled={instagramEnabled()}
          verified={instagramByCreator.get(creator.id) ?? null}
          result={instagramResult}
        />
      </div>
      <ProfileEditor
        profile={profile}
        categoryOptions={categoryOptions(categories)}
        styleOptions={styleOptions(contentStyles)}
        languageOptions={languages}
      />
    </CreatorShell>
  );
}
