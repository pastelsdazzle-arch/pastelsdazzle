import { prisma } from '@/lib/db';
import { publicApi } from '@/lib/api';
import { DUMMY_HASH, verifyPassword } from '@/lib/auth/password';
import { getAdminSession } from '@/lib/auth/session';
import { ApiError, json, readJson } from '@/lib/http';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { loginInput } from '@/lib/validators/orders';

export const POST = publicApi(
  async (req, { ip }) => {
    const { email, password } = await readJson(req, loginInput, 4 * 1024);
    // Brute-force guard per account+IP, shared across instances and fail-closed.
    await enforceRateLimit(`login:${email}:${ip}`, 5, 15 * 60, {
      failOpen: false,
      store: 'db',
      message: 'Too many sign-in attempts. Try again in a few minutes.',
    });

    const user = await prisma.adminUser.findUnique({ where: { email } });
    // Always run bcrypt so response time doesn't reveal whether the account exists.
    const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !user.isActive || !ok) throw new ApiError(401, 'Invalid email or password', 'invalid_credentials');

    await prisma.adminUser.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const session = await getAdminSession();
    session.userId = user.id;
    session.email = user.email;
    session.tv = user.tokenVersion;
    session.isLoggedIn = true;
    await session.save();
    return json({ admin: { id: user.id, email: user.email, name: user.name, role: user.role } });
  },
  { limit: { name: 'login-ip', max: 20, windowSec: 15 * 60, failOpen: false, store: 'db' }, sameOrigin: true }
);
