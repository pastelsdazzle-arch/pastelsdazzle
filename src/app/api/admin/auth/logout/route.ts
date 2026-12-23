import { publicApi } from '@/lib/api';
import { getAdminSession } from '@/lib/auth/session';
import { json } from '@/lib/http';

/**
 * Only clears this browser's session cookie, so it never waits for the database (which may be
 * asleep) and also works when the session is no longer valid. The proxy still requires a session.
 */
export const POST = publicApi(
  async () => {
    (await getAdminSession()).destroy();
    return json({ ok: true });
  },
  { limit: { name: 'logout', max: 30, windowSec: 60 }, sameOrigin: true }
);
