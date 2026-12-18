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

export function isUniqueViolation(err: unknown, constraint?: string): boolean {
  const e = err as { code?: string; constraint?: string; cause?: { code?: string; constraint?: string } };
  const code = e?.code ?? e?.cause?.code;
  const c = e?.constraint ?? e?.cause?.constraint;
  return code === '23505' && (!constraint || c === constraint);
}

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
