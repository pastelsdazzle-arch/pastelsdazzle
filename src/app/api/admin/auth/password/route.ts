import { prisma } from '@/lib/db';
import { adminApi } from '@/lib/api';
import { hashPassword, verifyPassword } from '@/lib/auth/password';
import { getAdminSession } from '@/lib/auth/session';
import { ApiError, json, readJson } from '@/lib/http';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { audit } from '@/lib/services/audit';
import { changePasswordInput } from '@/lib/validators/orders';

export const POST = adminApi(async (req, { admin }) => {
  await enforceRateLimit(`pwchange:${admin.id}`, 5, 15 * 60, { failOpen: false, store: 'db' });
  const { currentPassword, newPassword } = await readJson(req, changePasswordInput, 4 * 1024);
  const u = await prisma.adminUser.findUnique({ where: { id: admin.id } });
  if (!u || !(await verifyPassword(currentPassword, u.passwordHash))) {
    throw new ApiError(400, 'Current password is incorrect', 'invalid_credentials');
  }
  // Bumping tokenVersion signs out every other session; this one is re-issued below.
  const updated = await prisma.adminUser.update({
    where: { id: admin.id },
    data: { passwordHash: await hashPassword(newPassword), tokenVersion: { increment: 1 } },
    select: { tokenVersion: true },
  });
  await audit(admin, 'admin.password_change', 'admin', admin.id);
  const session = await getAdminSession();
  session.tv = updated.tokenVersion;
  await session.save();
  return json({ ok: true });
});
