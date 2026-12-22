import { type Db, Prisma, prisma } from '@/lib/db';
import type { AdminIdentity } from '@/lib/auth/guard';

/** Append-only record of admin changes. Never throws (auditing must not break the action). */
export async function audit(
  admin: Pick<AdminIdentity, 'id' | 'email'> | null,
  action: string,
  entity: string,
  entityId?: string | null,
  meta?: Record<string, unknown>,
  conn: Db = prisma
) {
  try {
    await conn.adminAuditLog.create({
      data: {
        adminId: admin?.id ?? null,
        adminEmail: admin?.email ?? null,
        action,
        entity,
        entityId: entityId ?? null,
        ...(meta ? { meta: meta as Prisma.InputJsonValue } : {}),
      },
    });
  } catch (e) {
    console.error('[audit] failed', (e as Error).message);
  }
}
