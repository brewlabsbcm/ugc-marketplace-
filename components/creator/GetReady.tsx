import Link from 'next/link';
import StatusPill from '@/components/shared/StatusPill';
import { ROUTES } from '@/lib/routes';
import styles from './Offers.module.css';

export interface ReadyState {
  bank: boolean;
  invoiceDetails: boolean;
  address: boolean;
  instagram: boolean;
  instagramAvailable: boolean;
}

/**
 * Get ready to work: what a creator needs before they can be paid, shown on
 * Home until it's all done. The agreement is already signed (the portal
 * asks for it first). Accepting offers needs none of this; sending an
 * invoice needs the first three.
 */
export default function GetReady({ state }: { state: ReadyState }) {
  const pay = `${ROUTES.creator.profile}?tab=bank`;
  const steps = [
    { ok: true, label: 'Creator agreement signed', href: null },
    { ok: state.bank, label: 'Bank account, so BCN can pay you', href: pay, fix: 'Add it' },
    { ok: state.invoiceDetails, label: 'Legal name, PAN and billing address, printed on your invoices', href: pay, fix: 'Add them' },
    { ok: state.address, label: 'Shipping address, for products', href: `${ROUTES.creator.profile}?tab=address`, fix: 'Add it' },
    ...(state.instagramAvailable ? [{ ok: state.instagram, label: 'Instagram verified, so brands see real numbers', href: ROUTES.creator.profile, fix: 'Verify' }] : []),
  ];
  const done = steps.filter((s) => s.ok).length;
  if (done === steps.length) return null;

  return (
    <section className={`${styles.card} ${styles.spaced}`} aria-label="Get ready to work">
      <div className={styles.eyebrow}>
        Get ready to work · {done} of {steps.length} done
      </div>
      <p className={styles.meta}>You can answer offers now. You need the first three before you can send an invoice.</p>
      <ul className={styles.checklist}>
        {steps.map((s) => (
          <li key={s.label}>
            <StatusPill status={s.ok ? 'approved' : 'pending'} label={s.ok ? 'Done' : 'To do'} />
            <span>{s.label}</span>
            {!s.ok && s.href && <Link href={s.href}>{s.fix}</Link>}
          </li>
        ))}
      </ul>
    </section>
  );
}
