import Link from 'next/link';
import CreatorShell from '@/components/creator/CreatorShell';
import OfferCard from '@/components/creator/OfferCard';
import { requireCreator } from '@/lib/auth/current';
import { getMyOffers } from '@/lib/data/creatorMoney';
import { ROUTES } from '@/lib/routes';
import styles from '@/components/creator/Offers.module.css';

export const metadata = { title: 'Offers · blackcoffee network' };

/** Offers from BCN waiting on the creator, and fees they suggested that wait on BCN. */
export default async function CreatorOffersPage() {
  const creator = await requireCreator();
  const { offers, missing } = await getMyOffers(creator.id);

  return (
    <CreatorShell pageTitle="Offers" pageSub="Accept, suggest a different fee where it’s negotiable, or decline. Nothing starts until you accept." back={{ href: ROUTES.creator.briefs, label: 'My work' }}>
      {missing || offers.length === 0 ? (
        <p className={styles.empty}>
          No offers right now. New ones arrive by email, and open briefs are on <Link href={ROUTES.creator.opportunities}>Find work</Link>.
        </p>
      ) : (
        <div className={styles.list}>
          {offers.map((o) => (
            <OfferCard key={o.briefId} offer={o} />
          ))}
        </div>
      )}
    </CreatorShell>
  );
}
