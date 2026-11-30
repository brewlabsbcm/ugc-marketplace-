import styles from './BrandAvatar.module.css';

/** No brand-logo upload exists in this app, this is the stand-in brand
 *  mark for opportunity cards: first letter(s) of the brand name on a
 *  deterministic accent tint, so the same brand always renders the same
 *  color without needing a real image asset. */
function colorIndex(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return hash % 5;
}

export default function BrandAvatar({ name, size = 40 }: { name: string; size?: number }) {
  const initials = name
    .replace(/[^\p{L}\p{N} ]/gu, ' ')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('') || '?';

  return (
    <span
      className={styles.avatar}
      data-tone={colorIndex(name)}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}
