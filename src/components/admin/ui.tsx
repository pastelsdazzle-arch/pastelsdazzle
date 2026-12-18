'use client';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { formatPrice } from '@/lib/format';

export class ApiFail extends Error {
  constructor(message: string, public status: number, public details?: unknown) {
    super(message);
  }
}

/** JSON fetch helper for the admin API. Redirects to the login page on 401. */
export async function api<T = unknown>(url: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(url, {
    method: opts.method ?? 'GET',
    headers: opts.body !== undefined ? { 'content-type': 'application/json' } : undefined,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    credentials: 'same-origin',
  });
  if (res.status === 401 && !url.includes('/auth/login')) {
    window.location.href = '/admin/login';
    throw new ApiFail('Session expired', 401);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = (data as { error?: { message?: string; details?: unknown } }).error;
    const detail = Array.isArray(e?.details) ? ` (${(e!.details as { path: string; message: string }[]).map((d) => `${d.path}: ${d.message}`).join('; ')})` : '';
    throw new ApiFail((e?.message ?? 'Request failed') + detail, res.status, e?.details);
  }
  return data as T;
}

export function useFetch<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!!url);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!url) return;
    let live = true;
    setLoading(true);
    api<T>(url)
      .then((d) => live && (setData(d), setError('')))
      .catch((e: Error) => live && setError(e.message))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [url, tick]);
  return { data, error, loading, reload: useCallback(() => setTick((t) => t + 1), []) };
}

/* ───────────── toasts ───────────── */
export function toast(message: string, kind: 'ok' | 'err' = 'ok') {
  window.dispatchEvent(new CustomEvent('adm-toast', { detail: { message, kind } }));
}
export function ToastHost() {
  const [t, setT] = useState<{ message: string; kind: string } | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const h = (e: Event) => {
      setT((e as CustomEvent).detail);
      clearTimeout(timer);
      timer = setTimeout(() => setT(null), 4500);
    };
    window.addEventListener('adm-toast', h);
    return () => window.removeEventListener('adm-toast', h);
  }, []);
  return t ? <div className={`adm-toast ${t.kind === 'err' ? 'err' : ''}`} role="status">{t.message}</div> : null;
}

/** Runs an async action, toasting success / failure. Returns true on success. */
export async function act(fn: () => Promise<unknown>, okMsg?: string) {
  try {
    await fn();
    if (okMsg) toast(okMsg);
    return true;
  } catch (e) {
    toast((e as Error).message, 'err');
    return false;
  }
}

/* ───────────── formatting ───────────── */
export const money = (paise: number) => formatPrice(paise);
export const toPaise = (rupees: string | number) => Math.round(Number(rupees || 0) * 100);
export const toRupees = (paise: number) => String(paise / 100);
export const fmtDate = (d: string | Date | null | undefined, time = true) =>
  d
    ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', ...(time ? { hour: '2-digit', minute: '2-digit' } : {}), timeZone: 'Asia/Kolkata' })
    : '—';
export const orderNo = (n: number) => `PD-${n}`;
/** yyyy-MM-ddTHH:mm in local time for <input type=datetime-local> */
export const toLocalInput = (d: string | Date | null | undefined) => {
  if (!d) return '';
  const x = new Date(d);
  return new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
export const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);

/** Cloudinary thumbnail (keeps bandwidth tiny in the admin lists). */
export function thumb(url: string | null | undefined, w = 120) {
  if (!url) return '';
  const m = '/image/upload/';
  const i = url.indexOf(m);
  if (!url.startsWith('https://res.cloudinary.com/') || i < 0) return url;
  return `${url.slice(0, i + m.length)}f_auto,q_auto,c_fill,w_${w},h_${w}/${url.slice(i + m.length)}`;
}

