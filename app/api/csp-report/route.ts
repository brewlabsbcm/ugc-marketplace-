import { summariseCspReport } from '@/lib/csp';

/**
 * Browsers post here when the Content-Security-Policy blocks something
 * (lib/csp.ts). Each report is written to the server log, origin and path
 * only, so a blocked script or a policy that is too tight shows up in
 * Vercel's logs. Nothing is stored.
 */
const MAX_BYTES = 16_000;

export async function POST(request: Request) {
  const length = Number(request.headers.get('content-length') ?? 0);
  if (length > MAX_BYTES) return new Response(null, { status: 413 });
  let json: unknown;
  try {
    json = JSON.parse((await request.text()).slice(0, MAX_BYTES));
  } catch {
    return new Response(null, { status: 400 });
  }
  for (const v of summariseCspReport(json)) console.warn('[csp] blocked', JSON.stringify(v));
  return new Response(null, { status: 204 });
}
