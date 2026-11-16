/**
 * Scripts (and similar documents) BCN shares as links: a Google Doc, Sheet
 * or Slides, a Drive file or folder, or a PDF. Each can be shown inside the
 * page through the host's own preview address, so a creator reads the
 * script without leaving their campaign. Pure, so it's unit tested
 * (docPreview.test.ts).
 */

export interface DocLink {
  url: string;
  /** Text before the link on its line, e.g. "Final script". */
  label: string | null;
  /** Where to show it in the page, or null when the host can't be shown. */
  embed: string | null;
  /** "Google Doc", "Google Drive", or the site's name. */
  host: string;
}

const GOOGLE_KINDS: Record<string, string> = {
  document: 'Google Doc',
  spreadsheets: 'Google Sheet',
  presentation: 'Google Slides',
};

/** The embeddable preview address for a document link, if it has one. */
export function documentEmbed(raw: string): { src: string; host: string } | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const host = url.hostname.replace(/^www\./, '');
  const path = url.pathname;

  if (host === 'docs.google.com') {
    const doc = path.match(/^\/(document|spreadsheets|presentation)\/d\/([\w-]+)/);
    if (doc) return { src: `https://docs.google.com/${doc[1]}/d/${doc[2]}/preview`, host: GOOGLE_KINDS[doc[1]] };
  }

  if (host === 'drive.google.com') {
    const folder = path.match(/\/folders\/([\w-]+)/)?.[1];
    if (folder) return { src: `https://drive.google.com/embeddedfolderview?id=${folder}#list`, host: 'Google Drive' };
    const file = path.match(/\/file\/d\/([\w-]+)/)?.[1] ?? url.searchParams.get('id');
    if (file) return { src: `https://drive.google.com/file/d/${file}/preview`, host: 'Google Drive' };
  }

  if (/\.pdf$/i.test(path)) return { src: url.toString(), host: 'PDF' };

  return null;
}

/** Every link in a script's text, in order, with what each line calls it. */
export function findDocLinks(text: string): DocLink[] {
  const links: DocLink[] = [];
  for (const line of text.split('\n')) {
    for (const match of line.matchAll(/https?:\/\/[^\s<>"')]+/g)) {
      const url = match[0].replace(/[.,;]+$/, '');
      const before = line.slice(0, match.index).replace(/[\s:–, -]+$/, '').trim();
      const embedded = documentEmbed(url);
      let host: string;
      try {
        host = new URL(url).hostname.replace(/^www\./, '');
      } catch {
        continue;
      }
      links.push({ url, label: before || null, embed: embedded?.src ?? null, host: embedded?.host ?? host });
    }
  }
  return links;
}
