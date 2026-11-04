import type { Instrumentation } from 'next';

/**
 * Next calls this for every uncaught server error: pages, route handlers,
 * server actions and middleware. Each one goes to the health log (Settings
 * → Health) with where it happened. Node only: the recorder needs the
 * service-role client.
 */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { recordSystemEvent } = await import('@/lib/health/events');
  const err = error as Error & { digest?: string };
  // Next's own control flow (redirect(), notFound()) isn't a failure.
  if (err.digest?.startsWith('NEXT_REDIRECT') || err.digest?.startsWith('NEXT_HTTP_ERROR_FALLBACK')) return;
  await recordSystemEvent('error', `server:${context.routeType}`, err.message || 'Unknown server error', {
    path: request.path.split('?')[0],
    method: request.method,
    route: context.routePath,
    digest: err.digest ?? null,
    stack: err.stack?.split('\n').slice(0, 6).join('\n') ?? null,
  });
};
