import { eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { adminUsers } from '@/db/schema';
import { publicApi } from '@/lib/api';
import { DUMMY_HASH, verifyPassword } from '@/lib/auth/password';
import { sessionCookie, signSession } from '@/lib/auth/session';
import { ApiError, json, readJson } from '@/lib/http';
import { enforceRateLimit } from '@/lib/security/rate-limit';
import { loginInput } from '@/lib/validators/orders';

export const POST = publicApi(
  async (req, { ip }) => {
    const { email, password } = await readJson(req, loginInput, 4 * 1024);
    // Brute-force guard per account+IP, fail-closed.
    await enforceRateLimit(`login:${email}:${ip}`, 5, 15 * 60, {
      failOpen: false,
      message: 'Too many sign-in attempts. Try again in a few minutes.',
    });

    const [user] = await db.select().from(adminUsers).where(eq(adminUsers.email, email)).limit(1);
    // Always run bcrypt so response time doesn't reveal whether the account exists.
    const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !user.isActive || !ok) throw new ApiError(401, 'Invalid email or password', 'invalid_credentials');

    await db.update(adminUsers).set({ lastLoginAt: new Date() }).where(eq(adminUsers.id, user.id));
    const token = await signSession({ sub: user.id, email: user.email, tv: user.tokenVersion });
    return json(
      { admin: { id: user.id, email: user.email, name: user.name, role: user.role } },
      { headers: { 'set-cookie': sessionCookie(token) } }
    );
  },
  { limit: { name: 'login-ip', max: 20, windowSec: 15 * 60, failOpen: false }, sameOrigin: true }
);
