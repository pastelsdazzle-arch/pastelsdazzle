import { cookies } from 'next/headers';
import { getIronSession, type SessionOptions } from 'iron-session';

/** Encrypted, signed admin session cookie (iron-session). Holds no secrets — only ids. */
export interface AdminSession {
  userId?: string;
  email?: string;
  /** Must match admin_users.token_version; bumping it signs the admin out everywhere. */
  tv?: number;
  isLoggedIn?: boolean;
}

export const SESSION_COOKIE = 'pd_admin';
export const SESSION_TTL_SEC = 60 * 60 * 12;

function secret(): string {
  const s = process.env.ADMIN_SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('ADMIN_SESSION_SECRET must be set to a random string of at least 32 characters');
  return s;
}

/** Built lazily so a missing secret fails the admin area only, never the storefront. */
export function adminSessionOptions(): SessionOptions {
  return {
    password: secret(),
    cookieName: SESSION_COOKIE,
    ttl: SESSION_TTL_SEC,
    cookieOptions: {
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
      sameSite: 'strict',
      path: '/',
    },
  };
}

export async function getAdminSession() {
  return getIronSession<AdminSession>(await cookies(), adminSessionOptions());
}
