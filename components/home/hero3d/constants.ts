/** Shared between HeroLoader's brand word and LandingHeader's own wordmark
 *  so Motion's shared layout animation can fly one into the other's exact
 *  position and size the instant the loader clears. Both must sit inside
 *  the same LayoutGroup (see HomePage.tsx) for this id to mean anything. */
export const BRAND_LAYOUT_ID = 'hero-brand-wordmark';
