'use client';

import { sileo } from 'sileo';

/**
 * Every toast on the site goes through here, so wording and timing stay the
 * same everywhere. The viewport is components/shared/AppToaster.tsx.
 *
 * Use a toast for the result of something the person just did (saved,
 * sent, failed). Errors that belong to a single field stay next to that
 * field; a toast is for the outcome of the whole action.
 */

/** The shape every server action in app/actions returns. */
interface ActionOutcome {
  ok: boolean;
  message?: string;
}

/** The longest sentence that reads well as a toast's title. Beyond this the sentence goes in the description, where the toast grows to hold it. */
const TITLE_MAX = 44;

/** A short message is the title. A long one gets a short title and goes in full in the description, so it is never cut off or drawn outside the toast. */
function split(message: string | undefined, fallbackTitle: string): { title: string; description?: string } {
  const text = (message ?? '').trim();
  if (!text) return { title: fallbackTitle };
  return text.length <= TITLE_MAX ? { title: text } : { title: fallbackTitle, description: text };
}

export const toast = {
  success(title: string, description?: string) {
    return sileo.success({ title, description });
  },
  error(title: string, description?: string) {
    // Errors stay up longer: the person needs time to read what went wrong.
    return sileo.error({ title, description, duration: 7000 });
  },
  info(title: string, description?: string) {
    return sileo.info({ title, description });
  },
  warning(title: string, description?: string) {
    return sileo.warning({ title, description, duration: 6000 });
  },
  /**
   * Shows the result of a server action: `success` when it worked (or the
   * action's own message), the action's message when it didn't.
   * Returns result.ok so callers can branch on it.
   */
  result(result: ActionOutcome, success?: string): boolean {
    if (result.ok) {
      sileo.success(success ? { title: success } : split(result.message, 'Done'));
    } else {
      sileo.error({ ...split(result.message || 'That didn’t work. Nothing was changed; try again.', 'That didn’t work'), duration: 7000 });
    }
    return result.ok;
  },
  /**
   * Runs a server action and toasts its outcome. A thrown error (the
   * network dropping, the server crashing) becomes a "nothing was saved"
   * toast instead of an unhandled rejection, and returns null.
   */
  async action<T extends ActionOutcome>(run: () => Promise<T>, success?: string): Promise<T | null> {
    try {
      const result = await run();
      toast.result(result, success);
      return result;
    } catch (error) {
      // A redirect() from the action is not a failure: let Next handle it.
      if (isNextRedirect(error)) throw error;
      toast.failed();
      return null;
    }
  },
  /** For a thrown error, e.g. the network dropping mid-request. */
  failed() {
    const offline = typeof navigator !== 'undefined' && !navigator.onLine;
    return sileo.error({
      title: offline ? 'You are offline' : 'Something went wrong',
      description: offline ? 'Check your connection and try again.' : 'Nothing was saved. Try again.',
      duration: 7000,
    });
  },
};

/** Next's redirect() and notFound() throw on purpose; never report them. */
export function isNextRedirect(error: unknown): boolean {
  const digest = (error as { digest?: unknown } | null)?.digest;
  return typeof digest === 'string' && (digest.startsWith('NEXT_REDIRECT') || digest.startsWith('NEXT_HTTP_ERROR_FALLBACK'));
}
