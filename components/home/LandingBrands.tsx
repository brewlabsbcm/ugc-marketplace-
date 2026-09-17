import styles from './LandingBrands.module.css';

/** From blackcoffee.media's own "Brands that trust us to drive growth"
 *  section, same order — logo files downloaded from that site's own media
 *  library into public/media/brands/, since these are the company's own
 *  pre-existing client logos, not fabricated or arbitrarily sourced. */
const BRANDS = [
  { name: 'Diamond Soiree', file: 'diamond-soiree.png' },
  { name: 'Chatterbox', file: 'chatterbox.png' },
  { name: 'Zevar by Geeta', file: 'zevar-by-geeta.avif' },
  { name: 'Zabella', file: 'zabella.avif' },
  { name: 'Safari Stitch', file: 'safari-stitch.avif' },
  { name: 'Gadgets Square', file: 'gadgets-square.webp' },
  { name: 'Nirmooha', file: 'nirmooha.avif' },
  { name: 'Daamaira', file: 'daamaira.avif' },
  { name: 'Art n Forge', file: 'art-n-forge.avif' },
  { name: 'Healkin', file: 'healkin.png' },
  { name: 'Shimmerz', file: 'shimmerz.avif' },
  { name: 'Ricardo', file: 'ricardo.webp' },
  { name: 'JSW', file: 'jsw.svg' },
  { name: 'Goofy Tails', file: 'goofy-tails.avif' },
  { name: 'Ezra', file: 'ezra.avif' },
  { name: 'Vivinia', file: 'vivinia.png' },
  { name: 'Arca', file: 'arca.png' },
  { name: 'Breathe ESG', file: 'breathe-esg.png' },
  { name: 'FMS', file: 'fms.png' },
  { name: 'Kalakaari Haath', file: 'kalakaari-haath.webp' },
  { name: 'SPJIMR', file: 'spjimr.png' },
  { name: 'Viacom18', file: 'viacom18.png' },
  { name: 'ARKS', file: 'arks.png' },
  { name: 'askNivi', file: 'asknivi.png' },
  { name: 'IPL', file: 'ipl.png' },
  { name: 'Chalo Bus', file: 'chalo-bus.png' },
  { name: 'Virgio', file: 'virgio.png' },
  { name: 'Smoor', file: 'smoor.png' },
  { name: 'Enech', file: 'enech.png' },
  { name: 'Great Lakes Chennai', file: 'great-lakes-chennai.png' },
  { name: 'Sploot', file: 'sploot.png' },
  { name: 'ICICI', file: 'icici.png' },
  { name: 'Neowise', file: 'neowise.png' },
  { name: 'Springster', file: 'springster.png' },
  { name: 'Hyou Fine Jewelry', file: 'hyou-fine-jewelry.png' },
  { name: 'Wellbeing Nutrition', file: 'wellbeing-nutrition.png' },
  { name: 'Bill & Melinda Gates Foundation', file: 'bill-melinda-gates-foundation.png' },
  { name: 'Fratelli Wines', file: 'fratelli-wines.png' },
];

/** Two identical copies back to back, same seamless-loop trick LandingHero's
 *  tile strip already uses — the drift keyframe translates exactly -50%. */
const TRACK = [...BRANDS, ...BRANDS];

export default function LandingBrands() {
  return (
    <section className={styles.brands}>
      <p className={styles.eyebrow}>Brands that trust us to drive growth</p>
      <div className={styles.row}>
        <div className={styles.track}>
          {TRACK.map((brand, i) => (
            <div key={i} className={styles.card}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/media/brands/${brand.file}`} alt={brand.name} loading="lazy" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
