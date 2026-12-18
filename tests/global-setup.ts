import { Pool, neonConfig } from '@neondatabase/serverless';
import fs from 'node:fs';
import path from 'node:path';
import ws from 'ws';

neonConfig.webSocketConstructor = ws;

function pool() {
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL_UNPOOLED is required to run tests');
  return new Pool({ connectionString: url, max: 1 });
}

export async function setup() {
  const schema = process.env.TEST_SCHEMA!;
  if (!/^test_[a-f0-9]+$/.test(schema)) throw new Error('refusing odd schema name');
  const p = pool();
  const client = await p.connect();
  try {
    await client.query(`create schema "${schema}"`);
    await client.query(`set search_path to "${schema}"`);
    const dir = path.resolve('drizzle');
    for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
      const sql = fs.readFileSync(path.join(dir, f), 'utf8').replaceAll('"public".', '');
      for (const stmt of sql.split('--> statement-breakpoint')) if (stmt.trim()) await client.query(stmt);
    }
  } finally {
    client.release();
    await p.end();
  }
}

export async function teardown() {
  const schema = process.env.TEST_SCHEMA!;
  if (!/^test_[a-f0-9]+$/.test(schema)) return;
  const p = pool();
  try {
    await p.query(`drop schema if exists "${schema}" cascade`);
  } finally {
    await p.end();
  }
}
