import { adminApi } from '@/lib/api';
import { getAdminSession } from '@/lib/auth/session';
import { json } from '@/lib/http';

export const POST = adminApi(async () => {
  (await getAdminSession()).destroy();
  return json({ ok: true });
});
