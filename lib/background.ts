import 'server-only';
import { after } from 'next/server';

/**
 * Runs work after the response has gone back: emails, Slack posts and
 * timeline entries never hold up the button that caused them. Inside a
 * request (a server action, page or route) it uses Next's after(), which
 * keeps the function alive until the work finishes; anywhere else (a test,
 * a script) it just starts it. Failures are logged, never thrown, since
 * nobody is waiting on them.
 */
export function inBackground(label: string, task: () => Promise<unknown>): void {
  const run = () =>
    task().catch((error: unknown) => {
      console.error(`[background] ${label} failed:`, error instanceof Error ? error.message : error);
    });
  try {
    after(run);
  } catch {
    void run();
  }
}
