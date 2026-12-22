import { NextResponse, type NextRequest } from 'next/server';
import { unsealData } from 'iron-session';
import { type AdminSession, SESSION_COOKIE, SESSION_TTL_SEC } from '@/lib/auth/session';

/**
 * First line of defence for the admin area (Next.js 16 "proxy", formerly middleware): requests
 * without a valid encrypted session cookie are stopped here, before any page or API code runs.
 * Pages and API routes still re-check the admin against the database.
 */
async function hasSession(req: NextRequest): Promise<boolean> {
  const sealed = req.cookies.get(SESSION_COOKIE)?.value;
  const password = process.env.ADMIN_SESSION_SECRET;
  if (!sealed || !password || password.length < 32) return false;
  try {
    const s = await unsealData<AdminSession>(sealed, { password, ttl: SESSION_TTL_SEC });
    return Boolean(s?.isLoggedIn && s.userId);
  } catch {
    return false;
  }
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isApi = pathname.startsWith('/api/');
  const isLogin = pathname === '/admin/login' || pathname === '/api/admin/auth/login';

  if (!isLogin && !(await hasSession(req))) {
    if (isApi) {
      return NextResponse.json(
        { error: { code: 'unauthorized', message: 'Authentication required' } },
        { status: 401, headers: { 'cache-control': 'no-store' } }
      );
    }
    const url = req.nextUrl.clone();
    url.pathname = '/admin/login';
    url.search = '';
    return NextResponse.redirect(url);
  }

  const res = NextResponse.next();
  res.headers.set('cache-control', 'no-store');
  res.headers.set('x-robots-tag', 'noindex, nofollow');
  return res;
}

export const config = {
  matcher: ['/admin/:path*', '/api/admin/:path*'],
};
