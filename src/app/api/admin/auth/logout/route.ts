import { adminApi } from '@/lib/api';
import { clearSessionCookie } from '@/lib/auth/session';
import { json } from '@/lib/http';

export const POST = adminApi(async () => json({ ok: true }, { headers: { 'set-cookie': clearSessionCookie() } }));
