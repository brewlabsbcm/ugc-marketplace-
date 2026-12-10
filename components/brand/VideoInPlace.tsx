import { samplePreview } from '@/lib/sampleLinks';
import styles from './brand.module.css';

/** A video playing where the brand is reading, when its host allows it (Drive,
 *  YouTube, Instagram, a video file); otherwise the link beside it is the way in.
 *  Drive needs the file shared "anyone with the link". */
export function VideoInPlace({ url }: { url: string }) {
  const preview = samplePreview(url);
  if (preview.kind === 'video') {
    return <video className={styles.sampleFrame} src={preview.src} controls playsInline preload="metadata" />;
  }
  if (preview.kind === 'embed') {
    return (
      <iframe
        className={styles.sampleFrame}
        data-shape={preview.shape}
        src={preview.src}
        title="The creator’s video"
        loading="lazy"
        allow="autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
      />
    );
  }
  return null;
}
