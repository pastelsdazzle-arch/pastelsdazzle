'use client';
import Link from 'next/link';
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, CheckCircle2, ImageIcon, Search, TriangleAlert, Upload, X, type LucideIcon } from 'lucide-react';
import { formatPrice } from '@/lib/format';

export class ApiFail extends Error {
  constructor(message: string, public status: number, public details?: unknown) {
    super(message);
  }
}

const FIELD_NAMES: Record<string, string> = {
  compareAtPrice: 'Original price', categoryId: 'Category', sku: 'Product code', colorName: 'Colour name', colorHex: 'Colour', slug: 'Web address',
  posterUrl: 'Cover image', linkUrl: 'Link', trackingUrl: 'Tracking link', newPassword: 'New password', currentPassword: 'Current password',
};
const fieldName = (path: string) => {
  const last = String(path).split('.').filter((x) => !/^\d+$/.test(x)).pop() ?? '';
  const words = FIELD_NAMES[last] ?? last.replace(/([A-Z])/g, ' $1').toLowerCase();
  return words ? words[0]!.toUpperCase() + words.slice(1) : 'Form';
};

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
    const list = Array.isArray(e?.details) ? (e.details as { path: string; message: string }[]) : [];
    // "Price: must be a number" reads better than "Invalid input (price: …)".
    const message = list.length ? list.map((d) => `${fieldName(d.path)}: ${d.message}`).join('. ') : (e?.message ?? 'Something went wrong. Please try again.');
    throw new ApiFail(message, res.status, e?.details);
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
  if (!t) return null;
  const bad = t.kind === 'err';
  return (
    <div className={`adm-toast ${bad ? 'err' : ''}`} role={bad ? 'alert' : 'status'}>
      {bad ? <TriangleAlert size={18} /> : <CheckCircle2 size={18} />} <span>{t.message}</span>
    </div>
  );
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
/** What each stored status is called on screen, and its colour. */
const ORDER: Record<string, [string, string]> = {
  pending: ['Awaiting payment', 'b-warn'], confirmed: ['New, to pack', 'b-info'], processing: ['Packing', 'b-info'],
  shipped: ['Shipped', 'b-info'], delivered: ['Delivered', 'b-ok'], cancelled: ['Cancelled', 'b-bad'],
};
const PAY: Record<string, [string, string]> = { pending: ['Not paid', 'b-warn'], paid: ['Paid', 'b-ok'], failed: ['Payment failed', 'b-bad'], refunded: ['Refunded', ''] };
const TONE = { ok: 'b-ok', warn: 'b-warn', bad: 'b-bad', info: 'b-info', none: '' } as const;

export const Badge = ({ tone = 'none', children }: { tone?: keyof typeof TONE; children: ReactNode }) => <span className={`adm-badge ${TONE[tone]}`}>{children}</span>;
export const OrderBadge = ({ status }: { status: string }) => <span className={`adm-badge ${ORDER[status]?.[1] ?? ''}`}>{ORDER[status]?.[0] ?? status}</span>;
export const PayBadge = ({ status }: { status: string }) => <span className={`adm-badge ${PAY[status]?.[1] ?? ''}`}>{PAY[status]?.[0] ?? status}</span>;
export const orderStatusName = (s: string | null) => (s ? (ORDER[s]?.[0] ?? s) : '');

