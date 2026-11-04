import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { Database } from '@/lib/database.types';

/** Server client for Server Components, Route Handlers and Server Actions.
 *  Runs as the signed-in user, so RLS still applies. */
export function createClient() {
  // cookies() is async since Next 15; @supabase/ssr awaits these methods,
  // so the client itself stays synchronous for every caller. Called here,
  // not inside them, so Next sees the page reads cookies (dynamic) before
  // supabase-js gets a chance to swallow that signal.
  const cookieStore = cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        async getAll() {
          return (await cookieStore).getAll();
        },
        async setAll(cookiesToSet) {
          const store = await cookieStore;
          try {
            cookiesToSet.forEach(({ name, value, options }) => store.set(name, value, options));
          } catch {
            // Called from a Server Component, where cookies are read-only.
            // middleware.ts refreshes the session, so this is safe to ignore.
          }
        },
      },
    }
  );
}
