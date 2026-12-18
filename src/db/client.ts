import { neonConfig, Pool } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from 'ws';
import * as schema from './schema';

neonConfig.webSocketConstructor = ws;

type Db = ReturnType<typeof createDb>;

function connectionString() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  return url;
}

function createDb() {
  // Small pool: serverless instances are short-lived and Neon's pooler multiplexes for us.
  const pool = new Pool({
    connectionString: connectionString(),
    max: Number(process.env.DB_POOL_MAX ?? 3),
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  });

  // Used by the test-suite to run against an isolated schema inside the same database.
  const searchPath = process.env.DB_SEARCH_PATH;
  if (searchPath) {
    if (!/^[a-z_][a-z0-9_]*$/.test(searchPath)) throw new Error('Invalid DB_SEARCH_PATH');
    pool.on('connect', (client: { query: (q: string) => Promise<unknown> }) => {
      void client.query(`SET search_path TO ${searchPath}, public`);
    });
  }

  pool.on('error', (err: Error) => console.error('[db] idle client error', err.message));
  return Object.assign(drizzle(pool, { schema }), { $pool: pool });
}

const g = globalThis as unknown as { __pdDb?: Db };

/** Lazily-created singleton (survives Next.js dev HMR). */
export function getDb(): Db {
  return (g.__pdDb ??= createDb());
}

export const db = new Proxy({} as Db, {
  get(_t, prop, receiver) {
    return Reflect.get(getDb(), prop, receiver);
  },
});

export async function closeDb() {
  if (g.__pdDb) {
    await g.__pdDb.$pool.end();
    g.__pdDb = undefined;
  }
}

export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
export type DbOrTx = Db | Tx;
export * as schema from './schema';