/* ───────────── small components ───────────── */
const TONE: Record<string, string> = {
  active: 'b-ok', paid: 'b-ok', delivered: 'b-ok', confirmed: 'b-info', processing: 'b-info', shipped: 'b-info',
  pending: 'b-warn', draft: 'b-warn', refunded: 'b-warn', failed: 'b-bad', cancelled: 'b-bad', archived: '', expired: 'b-bad', inactive: '',
};
export const Badge = ({ v, label }: { v: string; label?: string }) => <span className={`adm-badge ${TONE[v] ?? ''}`}>{label ?? v}</span>;

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="adm-f">
      <label>{label}</label>
      {children}
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {label}
    </label>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="adm-modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="adm-modal" role="dialog" aria-modal="true" aria-label={title} style={wide ? { maxWidth: 860 } : undefined}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function Pager({ page, pages, total, onPage }: { page: number; pages: number; total: number; onPage: (p: number) => void }) {
  return (
    <div className="adm-pg">
      <span>{total} total</span>
      <button className="adm-btn sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Prev</button>
      <span>{page} / {pages}</span>
      <button className="adm-btn sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </div>
  );
}

export function useDebounced<T>(v: T, ms = 350) {
  const [x, setX] = useState(v);
  useEffect(() => {
    const t = setTimeout(() => setX(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return x;
}

export const qs = (o: Record<string, string | number | undefined | null>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  return p.toString();
};

export async function confirmDo(msg: string) {
  return window.confirm(msg);
}

/* ───────────── Cloudinary direct upload ───────────── */
export interface Uploaded {
  url: string;
  publicId: string;
  width?: number;
  height?: number;
}

export async function uploadToCloudinary(file: File, folder: string, kind: 'image' | 'video' = 'image'): Promise<Uploaded> {
  const sig = await api<{
    apiKey: string; uploadUrl: string; maxBytes: number; signature: string; params: Record<string, string | number>;
  }>('/api/admin/uploads/sign', { method: 'POST', body: { folder, kind } });
  if (file.size > sig.maxBytes) throw new Error(`File is too large (max ${Math.round(sig.maxBytes / 1048576)} MB)`);
  if (kind === 'image' && !file.type.startsWith('image/')) throw new Error('Please choose an image file');
  if (kind === 'video' && !file.type.startsWith('video/')) throw new Error('Please choose a video file');
  const fd = new FormData();
  Object.entries(sig.params).forEach(([k, v]) => fd.append(k, String(v)));
  fd.append('api_key', sig.apiKey);
  fd.append('signature', sig.signature);
  fd.append('file', file);
  const res = await fetch(sig.uploadUrl, { method: 'POST', body: fd });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message ?? 'Upload failed');
  return { url: data.secure_url, publicId: data.public_id, width: data.width, height: data.height };
}

export function UploadButton({
  folder, kind = 'image', multiple, label, onDone,
}: {
  folder: string; kind?: 'image' | 'video'; multiple?: boolean; label?: string; onDone: (u: Uploaded[]) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <input
        ref={ref}
        type="file"
        hidden
        multiple={multiple}
        accept={kind === 'video' ? 'video/mp4,video/quicktime,video/webm' : 'image/jpeg,image/png,image/webp,image/avif'}
        onChange={async (e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = '';
          if (!files.length) return;
          setBusy(true);
          const out: Uploaded[] = [];
          for (const f of files) {
            try {
              out.push(await uploadToCloudinary(f, folder, kind));
            } catch (err) {
              toast((err as Error).message, 'err');
            }
          }
          setBusy(false);
          if (out.length) onDone(out);
        }}
      />
      <button type="button" className="adm-btn" disabled={busy} onClick={() => ref.current?.click()}>
        {busy ? 'Uploading…' : (label ?? (kind === 'video' ? 'Upload video' : 'Upload image'))}
      </button>
    </>
  );
}

export function SingleImage({
  folder, url, onChange, label = 'Image',
}: {
  folder: string; url: string | null | undefined; onChange: (v: { url: string; publicId: string | null } | null) => void; label?: string;
}) {
  return (
    <Field label={label}>
      <div className="adm-up">
        {url ? <img className="pv" src={thumb(url, 200)} alt="" /> : <div className="pv" />}
        <UploadButton folder={folder} onDone={([u]) => onChange({ url: u.url, publicId: u.publicId })} label={url ? 'Replace' : 'Upload'} />
        {url && <button type="button" className="adm-btn" onClick={() => onChange(null)}>Remove</button>}
      </div>
    </Field>
  );
}

export function PageHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="adm-h">
      <h1>{title}</h1>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{children}</div>
    </div>
  );
}
