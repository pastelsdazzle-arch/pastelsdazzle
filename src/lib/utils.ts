import { ApiError } from './http';

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export const formatOrderNumber = (n: number) => `PD-${n}`;

export function parseOrderNumber(input: string): number | null {
  const m = /^(?:PD-?)?(\d{1,9})$/i.exec(input.trim());
  return m ? Number(m[1]) : null;
}

/** Escapes % and _ so user input can't craft expensive LIKE patterns. */
export const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

export function pageParams(page: unknown, perPage: unknown, maxPer = 50) {
  const p = Math.max(1, Math.floor(Number(page)) || 1);
  const pp = Math.min(maxPer, Math.max(1, Math.floor(Number(perPage)) || 20));
  return { page: p, perPage: pp, offset: (p - 1) * pp };
}

type PrismaLikeError = { code?: string; meta?: { target?: unknown; modelName?: string } };

/**
 * True for a unique-constraint violation (Prisma P2002). Pass constraint names and/or column/field
 * names to narrow it down: Prisma reports either the constraint name or the list of fields.
 */
export function isUniqueViolation(err: unknown, ...keys: string[]): boolean {
  const e = err as PrismaLikeError;
  if (e?.code !== 'P2002') return false;
  if (!keys.length) return true;
  const target = e.meta?.target;
  const names = Array.isArray(target) ? target.map(String) : typeof target === 'string' ? [target] : [];
  return names.some((n) => keys.includes(n));
}

/** True when Prisma could not find the record to update/delete (P2025). */
export const isRecordNotFound = (err: unknown) => (err as PrismaLikeError)?.code === 'P2025';

export function rethrowUnique(err: unknown, message: string): never {
  if (isUniqueViolation(err)) throw new ApiError(409, message, 'conflict');
  throw err;
}

export function csvEscape(v: unknown): string {
  let s = v == null ? '' : v instanceof Date ? v.toISOString() : String(v);
  // Neutralise spreadsheet formula injection.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  return [headers, ...rows].map((r) => r.map(csvEscape).join(',')).join('\r\n');
}
