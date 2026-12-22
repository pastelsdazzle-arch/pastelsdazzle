import { type AdminIdentity, requireAdmin } from '@/lib/auth/guard';
import { errorResponse } from '@/lib/http';
import { enforceRateLimit, type RateLimitStore } from '@/lib/security/rate-limit';
import { assertSameOrigin, clientIp } from '@/lib/security/request';

type Ctx<P> = { params: Promise<P> };

interface LimitOpt {
  /** bucket name, e.g. "checkout" */
  name: string;
  max: number;
  windowSec: number;
  failOpen?: boolean;
  /**
   * 'memory' (default): free, per-instance — for cheap reads that must not wake the database.
   * 'db': shared across all instances — for sign-in, checkout, coupons, tracking, payments.
   */
  store?: RateLimitStore;
}

/** Wrapper for authenticated admin endpoints: auth + CSRF origin check + per-admin rate limit. */
export function adminApi<P = Record<string, never>>(
  handler: (req: Request, ctx: { admin: AdminIdentity; params: P }) => Promise<Response>,
  opts: { limit?: { max: number; windowSec: number } } = {}
) {
  return async (req: Request, ctx: Ctx<P>): Promise<Response> => {
    try {
      assertSameOrigin(req);
      const admin = await requireAdmin();
      // Signed-in admins only: an in-memory limit is enough and costs no extra query.
      const l = opts.limit ?? { max: 240, windowSec: 60 };
      await enforceRateLimit(`admin:${admin.id}`, l.max, l.windowSec, { store: 'memory' });
      const params = (ctx?.params ? await ctx.params : {}) as P;
      return await handler(req, { admin, params });
    } catch (e) {
      return errorResponse(e);
    }
  };
}

/** Wrapper for public endpoints: per-IP rate limit (+ optional origin check for mutations). */
export function publicApi<P = Record<string, never>>(
  handler: (req: Request, ctx: { params: P; ip: string }) => Promise<Response>,
  opts: { limit: LimitOpt; sameOrigin?: boolean }
) {
  return async (req: Request, ctx: Ctx<P>): Promise<Response> => {
    try {
      if (opts.sameOrigin) assertSameOrigin(req);
      const ip = clientIp(req);
      await enforceRateLimit(`${opts.limit.name}:${ip}`, opts.limit.max, opts.limit.windowSec, {
        failOpen: opts.limit.failOpen ?? true,
        store: opts.limit.store ?? 'memory',
      });
      const params = (ctx?.params ? await ctx.params : {}) as P;
      return await handler(req, { params, ip });
    } catch (e) {
      return errorResponse(e);
    }
  };
}