export function Field({ label, hint, optional, children }: { label: string; hint?: ReactNode; optional?: boolean; children: ReactNode }) {
  return (
    <div className="adm-f">
      <label>
        <span style={{ display: 'block', marginBottom: 6 }}>
          {label} {optional && <i>(optional)</i>}
        </span>
        <span style={{ display: 'block', fontWeight: 400, fontSize: 14 }}>{children}</span>
      </label>
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

/** Same look as Field, for controls that are not a single input (uploads, groups). */
export function Group({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="adm-f">
      <span className="lab">{label}</span>
      {children}
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

export const Rupees = ({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) => (
  <span className="adm-pre" style={{ display: 'block' }}>
    <span aria-hidden="true">₹</span>
    <input className="adm-in" inputMode="decimal" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value.replace(/[^\d.]/g, ''))} />
  </span>
);

export function Check({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="adm-switch">
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="tr" aria-hidden="true" />
      <span>
        <b>{label}</b>
        {hint && <span className="adm-sub">{hint}</span>}
      </span>
    </label>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="adm-search">
      <Search size={17} />
      <input className="adm-in" type="search" placeholder={placeholder} aria-label={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function Empty({ icon: Icon, title, children, small }: { icon?: LucideIcon; title: string; children?: ReactNode; small?: boolean }) {
  return (
    <div className={`adm-empty ${small ? 'sm' : ''}`}>
      {Icon && <span className="i"><Icon size={21} /></span>}
      <b>{title}</b>
      {children}
    </div>
  );
}

/** Grey placeholders while something loads. */
export const Loading = ({ rows = 6 }: { rows?: number }) => (
  <div role="status" style={{ display: 'grid', gap: 14, padding: 20 }}>
    <span className="adm-sr">Loading</span>
    {Array.from({ length: rows }, (_, i) => <span key={i} className="adm-sk" style={{ height: 22, width: `${96 - (i % 3) * 14}%` }} />)}
  </div>
);

export const LoadError = ({ message, retry }: { message: string; retry?: () => void }) => (
  <div className="adm-err" role="alert">
    <TriangleAlert size={18} /> <span>{message}</span>
    {retry && <button type="button" className="adm-btn sm" onClick={retry}>Try again</button>}
  </div>
);

export const Thumb = ({ url }: { url: string | null | undefined }) =>
  url ? <img className="adm-thumb" src={thumb(url, 96)} alt="" loading="lazy" /> : <span className="adm-thumb none"><ImageIcon size={18} /></span>;

export function Modal({ title, onClose, children, small }: { title: string; onClose: () => void; children: ReactNode; small?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  const id = useId();
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const items = () => [...(box.current?.querySelectorAll<HTMLElement>('button, a[href], input:not([hidden]), select, textarea') ?? [])].filter((x) => !x.hasAttribute('disabled') && x.offsetParent);
    (box.current?.querySelector<HTMLElement>('.mb input:not([hidden]), .mb select, .mb textarea') ?? items()[0])?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
      if (e.key !== 'Tab') return;
      const all = items();
      const edge = e.shiftKey ? all[0] : all[all.length - 1];
      if (document.activeElement === edge) {
        e.preventDefault();
        (e.shiftKey ? all[all.length - 1] : all[0])?.focus();
      }
    };
    window.addEventListener('keydown', k);
    return () => {
      window.removeEventListener('keydown', k);
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, []);
  return (
    <div className="adm-modal-bg">
      <div ref={box} className={`adm-modal ${small ? 'small' : ''}`} role="dialog" aria-modal="true" aria-labelledby={id}>
        <div className="mh">
          <h2 id={id}>{title}</h2>
          <button type="button" className="adm-btn sm ico" aria-label="Close" onClick={onClose}><X size={17} /></button>
        </div>
        <div className="mb">{children}</div>
      </div>
    </div>
  );
}

/* ───────────── "are you sure?" ───────────── */
export interface Ask {
  title: string;
  body?: string;
  yes: string;
  danger?: boolean;
}
type Pending = Ask & { done: (v: boolean) => void };

/** Asks before something that cannot easily be undone. Resolves to true when the person agrees. */
export const confirmDo = (ask: Ask) =>
  new Promise<boolean>((done) => window.dispatchEvent(new CustomEvent<Pending>('adm-confirm', { detail: { ...ask, done } })));

export function ConfirmHost() {
  const [p, setP] = useState<Pending | null>(null);
  useEffect(() => {
    const h = (e: Event) => setP((e as CustomEvent<Pending>).detail);
    window.addEventListener('adm-confirm', h);
    return () => window.removeEventListener('adm-confirm', h);
  }, []);
  if (!p) return null;
  const answer = (v: boolean) => {
    p.done(v);
    setP(null);
  };
  return (
    <Modal small title={p.title} onClose={() => answer(false)}>
      {p.body && <p>{p.body}</p>}
      <div className="adm-actions">
        <button type="button" className="adm-btn" onClick={() => answer(false)}>Go back</button>
        <button type="button" className={`adm-btn pri ${p.danger ? 'dng' : ''}`} onClick={() => answer(true)}>{p.yes}</button>
      </div>
    </Modal>
  );
}

export function Pager({ page, pages, total, noun, onPage }: { page: number; pages: number; total: number; noun: string; onPage: (p: number) => void }) {
  if (!total) return null;
  return (
    <div className="adm-pg">
      <span>{total} {total === 1 ? noun : noun === 'category' ? 'categories' : `${noun}s`}</span>
      {pages > 1 && (
        <>
          <button type="button" className="adm-btn sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
          <span>Page {page} of {pages}</span>
          <button type="button" className="adm-btn sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
        </>
      )}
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
        <Upload size={16} /> {busy ? 'Uploading…' : (label ?? (kind === 'video' ? 'Upload video' : 'Upload image'))}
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
    <Group label={label}>
      <div className="adm-up">
        {url ? <img className="pv" src={thumb(url, 200)} alt="" /> : <div className="pv"><ImageIcon size={22} /></div>}
        <UploadButton folder={folder} onDone={([u]) => onChange({ url: u.url, publicId: u.publicId })} label={url ? 'Change photo' : 'Upload photo'} />
        {url && <button type="button" className="adm-btn" onClick={() => onChange(null)}>Remove</button>}
      </div>
    </Group>
  );
}

export function PageHead({ title, sub, back, children }: { title: ReactNode; sub?: ReactNode; back?: { href: string; label: string }; children?: ReactNode }) {
  return (
    <div className="adm-h">
      <div>
        {back && <Link className="adm-back" href={back.href}><ArrowLeft size={15} /> {back.label}</Link>}
        <h1>{title}</h1>
        {sub && <div className="sub">{sub}</div>}
      </div>
      {children && <div className="acts">{children}</div>}
    </div>
  );
}
