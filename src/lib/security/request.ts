import { ApiError } from '@/lib/http';

/** Best-effort client IP. On Vercel the platform sets/overwrites these headers. */
export function clientIp(req: Request): string {
  const h = req.headers;
  const real = h.get('x-real-ip');
  if (real) return real.trim();
  const fwd = h.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0]!.trim();
  return 'unknown';
}

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF defence in depth (cookies are already SameSite=Strict): state-changing requests must
 * come from our own origin. Requests without an Origin header (curl, server-to-server) are
 * allowed only when they carry no cookie-based session, which callers enforce separately.
 */
export function assertSameOrigin(req: Request) {
  if (SAFE.has(req.method)) return;
  const origin = req.headers.get('origin');
  if (!origin) throw new ApiError(403, 'Missing origin', 'bad_origin');
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new ApiError(403, 'Invalid origin', 'bad_origin');
  }
  if (!host || originHost !== host) throw new ApiError(403, 'Cross-origin request blocked', 'bad_origin');
}
