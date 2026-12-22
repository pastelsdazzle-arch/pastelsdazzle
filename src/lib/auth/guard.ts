import { prisma } from '@/lib/db';
import { unauthorized } from '@/lib/http';
import { type AdminSession, getAdminSession } from './session';

export interface AdminIdentity {
  id: string;
  email: string;
  name: string;
  role: string;
}

/** Validates a session against the database (account still active + token version unchanged). */
export async function adminFromSession(session: AdminSession | null | undefined): Promise<AdminIdentity | null> {
  if (!session?.isLoggedIn || !session.userId || typeof session.tv !== 'number') return null;
  const u = await prisma.adminUser.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true, name: true, role: true, isActive: true, tokenVersion: true },
  });
  if (!u || !u.isActive || u.tokenVersion !== session.tv) return null;
  return { id: u.id, email: u.email, name: u.name, role: u.role };
}

/** For API route handlers: the signed-in admin, or a 401. */
export async function requireAdmin(): Promise<AdminIdentity> {
  const admin = await adminFromSession(await getAdminSession());
  if (!admin) throw unauthorized();
  return admin;
}
