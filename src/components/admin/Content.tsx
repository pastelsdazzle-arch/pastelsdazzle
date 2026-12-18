'use client';
import { useState } from 'react';
import { act, api, Badge, Check, confirmDo, Field, Modal, PageHead, SingleImage, thumb, UploadButton, useFetch } from './ui';

/* ───────────── testimonials ───────────── */
interface T { id: string; name: string; location: string; productName: string; quote: string; rating: number; imageUrl: string | null; imagePublicId: string | null; isVerified: boolean; isActive: boolean; sortOrder: number }
const tBlank = { name: '', location: '', productName: '', quote: '', rating: 5, imageUrl: null as string | null, imagePublicId: null as string | null, isVerified: true, isActive: true, sortOrder: 0 };

export function Testimonials() {
  const { data, error, reload } = useFetch<{ testimonials: T[] }>('/api/admin/testimonials');
  const [f, setF] = useState<(typeof tBlank & { id?: string }) | null>(null);
  const save = async () => {
    if (!f) return;
    const { id, name, location, productName, quote, rating, imageUrl, imagePublicId, isVerified, isActive, sortOrder } = f;
    const body = { name, location, productName, quote, rating, imageUrl, imagePublicId, isVerified, isActive, sortOrder };
    if (await act(() => api(id ? `/api/admin/testimonials/${id}` : '/api/admin/testimonials', { method: id ? 'PUT' : 'POST', body }), 'Testimonial saved')) { setF(null); reload(); }
  };
  return (
    <>
      <PageHead title="Client testimonials"><button className="adm-btn pri" onClick={() => setF({ ...tBlank })}>+ Add testimonial</button></PageHead>
      <div className="adm-card adm-scroll">
        {error && <div className="adm-err">{error}</div>}
        <table className="adm-tbl"><thead><tr><th></th><th>Client</th><th>Quote</th><th>Rating</th><th>Order</th><th>Status</th><th></th></tr></thead><tbody>
          {data?.testimonials.map((t) => (
            <tr key={t.id}>
              <td>{t.imageUrl && <img className="adm-thumb" src={thumb(t.imageUrl, 96)} alt="" loading="lazy" />}</td>
              <td>{t.name}<div style={{ color: 'var(--mute)', fontSize: 12 }}>{t.location} {t.productName && `· ${t.productName}`}</div></td>
              <td style={{ maxWidth: 360 }}>{t.quote.length > 110 ? `${t.quote.slice(0, 110)}…` : t.quote}</td>
              <td>{'★'.repeat(t.rating)}</td><td>{t.sortOrder}</td><td><Badge v={t.isActive ? 'active' : 'inactive'} label={t.isActive ? 'visible' : 'hidden'} /></td>
              <td style={{ whiteSpace: 'nowrap' }}>
                <button className="adm-btn sm" onClick={() => setF({ ...t })}>Edit</button>{' '}
                <button className="adm-btn sm dng" onClick={async () => { if (await confirmDo(`Delete ${t.name}'s testimonial?`) && (await act(() => api(`/api/admin/testimonials/${t.id}`, { method: 'DELETE' }), 'Deleted'))) reload(); }}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody></table>
        {data && !data.testimonials.length && <div className="adm-empty">No testimonials yet</div>}
      </div>
      {f && (
        <Modal title={f.id ? 'Edit testimonial' : 'New testimonial'} onClose={() => setF(null)}>
          <div className="adm-grid">
            <div className="adm-row">
              <Field label="Client name"><input className="adm-in" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={80} /></Field>
              <Field label="City"><input className="adm-in" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} maxLength={80} /></Field>
              <Field label="Bag purchased"><input className="adm-in" value={f.productName} onChange={(e) => setF({ ...f, productName: e.target.value })} maxLength={120} /></Field>
            </div>
            <Field label="Quote"><textarea className="adm-ta" value={f.quote} onChange={(e) => setF({ ...f, quote: e.target.value })} maxLength={600} /></Field>
            <SingleImage label="Photo (optional)" folder="testimonials" url={f.imageUrl} onChange={(v) => setF({ ...f, imageUrl: v?.url ?? null, imagePublicId: v?.publicId ?? null })} />
            <div className="adm-row">
              <Field label="Rating"><select className="adm-sel" value={f.rating} onChange={(e) => setF({ ...f, rating: Number(e.target.value) })}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} stars</option>)}</select></Field>
              <Field label="Sort order"><input className="adm-in" inputMode="numeric" value={f.sortOrder} onChange={(e) => setF({ ...f, sortOrder: Number(e.target.value.replace(/\D/g, '')) })} /></Field>
            </div>
            <Check label="Show “Verified” badge" checked={f.isVerified} onChange={(v) => setF({ ...f, isVerified: v })} />
            <Check label="Visible on the storefront" checked={f.isActive} onChange={(v) => setF({ ...f, isActive: v })} />
          </div>
          <div className="adm-actions"><button className="adm-btn" onClick={() => setF(null)}>Cancel</button><button className="adm-btn pri" onClick={save}>Save</button></div>
        </Modal>
      )}
    </>
  );
}

