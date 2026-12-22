import { Prisma, PrismaClient } from '@prisma/client';

/**
 * Connection settings tuned for Vercel + Neon:
 *  - Neon's "-pooler" endpoint is PgBouncer in transaction mode → `pgbouncer=true`.
 *  - A few connections per serverless instance is plenty (Neon's pooler multiplexes the rest).
 *  - Generous connect timeout: an idle Neon compute is suspended and takes a moment to wake.
 * Values already present in PRISMA_DATABASE_URL always win.
 */
function datasourceUrl(): string | undefined {
  const raw = process.env.PRISMA_DATABASE_URL;
  if (!raw) return undefined;
  try {
    const u = new URL(raw);
    const set = (k: string, v: string) => {
      if (!u.searchParams.has(k)) u.searchParams.set(k, v);
    };
    if (u.hostname.includes('-pooler.')) set('pgbouncer', 'true');
    set('connection_limit', '5');
    set('pool_timeout', '20');
    set('connect_timeout', '15');
    return u.toString();
  } catch {
    return raw;
  }
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasourceUrl: datasourceUrl(),
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

export type Tx = Prisma.TransactionClient;
export type Db = PrismaClient | Tx;

/** Interactive transaction with timeouts that survive a Neon cold start. */
export function transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return prisma.$transaction(fn, { maxWait: 10_000, timeout: 20_000 });
}

/** Row lock for the rest of the transaction (SELECT … FOR UPDATE). Returns false when no row matched. */
export async function lockRow(tx: Tx, table: 'orders' | 'products' | 'categories' | 'coupons', id: string): Promise<boolean> {
  const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM ${Prisma.raw(`"${table}"`)} WHERE id = ${id}::uuid FOR UPDATE`;
  return rows.length > 0;
}

export { Prisma };
