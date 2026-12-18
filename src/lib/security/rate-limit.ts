import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { ApiError } from '@/lib/http';

export interface RateLimitResult {
  ok: boolean;
  count: number;
  retryAfter: number;
}

/**
 * Fixed-window limiter backed by a single atomic upsert in Postgres, so it holds across
 * serverless instances without needing Redis. One tiny query per limited request.
 */
export async function rateLimit(
  key: string,
  max: number,
  windowSec: number,
  opts: { failOpen?: boolean } = {}
): Promise<RateLimitResult> {
  try {
    const res = await db.execute(sql`
      INSERT INTO rate_limits (key, count, reset_at)
      VALUES (${key}, 1, now() + make_interval(secs => ${windowSec}))
      ON CONFLICT (key) DO UPDATE SET
        count = CASE WHEN rate_limits.reset_at <= now() THEN 1 ELSE rate_limits.count + 1 END,
        reset_at = CASE WHEN rate_limits.reset_at <= now()
                        THEN now() + make_interval(secs => ${windowSec})
                        ELSE rate_limits.reset_at END
      RETURNING count, GREATEST(1, CEIL(EXTRACT(EPOCH FROM (reset_at - now()))))::int AS retry
    `);
    const row = res.rows[0] as { count: number; retry: number };
    // ~1% of calls sweep stale rows so the table never grows.
    if (Math.random() < 0.01) {
      void db.execute(sql`DELETE FROM rate_limits WHERE reset_at < now() - interval '1 hour'`).catch(() => {});
    }
    return { ok: row.count <= max, count: row.count, retryAfter: row.retry };
  } catch (err) {
    console.error('[rate-limit] store error', (err as Error).message);
    if (opts.failOpen === false) return { ok: false, count: max + 1, retryAfter: 30 };
    return { ok: true, count: 0, retryAfter: 0 };
  }
}

/** Throws a 429 ApiError when the limit is exceeded. */
export async function enforceRateLimit(
  key: string,
  max: number,
  windowSec: number,
  opts: { failOpen?: boolean; message?: string } = {}
) {
  const r = await rateLimit(key, max, windowSec, opts);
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