/* ───────────── reels ───────────── */
interface R { id: string; title: string; handle: string; durationLabel: string; viewsLabel: string; posterUrl: string; posterPublicId: string | null; videoUrl: string | null; videoPublicId: string | null; linkUrl: string | null; productId: string | null; productName: string | null; isActive: boolean; sortOrder: number }
const rBlank = { title: '', handle: '', durationLabel: '', viewsLabel: '', posterUrl: '', posterPublicId: null as string | null, videoUrl: null as string | null, videoPublicId: null as string | null, linkUrl: '', productId: '', isActive: true, sortOrder: 0 };

export function Reels() {
  const { data, error, reload } = useFetch<{ reels: R[] }>('/api/admin/reels');
  const products = useFetch<{ rows: { id: string; name: string }[] }>('/api/admin/products?perPage=100&sort=name').data?.rows ?? [];
  const [f, setF] = useState<(typeof rBlank & { id?: string }) | null>(null);
  const save = async () => {
    if (!f) return;
    const { id, title, handle, durationLabel, viewsLabel, posterUrl, posterPublicId, videoUrl, videoPublicId, linkUrl, productId, isActive, sortOrder } = f;
    const body = { title, handle, durationLabel, viewsLabel, posterUrl, posterPublicId, videoUrl, videoPublicId, linkUrl: linkUrl || null, productId: productId || null, isActive, sortOrder };
    if (await act(() => api(id ? `/api/admin/reels/${id}` : '/api/admin/reels', { method: id ? 'PUT' : 'POST', body }), 'Reel saved')) { setF(null); reload(); }
  };
  return (
    <>
      <PageHead title="Reels"><button className="adm-btn pri" onClick={() => setF({ ...rBlank })}>+ Add reel</button></PageHead>
      <p style={{ color: 'var(--mute)', marginTop: -8 }}>Upload a short vertical clip (MP4/MOV/WebM, up to 30 MB, ~15–25 s). It is stored at 720p to keep Cloudinary bandwidth low. Or add a cover image with an Instagram link instead.</p>
      <div className="adm-card adm-scroll">
        {error && <div className="adm-err">{error}</div>}
        <table className="adm-tbl"><thead><tr><th></th><th>Title</th><th>Linked bag</th><th>Source</th><th>Order</th><th>Status</th><th></th></tr></thead><tbody>
          {data?.reels.map((r) => (
            <tr key={r.id}>
              <td><img className="adm-thumb" src={thumb(r.posterUrl, 96)} alt="" loading="lazy" /></td>
              <td>{r.title}<div style={{ color: 'var(--mute)', fontSize: 12 }}>{r.handle} {r.durationLabel && `· ${r.durationLabel}`} {r.viewsLabel && `· ${r.viewsLabel} views`}</div></td>
              <td>{r.productName ?? '—'}</td>
              <td>{r.videoUrl ? 'Uploaded video' : r.linkUrl ? 'External link' : 'Cover only'}</td>
              <td>{r.sortOrder}</td><td><Badge v={r.isActive ? 'active' : 'inactive'} label={r.isActive ? 'visible' : 'hidden'} /></td>
              <td style={{ whiteSpace: 'nowrap' }}>
                <button className="adm-btn sm" onClick={() => setF({ ...r, linkUrl: r.linkUrl ?? '', productId: r.productId ?? '' })}>Edit</button>{' '}
                <button className="adm-btn sm dng" onClick={async () => { if (await confirmDo(`Delete reel "${r.title}"? Its media is removed from Cloudinary.`) && (await act(() => api(`/api/admin/reels/${r.id}`, { method: 'DELETE' }), 'Deleted'))) reload(); }}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody></table>
        {data && !data.reels.length && <div className="adm-empty">No reels yet</div>}
      </div>
      {f && (
        <Modal title={f.id ? 'Edit reel' : 'New reel'} onClose={() => setF(null)}>
          <div className="adm-grid">
            <Field label="Title"><input className="adm-in" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={120} /></Field>
            <div className="adm-row">
              <Field label="Handle"><input className="adm-in" value={f.handle} onChange={(e) => setF({ ...f, handle: e.target.value })} placeholder="@pastelsdazzle" maxLength={60} /></Field>
              <Field label="Duration label"><input className="adm-in" value={f.durationLabel} onChange={(e) => setF({ ...f, durationLabel: e.target.value })} placeholder="0:18" maxLength={10} /></Field>
              <Field label="Views label"><input className="adm-in" value={f.viewsLabel} onChange={(e) => setF({ ...f, viewsLabel: e.target.value })} placeholder="24.8K" maxLength={20} /></Field>
            </div>
            <SingleImage label="Cover image (9:16 works best)" folder="reels" url={f.posterUrl} onChange={(v) => setF({ ...f, posterUrl: v?.url ?? '', posterPublicId: v?.publicId ?? null })} />
            <Field label="Video">
              <div className="adm-up">
                {f.videoUrl ? <span>✓ Video uploaded</span> : <span style={{ color: 'var(--mute)' }}>No video</span>}
                <UploadButton folder="reels" kind="video" label={f.videoUrl ? 'Replace video' : 'Upload video'} onDone={([u]) => setF({ ...f, videoUrl: u.url, videoPublicId: u.publicId })} />
                {f.videoUrl && <button type="button" className="adm-btn" onClick={() => setF({ ...f, videoUrl: null, videoPublicId: null })}>Remove</button>}
              </div>
            </Field>
            <Field label="External link (optional)" hint="Opened when there is no uploaded video, e.g. the Instagram reel. https only."><input className="adm-in" value={f.linkUrl} onChange={(e) => setF({ ...f, linkUrl: e.target.value })} placeholder="https://www.instagram.com/reel/…" /></Field>
            <div className="adm-row">
              <Field label="Linked bag"><select className="adm-sel" value={f.productId} onChange={(e) => setF({ ...f, productId: e.target.value })}><option value="">— none —</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
              <Field label="Sort order"><input className="adm-in" inputMode="numeric" value={f.sortOrder} onChange={(e) => setF({ ...f, sortOrder: Number(e.target.value.replace(/\D/g, '')) })} /></Field>
            </div>
            <Check label="Visible on the storefront" checked={f.isActive} onChange={(v) => setF({ ...f, isActive: v })} />
          </div>
          <div className="adm-actions"><button className="adm-btn" onClick={() => setF(null)}>Cancel</button><button className="adm-btn pri" onClick={save}>Save</button></div>
        </Modal>
      )}
    </>
  );
}
