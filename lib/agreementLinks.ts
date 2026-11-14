/** Campaign agreement files: BCN's agreement PDF, or the creator's signed
 *  copy (lib/agreements.ts holds the server side). */
export type AgreementKind = 'agreement' | 'signed' | 'invoice';

/**
 * A creator can send their signed copy as a link (Drive, an e-sign site)
 * instead of a file. It's kept where the file's storage path would be,
 * `brief_creators.signed_mou_path`, so a value starting with http(s) is a
 * link, not a stored file. Returns the link, or null for a stored file.
 */
export function linkedCopy(path: string | null | undefined): string | null {
  return path && /^https?:\/\//i.test(path) ? path : null;
}

/** Where the portals link to download one. The route checks who is asking;
 *  the creator portal passes `me` for its own files. */
export function agreementHref(briefId: string, creatorId: string, kind: AgreementKind) {
  return `/api/agreements/${briefId}/${creatorId}/${kind}`;
}
