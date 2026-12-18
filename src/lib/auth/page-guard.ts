import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { adminFromToken } from './guard';
import { SESSION_COOKIE } from './session';

/** For server components under /admin: resolves the admin or redirects to login. */
export const getPageAdmin = cache(async () => {
  const jar = await cookies();
  const admin = await adminFromToken(jar.get(SESSION_COOKIE)?.value);
  if (!admin) redirect('/admin/login');
  return admin;
});
