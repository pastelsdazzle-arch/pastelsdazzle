import { db, type DbOrTx } from '@/db/client';
import { adminAuditLogs } from '@/db/schema';
import type { AdminIdentity } from '@/lib/auth/guard';

/** Append-only record of admin changes. Never throws (auditing must not break the action). */
export async function audit(
  admin: Pick<AdminIdentity, 'id' | 'email'> | null,
  action: string,
  entity: string,
  entityId?: string | null,
  meta?: Record<string, unknown>,
  conn: DbOrTx = db
) {
  try {
    await conn.insert(adminAuditLogs).values({
      adminId: admin?.id ?? null,
      adminEmail: admin?.email ?? null,
      action,
      entity,
      entityId: entityId ?? null,
      meta: meta ?? null,
    });
  } catch (e) {
    console.error('[audit] failed', (e as Error).message);
  }
}
