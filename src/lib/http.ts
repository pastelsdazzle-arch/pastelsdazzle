import { ZodError, type ZodType } from 'zod';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code = 'error',
    public details?: unknown,
    public headers?: Record<string, string>
  ) {
    super(message);
  }
}

export const badRequest = (m: string, details?: unknown) => new ApiError(400, m, 'bad_request', details);
export const unauthorized = (m = 'Authentication required') => new ApiError(401, m, 'unauthorized');
export const forbidden = (m = 'Forbidden') => new ApiError(403, m, 'forbidden');
export const notFound = (m = 'Not found') => new ApiError(404, m, 'not_found');
export const conflict = (m: string, details?: unknown) => new ApiError(409, m, 'conflict', details);

export function json(data: unknown, init: ResponseInit & { cache?: string } = {}) {
  const headers = new Headers(init.headers);
  headers.set('content-type', 'application/json; charset=utf-8');
  if (!headers.has('cache-control')) headers.set('cache-control', init.cache ?? 'no-store');
  return new Response(JSON.stringify(data), { ...init, headers });
}

export function errorResponse(err: unknown) {
  if (err instanceof ApiError) {
    return json(
      { error: { code: err.code, message: err.message, details: err.details } },
      { status: err.status, headers: err.headers }
    );
  }
  if (err instanceof ZodError) {
    return json(
      {
        error: {
          code: 'validation_error',
          message: 'Invalid input',
          details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        },
      },
      { status: 422 }
    );
  }
  // Never leak internals to the client.
  console.error('[api] unhandled error', err);
  return json({ error: { code: 'internal_error', message: 'Something went wrong' } }, { status: 500 });
}

const DEFAULT_MAX_BODY = 64 * 1024;

/** Reads + validates a JSON body with a hard size cap (protects function time/memory). */
export async function readJson<T>(req: Request, schema: ZodType<T>, maxBytes = DEFAULT_MAX_BODY): Promise<T> {
  const declared = Number(req.headers.get('content-length') ?? 0);
  if (declared > maxBytes) throw new ApiError(413, 'Request body too large', 'payload_too_large');
  const text = await req.text();
  if (text.length > maxBytes) throw new ApiError(413, 'Request body too large', 'payload_too_large');
  let raw: unknown;
  try {
    raw = text ? JSON.parse(text) : {};
  } catch {
    throw badRequest('Body must be valid JSON');
  }
  return schema.parse(raw);
}

export function parseQuery<T>(req: Request, schema: ZodType<T>): T {
  const url = new URL(req.url);
  const obj: Record<string, string> = {};
  url.searchParams.forEach((v, k) => {
    obj[k] = v;
  });
  return schema.parse(obj);
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Route param guard: malformed ids are a 404, never a database error. */
export function parseId(id: string): string {
  if (!UUID_RE.test(id)) throw notFound();
  return id.toLowerCase();
}
