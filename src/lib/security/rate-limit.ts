import { prisma } from '@/lib/db';
import { ApiError } from '@/lib/http';

export interface RateLimitResult {
  ok: boolean;
  count: number;
  retryAfter: number;
  /** The counter could not be read, so a guarded action is refused to be safe. */
  unavailable?: boolean;
}

export type RateLimitStore = 'memory' | 'db';

/* ───────────────────────── memory store ───────────────────────── */

const memory = new Map<string, { count: number; resetAt: number }>();

/**
 * Per-instance fixed window. Costs nothing (no database, no network), so it is used for cheap
 * public endpoints such as catalogue reads and the pincode check — they never wake Neon.
 */
function memoryLimit(key: string, windowSec: number): RateLimitResult {
  const now = Date.now();
  const entry = memory.get(key);
  if (!entry || entry.resetAt <= now) {
    memory.set(key, { count: 1, resetAt: now + windowSec * 1000 });
    if (memory.size > 5000) for (const [k, v] of memory) if (v.resetAt <= now) memory.delete(k);
    return { ok: true, count: 1, retryAfter: windowSec };
  }
  entry.count += 1;
  return { ok: true, count: entry.count, retryAfter: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
}

/* ───────────────────────── database store ───────────────────────── */

/**
 * Fixed window backed by one atomic upsert in Postgres, so it holds across every serverless
 * instance. Used only where it matters (sign-in, checkout, coupons, order tracking, payment
 * verification) — those requests reach the database anyway.
 */
async function dbLimit(key: string, windowSec: number): Promise<RateLimitResult> {
  const [row] = await prisma.$queryRaw<{ count: number; retry: number }[]>`
    INSERT INTO rate_limits (key, count, reset_at)
    VALUES (${key}, 1, now() + make_interval(secs => ${windowSec}::int))
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN rate_limits.reset_at <= now() THEN 1 ELSE rate_limits.count + 1 END,
      reset_at = CASE WHEN rate_limits.reset_at <= now()
                      THEN now() + make_interval(secs => ${windowSec}::int)
                      ELSE rate_limits.reset_at END
    RETURNING count, GREATEST(1, CEIL(EXTRACT(EPOCH FROM (reset_at - now()))))::int AS retry`;
  // ~1% of calls sweep stale rows so the table never grows.
  if (Math.random() < 0.01) {
    void prisma.$executeRaw`DELETE FROM rate_limits WHERE reset_at < now() - interval '1 hour'`.catch(() => {});
  }
  return { ok: true, count: Number(row.count), retryAfter: Number(row.retry) };
}

export async function rateLimit(
  key: string,
  max: number,
  windowSec: number,
  opts: { failOpen?: boolean; store?: RateLimitStore } = {}
): Promise<RateLimitResult> {
  if ((opts.store ?? 'memory') === 'memory') {
    const r = memoryLimit(key, windowSec);
    return { ...r, ok: r.count <= max };
  }
  try {
    const r = await dbLimit(key, windowSec);
    return { ...r, ok: r.count <= max };
  } catch (err) {
    console.error('[rate-limit] store error', (err as Error).message);
    if (opts.failOpen === false) return { ok: false, count: max + 1, retryAfter: 30, unavailable: true };
    return { ok: true, count: 0, retryAfter: 0 };
  }
}

/** Throws a 429 ApiError when the limit is exceeded. */
export async function enforceRateLimit(
  key: string,
  max: number,
  windowSec: number,
  opts: { failOpen?: boolean; message?: string; store?: RateLimitStore } = {}
) {
  const r = await rateLimit(key, max, windowSec, opts);
  if (r.unavailable) {
    throw new ApiError(503, 'We could not connect just now. Please try again in a minute.', 'unavailable', undefined, { 'retry-after': '30' });
  }
  if (!r.ok) {
    throw new ApiError(
      429,
      opts.message ?? 'Too many requests. Please slow down and try again shortly.',
      'rate_limited',
      { retryAfter: r.retryAfter },
      { 'retry-after': String(r.retryAfter) }
    );
  }
  return r;
}
