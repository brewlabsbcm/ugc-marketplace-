import { redirect } from 'next/navigation';
import CreatorShell from '@/components/creator/CreatorShell';
import AddressForm from '@/components/creator/AddressForm';
import { getCurrentCreator } from '@/lib/data/creator';
import { hasAcceptedCurrentAgreement } from '@/lib/data/agreement';
import { getShippingAddress } from '@/lib/data/address';
import { ROUTES } from '@/lib/routes';
import styles from '@/components/creator/creator.module.css';

export const metadata = { title: 'Address · Blackcoffee Creator Network' };

export default async function CreatorAddressPage() {
  const creator = await getCurrentCreator();
  if (!creator) redirect(ROUTES.creator.login);
  if (!creator.password_set_at) redirect(ROUTES.creator.createPassword);
  if (!(await hasAcceptedCurrentAgreement(creator.id))) redirect(ROUTES.creator.agreement);
  if (creator.status !== 'approved') redirect(ROUTES.creator.dashboard);

  const address = await getShippingAddress();

  return (
    <CreatorShell pageTitle="Address" pageSub="Where BCN should ship a product when a brief calls for one.">
      <div className={styles.section}>
        <p className={styles.sectionTitle}>Shipping address</p>
        <AddressForm existing={address} />
      </div>
    </CreatorShell>
  );
}
