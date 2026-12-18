import { type AdminIdentity, requireAdmin } from '@/lib/auth/guard';
import { errorResponse } from '@/lib/http';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { assertSameOrigin, clientIp } from '@/lib/security/request';

type Ctx<P> = { params: Promise<P> };

interface LimitOpt {
  /** bucket name, e.g. "checkout" */
  name: string;
  max: number;
  windowSec: number;
  failOpen?: boolean;
}

/** Wrapper for authenticated admin endpoints: auth + CSRF origin check + per-admin rate limit. */
export function adminApi<P = Record<string, never>>(
  handler: (req: Request, ctx: { admin: AdminIdentity; params: P }) => Promise<Response>,
  opts: { limit?: { max: number; windowSec: number } } = {}
) {
  return async (req: Request, ctx: Ctx<P>): Promise<Response> => {
    try {
      assertSameOrigin(req);
      const admin = await requireAdmin(req);
      const l = opts.limit ?? { max: 240, windowSec: 60 };
      await enforceRateLimit(`admin:${admin.id}`, l.max, l.windowSec);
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
      });
      const params = (ctx?.params ? await ctx.params : {}) as P;
      return await handler(req, { params, ip });
    } catch (e) {
      return errorResponse(e);
    }
  };
}
