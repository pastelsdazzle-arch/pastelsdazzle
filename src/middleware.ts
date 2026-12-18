import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, verifySession } from '@/lib/auth/session';

/**
 * Edge gate for the admin area: rejects requests without a validly *signed* session before any
 * page/route code runs. (Handlers still re-check the session against the database.)
 */
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isApi = pathname.startsWith('/api/');
  const isLogin = pathname === '/admin/login' || pathname === '/api/admin/auth/login';

  if (!isLogin) {
    const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
    if (!session) {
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
  }

  const res = NextResponse.next();
  res.headers.set('cache-control', 'no-store');
  res.headers.set('x-robots-tag', 'noindex, nofollow');
  return res;
}

export const config = {
  matcher: ['/admin/:path*', '/api/admin/:path*'],
};
