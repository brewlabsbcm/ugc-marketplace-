import 'server-only';
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Distributed rate limiting via Upstash Redis when configured
 * (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` set). Otherwise a
 * shared counter in Postgres (`rate_limit_hit`, migration 0046), so limits
 * hold across every Vercel instance (security audit H-3 / M-4). The
 * in-memory limiter below is only the last resort, when neither answers.
 *
 * The in-memory fallback is not a production-grade solution on Vercel's
 * serverless runtime: each function invocation can land on a different,
 * possibly cold instance, so its Map is "per warm instance," not "per IP,
 * globally." It still meaningfully slows down a single scripted attacker
 * hitting one warm path repeatedly, but a determined attacker distributing
 * requests across many cold starts can exceed it, which is exactly what
 * the Upstash path fixes once configured.
 */

const buckets = new Map<string, { count: number; resetAt: number }>();

// Sized for occasional cleanup, not correctness, without this the map
// would grow forever on a long-lived warm instance.
const MAX_TRACKED_KEYS = 5000;

export interface RateLimitResult {
  allowed: boolean;
  /** Seconds until the window resets, for a "try again in Ns" message. */
  retryAfterSeconds: number;
}

function inMemoryRateLimit(key: string, limit: number, windowSeconds: number): RateLimitResult {
  const now = Date.now();
  const windowMs = windowSeconds * 1000;

  if (buckets.size > MAX_TRACKED_KEYS) {
    for (const [k, v] of buckets) {
      if (v.resetAt <= now) buckets.delete(k);
    }
  }

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (existing.count >= limit) {
    return { allowed: false, retryAfterSeconds: Math.ceil((existing.resetAt - now) / 1000) };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

// One Redis client for the process's lifetime, reused across requests on a
// warm instance rather than reconnecting per call. Ratelimit instances are
// cached per (limit, windowSeconds) pair since each bakes its own rate
// into the underlying algorithm.
let redis: Redis | null = null;
const ratelimiters = new Map<string, Ratelimit>();

function getUpstashLimiter(limit: number, windowSeconds: number): Ratelimit | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  if (!redis) redis = new Redis({ url, token });

  const cacheKey = `${limit}:${windowSeconds}`;
  let limiter = ratelimiters.get(cacheKey);
  if (!limiter) {
    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.fixedWindow(limit, `${windowSeconds} s`),
      // Every call site already namespaces its own key (e.g.
      // "login:admin:<ip>"), this prefix just keeps this app's entries
      // from colliding with anything else that might share the database.
      prefix: 'oddice-rl',
    });
    ratelimiters.set(cacheKey, limiter);
  }
  return limiter;
}

/**
 * Sign-in, password and code keys fail closed (audit M-8): when no shared
 * counter answers, the attempt is refused for a short while rather than
 * counted on one server's memory, which an attacker can sidestep.
 */
const STRICT_PREFIXES = ['login:', 'reset:', 'staff-password:', 'apply-code:'];
const CLOSED: RateLimitResult = { allowed: false, retryAfterSeconds: 30 };
function isStrictKey(key: string): boolean {
  return STRICT_PREFIXES.some((p) => key.startsWith(p));
}

/**
 * `key` should already combine the caller identity (IP) with the action
 * being limited (e.g. `apply:203.0.113.4`), one bucket per action per
 * identity, not a single global counter.
 */
export async function checkRateLimit(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
  const upstash = getUpstashLimiter(limit, windowSeconds);
  if (!upstash) return databaseRateLimit(key, limit, windowSeconds, isStrictKey(key));

  try {
    const result = await upstash.limit(key);
    return {
      allowed: result.success,
      retryAfterSeconds: result.success ? 0 : Math.max(0, Math.ceil((result.reset - Date.now()) / 1000)),
    };
  } catch {
    // Upstash unreachable for this call, fail over to the in-memory
    // limiter rather than either extreme: not "fail open" (no limiting at
    // all) and not "fail closed" (blocking every request because Redis had
    // one bad moment).
    if (isStrictKey(key)) return CLOSED;
    return inMemoryRateLimit(key, limit, windowSeconds);
  }
}

async function databaseRateLimit(key: string, limit: number, windowSeconds: number, strict: boolean): Promise<RateLimitResult> {
  try {
    const { data, error } = await createAdminClient().rpc('rate_limit_hit', {
      p_key: key,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    });
    const row = data?.[0];
    if (error || !row) return strict ? CLOSED : inMemoryRateLimit(key, limit, windowSeconds);
    return { allowed: row.allowed, retryAfterSeconds: row.retry_after_seconds };
  } catch {
    return strict ? CLOSED : inMemoryRateLimit(key, limit, windowSeconds);
  }
}

/**
 * Best-effort caller IP from the headers Vercel/most proxies set. Never
 * trust this for anything security-critical beyond rate limiting itself:
 * `x-forwarded-for` is attacker-suppliable on a request that doesn't go
 * through a proxy that overwrites it, which is a real gap on some hosts,
 * but Vercel's edge network sets it itself for traffic that reaches this
 * app, so it's a reasonable identity key for throttling purposes here.
 */
export function getClientIp(headerList: Headers): string {
  const forwardedFor = headerList.get('x-forwarded-for');
  if (forwardedFor) return forwardedFor.split(',')[0].trim();
  return headerList.get('x-real-ip') ?? 'unknown';
}
