'use client';
import { useState } from 'react';
import { Clapperboard, MessageSquareQuote, Pencil, Plus, Trash2 } from 'lucide-react';
import { act, api, Badge, Check, confirmDo, Empty, Field, Group, LoadError, Loading, Modal, PageHead, SingleImage, Thumb, UploadButton, useFetch } from './ui';

const Shown = ({ on }: { on: boolean }) => (on ? <Badge tone="ok">In the shop</Badge> : <Badge>Hidden</Badge>);

/* ───────────── testimonials ───────────── */
interface T { id: string; name: string; location: string; productName: string; quote: string; rating: number; imageUrl: string | null; imagePublicId: string | null; isVerified: boolean; isActive: boolean; sortOrder: number }
const tBlank = { name: '', location: '', productName: '', quote: '', rating: 5, imageUrl: null as string | null, imagePublicId: null as string | null, isVerified: true, isActive: true, sortOrder: 0 };

export function Testimonials() {
  const { data, error, loading, reload } = useFetch<{ testimonials: T[] }>('/api/admin/testimonials');
  const [f, setF] = useState<(typeof tBlank & { id?: string }) | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f) return;
    setBusy(true);
    const { id, name, location, productName, quote, rating, imageUrl, imagePublicId, isVerified, isActive, sortOrder } = f;
    const body = { name, location, productName, quote, rating, imageUrl, imagePublicId, isVerified, isActive, sortOrder };
    if (await act(() => api(id ? `/api/admin/testimonials/${id}` : '/api/admin/testimonials', { method: id ? 'PUT' : 'POST', body }), 'Testimonial saved')) { setF(null); reload(); }
    setBusy(false);
  };
  const remove = async (t: T) => {
    if (!(await confirmDo({ title: `Delete ${t.name}’s testimonial?`, body: 'To take it off the shop for now, you can hide it instead.', yes: 'Delete', danger: true }))) return;
    if (await act(() => api(`/api/admin/testimonials/${t.id}`, { method: 'DELETE' }), 'Testimonial deleted')) reload();
  };
  return (
    <>
      <PageHead title="Testimonials" sub="What customers say, shown on the home page"><button type="button" className="adm-btn pri" onClick={() => setF({ ...tBlank })}><Plus size={17} /> Add testimonial</button></PageHead>
      <div className="adm-card flush">
        {error && <LoadError message={error} retry={reload} />}
        {!data ? loading && <Loading rows={4} /> : data.testimonials.length ? (
          <table className="adm-tbl cards">
            <thead><tr><th>Customer</th><th>What they said</th><th>Stars</th><th>Position</th><th>Status</th><th><span className="adm-sr">Actions</span></th></tr></thead>
            <tbody>
              {data.testimonials.map((t) => (
                <tr key={t.id}>
                  <td className="lead"><div className="adm-cell"><Thumb url={t.imageUrl} /><div><b>{t.name}</b><div className="adm-sub">{[t.location, t.productName].filter(Boolean).join(' · ')}</div></div></div></td>
                  <td className="lead" style={{ maxWidth: 380 }}>{t.quote.length > 110 ? `${t.quote.slice(0, 110)}…` : t.quote}</td>
                  <td data-l="Stars" style={{ whiteSpace: 'nowrap' }}>{t.rating} of 5</td><td data-l="Position">{t.sortOrder}</td><td data-l="Status"><Shown on={t.isActive} /></td>
                  <td><div className="acts"><button type="button" className="adm-btn sm" onClick={() => setF({ ...t })}><Pencil size={14} /> Edit</button><button type="button" className="adm-btn sm ico dng" aria-label={`Delete ${t.name}`} onClick={() => remove(t)}><Trash2 size={15} /></button></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty icon={MessageSquareQuote} title="No testimonials yet">Add kind words from a real customer.</Empty>}
      </div>
      {f && (
        <Modal title={f.id ? 'Edit testimonial' : 'Add testimonial'} onClose={() => setF(null)}>
          <form onSubmit={save}>
          <div className="adm-grid">
            <div className="adm-row">
              <Field label="Customer name"><input className="adm-in" required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={80} /></Field>
              <Field label="City" optional><input className="adm-in" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} maxLength={80} /></Field>
              <Field label="Bag they bought" optional><input className="adm-in" value={f.productName} onChange={(e) => setF({ ...f, productName: e.target.value })} maxLength={120} /></Field>
            </div>
            <Field label="What they said"><textarea className="adm-ta" required minLength={10} value={f.quote} onChange={(e) => setF({ ...f, quote: e.target.value })} maxLength={600} /></Field>
            <SingleImage label="Photo (optional)" folder="testimonials" url={f.imageUrl} onChange={(v) => setF({ ...f, imageUrl: v?.url ?? null, imagePublicId: v?.publicId ?? null })} />
            <div className="adm-row">
              <Field label="Stars"><select className="adm-sel" value={f.rating} onChange={(e) => setF({ ...f, rating: Number(e.target.value) })}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} stars</option>)}</select></Field>
              <Field label="Position" hint="Lower numbers come first."><input className="adm-in" inputMode="numeric" value={f.sortOrder} onChange={(e) => setF({ ...f, sortOrder: Number(e.target.value.replace(/\D/g, '')) })} /></Field>
            </div>
            <Check label="Show a “Verified” label" hint="Only for people who really bought from you." checked={f.isVerified} onChange={(v) => setF({ ...f, isVerified: v })} />
            <Check label="Show in the shop" checked={f.isActive} onChange={(v) => setF({ ...f, isActive: v })} />
          </div>
          <div className="adm-actions"><button type="button" className="adm-btn" onClick={() => setF(null)}>Go back</button><button className="adm-btn pri" disabled={busy}>{busy ? 'Saving…' : 'Save testimonial'}</button></div>
          </form>
        </Modal>
      )}
    </>
  );
}

