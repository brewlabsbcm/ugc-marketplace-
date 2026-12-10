'use client';

import { useState } from 'react';
import { ExternalLink, FileText } from '@/components/ui/icons';
import { findDocLinks } from '@/lib/docPreview';
import { safeHref } from '@/lib/safeUrl';
import styles from './DocPreview.module.css';

/**
 * A script (or any document) BCN shared, readable in place: each link with
 * Open (its own tab) and, for Google Docs, Sheets, Slides, Drive and PDFs,
 * Preview, which shows it inside the page. Plain text is shown as text.
 * `defaultOpen` shows the last previewable link straight away (the final
 * script, when there's a first draft and a final one).
 */
export default function DocPreview({
  content,
  defaultOpen = false,
  hint,
}: {
  content: string;
  defaultOpen?: boolean;
  /** Under a preview, e.g. how to fix one that won't show. */
  hint?: string;
}) {
  const links = findDocLinks(content);
  const lastPreviewable = links.map((l) => Boolean(l.embed)).lastIndexOf(true);
  const [open, setOpen] = useState<Set<number>>(new Set(defaultOpen && lastPreviewable >= 0 ? [lastPreviewable] : []));

  if (links.length === 0) return <p className={styles.text}>{content}</p>;

  // Lines with no link on them: notes BCN wrote around the links.
  const notes = content
    .split('\n')
    .filter((line) => line.trim() && !/https?:\/\//.test(line))
    .join('\n');
  const toggle = (i: number) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  return (
    <div className={styles.wrap}>
      {notes && <p className={styles.text}>{notes}</p>}
      {links.map((link, i) => (
        <div key={`${i}-${link.url}`} className={styles.item}>
          <div className={styles.row}>
            <FileText size={14} aria-hidden="true" />
            <span className={styles.label}>
              {link.label ?? 'Script'} <span className={styles.host}>· {link.host}</span>
            </span>
            {link.embed && (
              <button type="button" className={styles.action} onClick={() => toggle(i)} aria-expanded={open.has(i)}>
                {open.has(i) ? 'Hide' : 'Preview'}
              </button>
            )}
            <a href={safeHref(link.url)} target="_blank" rel="noopener noreferrer" className={styles.action}>
              Open <ExternalLink size={12} aria-hidden="true" />
            </a>
          </div>
          {link.embed && open.has(i) && (
            <>
              <iframe className={styles.frame} src={link.embed} title={link.label ?? 'Script'} loading="lazy" />
              {hint && <p className={styles.hint}>{hint}</p>}
            </>
          )}
        </div>
      ))}
    </div>
  );
}
