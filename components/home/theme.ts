export type LandingTheme = 'light' | 'dark';

const STORAGE_KEY = 'bcn-theme';

/**
 * Runs inline as the landing root's first child, before anything inside it
 * paints: a saved choice wins, otherwise the system setting. Without it a
 * light-theme visitor would see the dark page flash first. It only sets an
 * attribute on its own parent, so nothing outside the landing page sees it.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var t=localStorage.getItem('${STORAGE_KEY}');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'}document.currentScript.parentElement.setAttribute('data-theme',t)}catch(e){}})()`;

export function resolveTheme(): LandingTheme {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Storage blocked (private mode, site data off): fall through.
  }
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function saveTheme(theme: LandingTheme) {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage blocked: the switch still applies for this visit.
  }
}