/* ───────────── reels ───────────── */
interface R { id: string; title: string; handle: string; durationLabel: string; viewsLabel: string; posterUrl: string; posterPublicId: string | null; videoUrl: string | null; videoPublicId: string | null; linkUrl: string | null; productId: string | null; productName: string | null; isActive: boolean; sortOrder: number }
const rBlank = { title: '', handle: '', durationLabel: '', viewsLabel: '', posterUrl: '', posterPublicId: null as string | null, videoUrl: null as string | null, videoPublicId: null as string | null, linkUrl: '', productId: '', isActive: true, sortOrder: 0 };

export function Reels() {
  const { data, error, loading, reload } = useFetch<{ reels: R[] }>('/api/admin/reels');
  const products = useFetch<{ rows: { id: string; name: string }[] }>('/api/admin/products?perPage=100&sort=name').data?.rows ?? [];
  const [f, setF] = useState<(typeof rBlank & { id?: string }) | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f) return;
    setBusy(true);
    const { id, title, handle, durationLabel, viewsLabel, posterUrl, posterPublicId, videoUrl, videoPublicId, linkUrl, productId, isActive, sortOrder } = f;
    const body = { title, handle, durationLabel, viewsLabel, posterUrl, posterPublicId, videoUrl, videoPublicId, linkUrl: linkUrl || null, productId: productId || null, isActive, sortOrder };
    if (await act(() => api(id ? `/api/admin/reels/${id}` : '/api/admin/reels', { method: id ? 'PUT' : 'POST', body }), 'Reel saved')) { setF(null); reload(); }
    setBusy(false);
  };
  const remove = async (r: R) => {
    if (!(await confirmDo({ title: `Delete ${r.title}?`, body: 'Its video and cover photo are deleted too. To take it off the shop for now, you can hide it instead.', yes: 'Delete', danger: true }))) return;
    if (await act(() => api(`/api/admin/reels/${r.id}`, { method: 'DELETE' }), 'Reel deleted')) reload();
  };
  return (
    <>
      <PageHead title="Reels" sub="Short videos shown on the home page"><button type="button" className="adm-btn pri" onClick={() => setF({ ...rBlank })}><Plus size={17} /> Add reel</button></PageHead>
      <div className="adm-card flush">
        {error && <LoadError message={error} retry={reload} />}
        {!data ? loading && <Loading rows={4} /> : data.reels.length ? (
          <table className="adm-tbl cards">
            <thead><tr><th>Reel</th><th>Bag</th><th>Opens</th><th>Position</th><th>Status</th><th><span className="adm-sr">Actions</span></th></tr></thead>
            <tbody>
              {data.reels.map((r) => (
                <tr key={r.id}>
                  <td className="lead"><div className="adm-cell"><Thumb url={r.posterUrl} /><div><b>{r.title}</b><div className="adm-sub">{[r.handle, r.durationLabel, r.viewsLabel && `${r.viewsLabel} views`].filter(Boolean).join(' · ')}</div></div></div></td>
                  <td data-l="Bag">{r.productName ?? 'None'}</td>
                  <td data-l="Opens" style={{ whiteSpace: 'nowrap' }}>{r.videoUrl ? 'Uploaded video' : r.linkUrl ? 'Link' : 'Cover only'}</td>
                  <td data-l="Position">{r.sortOrder}</td><td data-l="Status"><Shown on={r.isActive} /></td>
                  <td><div className="acts"><button type="button" className="adm-btn sm" onClick={() => setF({ ...r, linkUrl: r.linkUrl ?? '', productId: r.productId ?? '' })}><Pencil size={14} /> Edit</button><button type="button" className="adm-btn sm ico dng" aria-label={`Delete ${r.title}`} onClick={() => remove(r)}><Trash2 size={15} /></button></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty icon={Clapperboard} title="No reels yet">Add a short video of a bag, or a link to an Instagram reel.</Empty>}
      </div>
      {f && (
        <Modal title={f.id ? 'Edit reel' : 'Add reel'} onClose={() => setF(null)}>
          <form onSubmit={save}>
          <div className="adm-grid">
            <Field label="Title"><input className="adm-in" required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={120} /></Field>
            <div className="adm-row">
              <Field label="Instagram name" optional><input className="adm-in" value={f.handle} onChange={(e) => setF({ ...f, handle: e.target.value })} placeholder="@pastelsdazzle" maxLength={60} /></Field>
              <Field label="Length" optional><input className="adm-in" value={f.durationLabel} onChange={(e) => setF({ ...f, durationLabel: e.target.value })} placeholder="0:18" maxLength={10} /></Field>
              <Field label="Views" optional><input className="adm-in" value={f.viewsLabel} onChange={(e) => setF({ ...f, viewsLabel: e.target.value })} placeholder="24.8K" maxLength={20} /></Field>
            </div>
            <SingleImage label="Cover photo (tall photos look best)" folder="reels" url={f.posterUrl} onChange={(v) => setF({ ...f, posterUrl: v?.url ?? '', posterPublicId: v?.publicId ?? null })} />
            <Group label="Video" hint="MP4, MOV or WebM, up to 30 MB. 15 to 25 seconds works best.">
              <div className="adm-up">
                {f.videoUrl ? <span>✓ Video uploaded</span> : <span style={{ color: 'var(--mute)' }}>No video</span>}
                <UploadButton folder="reels" kind="video" label={f.videoUrl ? 'Replace video' : 'Upload video'} onDone={([u]) => setF({ ...f, videoUrl: u.url, videoPublicId: u.publicId })} />
                {f.videoUrl && <button type="button" className="adm-btn" onClick={() => setF({ ...f, videoUrl: null, videoPublicId: null })}>Remove</button>}
              </div>
            </Group>
            <Field label="Link" optional hint="Used when there is no video, for example the reel on Instagram."><input className="adm-in" type="url" value={f.linkUrl} onChange={(e) => setF({ ...f, linkUrl: e.target.value })} placeholder="https://www.instagram.com/reel/…" /></Field>
            <div className="adm-row">
              <Field label="Bag in this reel"><select className="adm-sel" value={f.productId} onChange={(e) => setF({ ...f, productId: e.target.value })}><option value="">None</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
              <Field label="Position" hint="Lower numbers come first."><input className="adm-in" inputMode="numeric" value={f.sortOrder} onChange={(e) => setF({ ...f, sortOrder: Number(e.target.value.replace(/\D/g, '')) })} /></Field>
            </div>
            <Check label="Show in the shop" checked={f.isActive} onChange={(v) => setF({ ...f, isActive: v })} />
          </div>
          <div className="adm-actions"><button type="button" className="adm-btn" onClick={() => setF(null)}>Go back</button><button className="adm-btn pri" disabled={busy}>{busy ? 'Saving…' : 'Save reel'}</button></div>
          </form>
        </Modal>
      )}
    </>
  );
}
