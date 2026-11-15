/**
 * What the BCN team is told when a creator or a brand does their part.
 * Posted to the team's Slack channel by
 * lib/notifyTeam.ts, never emailed (DECISIONS.md 2026-11-12): email is
 * only for creators and brands.
 */

export interface TeamUpdate {
  /** One line, the headline. Plain text: escaped when posted. */
  title: string;
  /** Label and value pairs shown under it. */
  fields?: [string, string][];
  /** Something a person wrote (a message, a note), quoted. */
  quote?: string | null;
  /** Where in admin to act on it. */
  link?: string | null;
}

export const newCreatorApplicationUpdate = (creatorName: string, link: string | null): TeamUpdate => ({
  title: `New creator application: ${creatorName}`,
  link,
});

export const creatorAppliedUpdate = (creatorName: string, briefTitle: string, message: string | null, link: string | null): TeamUpdate => ({
  title: `${creatorName} applied to ${briefTitle} through Find work`,
  quote: message,
  link,
});

export const signedAgreementUpdate = (creatorName: string, briefTitle: string, asLink: boolean, link: string | null): TeamUpdate => ({
  title: `${creatorName} sent their signed agreement for ${briefTitle}${asLink ? ' (as a link)' : ''}. Check it, then accept it or ask for a new copy.`,
  link,
});

export const videoSubmittedUpdate = (
  creatorName: string,
  briefTitle: string,
  videoLabel: string,
  again: boolean,
  link: string | null
): TeamUpdate => ({
  title: `${creatorName} ${again ? 'sent a new link for' : 'submitted'} ${videoLabel} for ${briefTitle}. Ready to review.`,
  link,
});

export const brandRespondedUpdate = (brandName: string, what: string, approved: boolean, note: string | null, link: string | null): TeamUpdate => ({
  title: approved ? `${brandName} approved ${what}` : `${brandName} asked for changes on ${what}`,
  quote: note,
  link,
});

export const brandVideoCommentUpdate = (brandName: string, what: string, comment: string, link: string | null): TeamUpdate => ({
  title: `${brandName} commented on ${what}`,
  quote: comment,
  link,
});

export const brandSignedUpUpdate = (companyName: string, email: string, phone: string | null | undefined, link: string | null): TeamUpdate => ({
  title: `New brand sign-up: ${companyName}. Check it's a real brand, then set it to Active in admin (that emails them their set-up link).`,
  fields: [['Email', email], ...(phone ? ([['Phone', phone]] as [string, string][]) : [])],
  link,
});

export const briefRequestUpdate = (brandName: string, title: string, message: string, again: boolean, link: string | null): TeamUpdate => ({
  title: `${brandName} ${again ? 'updated and resent' : 'sent'} a campaign request: ${title}`,
  quote: message,
  link,
});

export const brandMessageUpdate = (brandName: string, title: string, message: string, link: string | null): TeamUpdate => ({
  title: `${brandName} wrote on ${title}`,
  quote: message,
  link,
});

export const creatorMessageUpdate = (creatorName: string, briefTitle: string, message: string, link: string | null): TeamUpdate => ({
  title: `${creatorName} wrote to BCN about ${briefTitle}`,
  quote: message,
  link,
});

export const invoiceSentUpdate = (creatorName: string, briefTitle: string, link: string | null): TeamUpdate => ({
  title: `${creatorName} sent their invoice for ${briefTitle}. Pay within 15 days, then mark it paid.`,
  link,
});
