import { eq, sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { adminUsers } from '@/db/schema';
import { adminApi } from '@/lib/api';
import { hashPassword, verifyPassword } from '@/lib/auth/password';
import { sessionCookie, signSession } from '@/lib/auth/session';
import { ApiError, json, readJson } from '@/lib/http';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { audit } from '@/lib/services/audit';
import { changePasswordInput } from '@/lib/validators/orders';

export const POST = adminApi(async (req, { admin }) => {
  await enforceRateLimit(`pwchange:${admin.id}`, 5, 15 * 60, { failOpen: false });
  const { currentPassword, newPassword } = await readJson(req, changePasswordInput, 4 * 1024);
  const [u] = await db.select().from(adminUsers).where(eq(adminUsers.id, admin.id)).limit(1);
  if (!u || !(await verifyPassword(currentPassword, u.passwordHash))) {
    throw new ApiError(400, 'Current password is incorrect', 'invalid_credentials');
  }
  // Bumping tokenVersion signs out every other session.
  const [updated] = await db
    .update(adminUsers)
    .set({ passwordHash: await hashPassword(newPassword), tokenVersion: sql`${adminUsers.tokenVersion} + 1` })
    .where(eq(adminUsers.id, admin.id))
    .returning({ tv: adminUsers.tokenVersion });
  await audit(admin, 'admin.password_change', 'admin', admin.id);
  const token = await signSession({ sub: admin.id, email: admin.email, tv: updated.tv });
  return json({ ok: true }, { headers: { 'set-cookie': sessionCookie(token) } });
});
