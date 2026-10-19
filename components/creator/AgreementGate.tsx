'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Logo from '@/components/shared/Logo';
import Button from '@/components/shared/Button';
import { acceptAgreement } from '@/app/actions/agreement';
import { signOut } from '@/app/actions/auth';
import { AGREEMENT_PREAMBLE, AGREEMENT_SECTIONS, type AgreementBlock } from '@/lib/agreement';
import { ROUTES } from '@/lib/routes';
import legalStyles from '@/components/shared/LegalPage.module.css';
import styles from './AgreementGate.module.css';

function Block({ block }: { block: AgreementBlock }) {
  if (block.type === 'ul') {
    return (
      <ul>
        {block.items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    );
  }
  return <p>{block.text}</p>;
}

/** Full-page gate rendered instead of any creator dashboard content until
 *  the current agreement version is accepted — see app/creator/agreement/page.tsx
 *  and the guard added to dashboard/briefs/profile/settings. */
export default function AgreementGate({ version }: { version: number }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [disagreed, setDisagreed] = useState(false);

  const handleAgree = () => {
    setError('');
    startTransition(async () => {
      const result = await acceptAgreement();
      if (!result.ok) setError(result.message);
      else router.push(ROUTES.creator.dashboard);
    });
  };

  return (
    <div className={legalStyles.page}>
      <div className={legalStyles.top}>
        <Link href={ROUTES.home} className={legalStyles.brand}>
          <Logo height={18} />
        </Link>
      </div>

      <div className={legalStyles.body}>
        <h1 className={legalStyles.title}>Creator Agreement</h1>
        <p className={legalStyles.updated}>Version {version} &middot; Blackcoffee Creator Network</p>

        {AGREEMENT_PREAMBLE.map((block, i) => (
          <Block key={i} block={block} />
        ))}

        {AGREEMENT_SECTIONS.map((section) => (
          <div key={section.heading}>
            <h2>{section.heading}</h2>
            {section.blocks.map((block, i) => (
              <Block key={i} block={block} />
            ))}
          </div>
        ))}

        {error && <p className={styles.error}>{error}</p>}

        {disagreed ? (
          <div className={styles.disagreedNotice}>
            <p>You need to accept the agreement to continue using the creator platform.</p>
            <form action={signOut}>
              <button type="submit" className={styles.logoutLink}>
                Log out instead
              </button>
            </form>
          </div>
        ) : (
          <div className={styles.actions}>
            <Button variant="ghost" onClick={() => setDisagreed(true)} disabled={isPending}>
              Disagree
            </Button>
            <Button variant="primary" onClick={handleAgree} disabled={isPending}>
              {isPending ? 'Recording…' : 'Agree & continue'}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
