import { eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { adminUsers } from '@/db/schema';
import { unauthorized } from '@/lib/http';
import { tokenFromRequest, verifySession } from './session';

export interface AdminIdentity {
  id: string;
  email: string;
  name: string;
  role: string;
}

/** Validates a session token against the database (active flag + token version). */
export async function adminFromToken(token: string | null | undefined): Promise<AdminIdentity | null> {
  const claims = await verifySession(token);
  if (!claims) return null;
  const [u] = await db
    .select({
      id: adminUsers.id,
      email: adminUsers.email,
      name: adminUsers.name,
      role: adminUsers.role,
      isActive: adminUsers.isActive,
      tokenVersion: adminUsers.tokenVersion,
    })
    .from(adminUsers)
    .where(eq(adminUsers.id, claims.sub))
    .limit(1);
  if (!u || !u.isActive || u.tokenVersion !== claims.tv) return null;
  return { id: u.id, email: u.email, name: u.name, role: u.role };
}

export async function requireAdmin(req: Request): Promise<AdminIdentity> {
  const admin = await adminFromToken(tokenFromRequest(req));
  if (!admin) throw unauthorized();
  return admin;
}
