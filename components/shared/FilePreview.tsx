import { ExternalLink } from '@/components/ui/icons';
import styles from './FilePreview.module.css';

/**
 * A PDF (or a photo of signed pages) shown in place, so nobody has to
 * download it to read it, with a link to open it in its own tab, which
 * phones handle better. `src` is our own route (/api/agreements/…) or a
 * local file picked but not uploaded yet (a blob: URL).
 */
export default function FilePreview({ src, title }: { src: string; title: string }) {
  return (
    <div className={styles.wrap}>
      <iframe className={styles.frame} src={src} title={title} />
      <a href={src} target="_blank" rel="noopener noreferrer" className={styles.open}>
        Open in a new tab <ExternalLink size={12} aria-hidden="true" />
      </a>
    </div>
  );
}
