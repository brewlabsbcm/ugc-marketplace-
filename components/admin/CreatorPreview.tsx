'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { ExternalLink, X } from '@/components/ui/icons';
import BrandAvatar from '@/components/shared/BrandAvatar';
import type { CreatorRow } from '@/lib/data/admin';
import { PLATFORM_LABELS, RATE_BAND_OPTIONS, TURNAROUND_OPTIONS } from '@/lib/options';
import { ROUTES } from '@/lib/routes';
import { formatFollowers, samplePreview, socialProfileUrl } from '@/lib/sampleLinks';
import styles from './admin.module.css';
import { safeHref } from '@/lib/safeUrl';

const SHOOT_SETUP_LABEL: Record<string, string> = {
  phone: 'Phone',
  phone_lights: 'Phone and lights',
  camera: 'Camera',
};

const titleCase = (s: string) => s.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

function Sample({ url, index }: { url: string; index: number }) {
  const preview = samplePreview(url);
  return (
    <figure className={styles.sample}>
      {preview.kind === 'video' && (
        <video className={styles.sampleFrame} data-shape="portrait" src={preview.src} controls playsInline preload="metadata" />
      )}
      {preview.kind === 'embed' && (
        <iframe
          className={styles.sampleFrame}
          data-shape={preview.shape}
          src={preview.src}
          title={`Sample ${index + 1} (${preview.host})`}
          loading="lazy"
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
        />
      )}
      <figcaption className={styles.sampleCaption}>
        <span>
          Sample {index + 1}
          {preview.kind === 'embed' ? ` · ${preview.host}` : preview.kind === 'link' ? ` · ${preview.host}` : ''}
        </span>
        <a href={safeHref(url)} target="_blank" rel="noopener noreferrer" className={styles.applicantLink}>
          Open <ExternalLink size={12} aria-hidden="true" />
        </a>
      </figcaption>
    </figure>
  );
}

/**
 * A creator's profile in a side panel, so BCN can judge them without
 * leaving the brief: socials with follower counts (each opens the real
 * profile, Instagram doesn't allow a profile to be shown inside another
 * site), their message if they applied, and their sample work playing in
 * place (video files, YouTube, Instagram posts and reels, Drive, Vimeo;
 * anything else is a link). `actions` is the footer, e.g. Add to shortlist.
 */
export default function CreatorPreview({
  creator,
  message,
  onClose,
  actions,
}: {
  creator: CreatorRow;
  /** Their application message, when they applied through Find work. */
  message?: string | null;
  onClose: () => void;
  actions?: ReactNode;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const about: [string, string][] = [];
  if (creator.content_styles.length) about.push(['Content styles', creator.content_styles.map(titleCase).join(', ')]);
  if (creator.languages.length) about.push(['Languages', creator.languages.map(titleCase).join(', ')]);
  if (creator.shoot_setup) about.push(['Shoots on', SHOOT_SETUP_LABEL[creator.shoot_setup] ?? creator.shoot_setup]);
  const turnaround = TURNAROUND_OPTIONS.find((o) => o.value === creator.turnaround)?.label;
  if (turnaround) about.push(['Turnaround', turnaround]);
  const rate = RATE_BAND_OPTIONS.find((o) => o.value === creator.rate_band)?.label;
  if (rate) about.push(['Rate band', rate]);

  return (
    <div className={styles.drawerScrim} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className={styles.drawer} role="dialog" aria-modal="true" aria-label={`${creator.full_name}'s profile`}>
        <header className={styles.drawerHead}>
          <BrandAvatar name={creator.full_name} size={48} />
          <div className={styles.pickWho}>
            <span className={styles.drawerName}>{creator.full_name}</span>
            <span className={styles.muted}>
              {[creator.city, creator.categories.map((c) => c.label).join(', ')].filter(Boolean).join(' · ')}
            </span>
          </div>
          <button ref={closeRef} type="button" className={styles.drawerClose} onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>

        <div className={styles.drawerBody}>
          <section>
            <p className={styles.filterLabel}>Socials</p>
            {creator.social_profiles.length === 0 ? (
              <p className={styles.muted}>No social profiles given.</p>
            ) : (
              <ul className={styles.socialList}>
                {creator.social_profiles.map((p) => {
                  const href = socialProfileUrl(p.platform, p.handle);
                  return (
                    <li key={p.platform}>
                      <span>
                        <strong>{PLATFORM_LABELS[p.platform] ?? p.platform}</strong>{' '}
                        <span className={styles.muted}>@{p.handle.replace(/^@/, '')}</span>
                      </span>
                      <span className={styles.socialStat}>
                        {p.follower_count !== null ? `${formatFollowers(p.follower_count)} followers` : ''}
                      </span>
                      {href && (
                        <a href={safeHref(href)} target="_blank" rel="noopener noreferrer" className={styles.socialOpen}>
                          Open <ExternalLink size={12} aria-hidden="true" />
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {message !== undefined && (
            <section>
              <p className={styles.filterLabel}>Their application</p>
              <p className={styles.applicantMessage}>{message ? `“${message}”` : 'No message.'}</p>
            </section>
          )}

          <section>
            <p className={styles.filterLabel}>Sample work ({creator.sample_links.length})</p>
            {creator.sample_links.length === 0 ? (
              <p className={styles.muted}>No sample links yet. Check their socials instead.</p>
            ) : (
              <div className={styles.sampleGrid}>
                {creator.sample_links.map((url, i) => (
                  <Sample key={url} url={url} index={i} />
                ))}
              </div>
            )}
          </section>

          <section>
            <p className={styles.filterLabel}>About</p>
            {creator.bio && <p className={styles.applicantMessage}>{creator.bio}</p>}
            <dl className={styles.brandAskList}>
              {about.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <a
              href={`${ROUTES.admin.creators}/${creator.id}`}
              target="_blank"
              rel="noreferrer"
              className={styles.applicantLink}
              style={{ display: 'inline-block', marginTop: '0.8rem' }}
            >
              Full history and profile
            </a>
          </section>
        </div>

        {actions && <footer className={styles.drawerFoot}>{actions}</footer>}
      </aside>
    </div>
  );
}
