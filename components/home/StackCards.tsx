import type { CSSProperties } from 'react';
import styles from './StackCards.module.css';

export type StackCard = { title: string; text: string };

/**
 * An eyebrow over numbered cards that pin under the header one after
 * another and pile up with their tops showing as the page scrolls. The
 * last card carries the hero frame's warm glow. Used by the creator
 * Questions and the brand's How a campaign runs.
 */
export default function StackCards({
  id,
  eyebrow,
  lede,
  cards,
}: {
  id: string;
  eyebrow: string;
  lede?: string;
  cards: StackCard[];
}) {
  return (
    <>
      <h2 id={id} className={styles.eyebrow}>
        {eyebrow}
      </h2>
      {lede && <p className={styles.lede}>{lede}</p>}
      <ol className={styles.stack}>
        {cards.map((card, i) => (
          <li key={card.title} className={styles.stackCard} style={{ '--i': i } as CSSProperties}>
            <span className={styles.stackK}>{String(i + 1).padStart(2, '0')}</span>
            <div>
              <h3 className={styles.stackTitle}>{card.title}</h3>
              <p className={styles.stackText}>{card.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}
