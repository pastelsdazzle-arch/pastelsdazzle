import { timingSafeEqual } from 'node:crypto';
import { prisma } from '@/lib/db';
import { json } from '@/lib/http';

/**
 * Liveness check. It does NOT touch the database by default: an uptime monitor pinging a
 * database check every few minutes would keep Neon awake (and billing) around the clock.
 * A database check runs only with `Authorization: Bearer <CRON_SECRET>` and `?db=1`.
 */
export async function GET(req: Request) {
  const wantsDb = new URL(req.url).searchParams.get('db') === '1';
  if (!wantsDb) return json({ ok: true });
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get('authorization') ?? '';
  const expected = `Bearer ${secret}`;
  if (!secret || given.length !== expected.length || !timingSafeEqual(Buffer.from(given), Buffer.from(expected))) {
    return json({ error: 'unauthorized' }, { status: 401 });
  }
  try {
    await prisma.$queryRaw`SELECT 1`;
    return json({ ok: true, db: true });
  } catch {
    return json({ ok: false, db: false }, { status: 503 });
  }
}
