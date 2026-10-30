/** Campaign agreement files: BCN's agreement PDF, or the creator's signed
 *  copy (lib/agreements.ts holds the server side). */
export type AgreementKind = 'agreement' | 'signed';

/** Where the portals link to download one. The route checks who is asking;
 *  the creator portal passes `me` for its own files. */
export function agreementHref(briefId: string, creatorId: string, kind: AgreementKind) {
  return `/api/agreements/${briefId}/${creatorId}/${kind}`;
}
