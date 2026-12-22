import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { adminFromSession } from './guard';
import { getAdminSession } from './session';

/** For server components under /admin: resolves the admin or redirects to login. */
export const getPageAdmin = cache(async () => {
  const admin = await adminFromSession(await getAdminSession());
  if (!admin) redirect('/admin/login');
  return admin;
});
