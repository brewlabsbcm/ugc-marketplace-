/**
 * Sets the panel theme before first paint so there is no flash; the landing
 * pages ignore it. Rendered inline by app/layout.tsx. The Content-Security-
 * Policy allows it by the hash of this exact text (middleware.ts), so any
 * edit here is picked up automatically.
 */
export const THEME_BOOT = `try{var t=localStorage.getItem('bcn-theme');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.setAttribute('data-theme',t)}catch(e){}`;
