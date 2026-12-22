'use client';
import Link from 'next/link';
import { useState } from 'react';
import { act, api, Badge, Check, confirmDo, Field, money, PageHead, Pager, qs, thumb, toPaise, toRupees, UploadButton, useDebounced, useFetch, type Uploaded } from './ui';

interface Row { id: string; name: string; slug: string; price: number; status: string; featured: boolean; categoryName: string | null; stock: number; variantCount: number; image: string | null }
interface Cat { id: string; name: string }

export function ProductsList() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [categoryId, setCat] = useState('');
  const [stock, setStock] = useState('');
  const [sel, setSel] = useState<string[]>([]);
  const dq = useDebounced(q);
  const { data, error, loading, reload } = useFetch<{ rows: Row[]; total: number; pages: number }>(`/api/admin/products?${qs({ q: dq, status, categoryId, stock, page, perPage: 20 })}`);
  const cats = useFetch<{ categories: Cat[] }>('/api/admin/categories').data?.categories ?? [];
  const bulk = async (action: string) => {
    if (action === 'delete' && !(await confirmDo(`Delete ${sel.length} product(s)? Products with orders are archived instead.`))) return;
    if (await act(() => api('/api/admin/products/bulk', { method: 'POST', body: { ids: sel, action } }), 'Done')) { setSel([]); reload(); }
  };
  const f = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement>) => { set(e.target.value); setPage(1); };
  return (
    <>
      <PageHead title="Products"><Link className="adm-btn pri" href="/admin/products/new">+ New product</Link></PageHead>
      <div className="adm-bar">
        <input className="adm-in" placeholder="Search name / slug / SKU" value={q} onChange={f(setQ)} />
        <select className="adm-sel" value={status} onChange={f(setStatus)}><option value="">All statuses</option><option>active</option><option>draft</option><option>archived</option></select>
        <select className="adm-sel" value={categoryId} onChange={f(setCat)}><option value="">All categories</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select className="adm-sel" value={stock} onChange={f(setStock)}><option value="">Any stock</option><option value="low">Low stock</option><option value="out">Out of stock</option></select>
        {sel.length > 0 && <>
          <span>{sel.length} selected</span>
          <button className="adm-btn sm" onClick={() => bulk('activate')}>Activate</button>
          <button className="adm-btn sm" onClick={() => bulk('draft')}>Draft</button>
          <button className="adm-btn sm" onClick={() => bulk('archive')}>Archive</button>
          <button className="adm-btn sm dng" onClick={() => bulk('delete')}>Delete</button>
        </>}
      </div>
      <div className="adm-card adm-scroll">
        {error && <div className="adm-err">{error}</div>}
        <table className="adm-tbl"><thead><tr><th><input type="checkbox" aria-label="Select all" checked={!!data?.rows.length && sel.length === data.rows.length} onChange={(e) => setSel(e.target.checked ? data!.rows.map((r) => r.id) : [])} /></th><th></th><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th></tr></thead><tbody>
          {data?.rows.map((p) => (
            <tr key={p.id}>
              <td><input type="checkbox" aria-label={`Select ${p.name}`} checked={sel.includes(p.id)} onChange={(e) => setSel(e.target.checked ? [...sel, p.id] : sel.filter((x) => x !== p.id))} /></td>
              <td>{p.image && <img className="adm-thumb" src={thumb(p.image, 96)} alt="" loading="lazy" />}</td>
              <td><Link href={`/admin/products/${p.id}`}>{p.name}</Link> {p.featured && '★'}<div style={{ color: 'var(--mute)', fontSize: 12 }}>{p.variantCount} variant(s)</div></td>
              <td>{p.categoryName ?? '—'}</td><td>{money(p.price)}</td>
              <td>{p.stock === 0 ? <Badge v="failed" label="out" /> : p.stock}</td><td><Badge v={p.status} /></td>
            </tr>
          ))}
        </tbody></table>
        {!loading && !data?.rows.length && <div className="adm-empty">No products</div>}
      </div>
      {data && <Pager page={page} pages={data.pages} total={data.total} onPage={setPage} />}
    </>
  );
}

interface Variant { id?: string; colorName: string; colorHex: string; sku: string; stock: number; baseStock?: number; isActive: boolean }
interface Img { id?: string; url: string; publicId: string | null; alt: string; width?: number | null; height?: number | null }
interface Form {
  name: string; slug: string; subtitle: string; description: string; price: string; compareAtPrice: string; badge: string; categoryId: string;
  material: string; dimensions: string; weight: string; careInstructions: string; highlights: string; rating: string; reviewCount: string;
  featured: boolean; status: 'draft' | 'active' | 'archived'; images: Img[]; variants: Variant[];
}
const newVariant = (): Variant => ({ colorName: '', colorHex: '#CCCCCC', sku: '', stock: 0, isActive: true });
const EMPTY: Form = {
  name: '', slug: '', subtitle: '', description: '', price: '', compareAtPrice: '', badge: '', categoryId: '', material: '', dimensions: '', weight: '',
  careInstructions: '', highlights: '', rating: '0', reviewCount: '0', featured: false, status: 'draft', images: [], variants: [newVariant()],
};
const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);

/** Shape of GET /api/admin/products/[id] (amounts in paise). */
interface ApiProduct {
  name: string; slug: string; subtitle: string; description: string; price: number; compareAtPrice: number;
  badge: string | null; categoryId: string | null; material: string; dimensions: string; weight: string;
  careInstructions: string[]; highlights: string[]; rating: number; reviewCount: number; featured: boolean;
  status: Form['status']; images: Img[]; variants: Variant[];
}

export function ProductEditor({ id }: { id: string }) {
  const isNew = id === 'new';
  const existing = useFetch<{ product: ApiProduct }>(isNew ? null : `/api/admin/products/${id}`);
  const cats = useFetch<{ categories: Cat[] }>('/api/admin/categories').data?.categories ?? [];
  const [form, setForm] = useState<Form | null>(isNew ? EMPTY : null);
  const [saving, setSaving] = useState(false);
  if (!isNew && existing.data && !form) {
    const p = existing.data.product;
    setForm({
      name: p.name, slug: p.slug, subtitle: p.subtitle, description: p.description, price: toRupees(p.price), compareAtPrice: p.compareAtPrice ? toRupees(p.compareAtPrice) : '',
      badge: p.badge ?? '', categoryId: p.categoryId ?? '', material: p.material, dimensions: p.dimensions, weight: p.weight,
      careInstructions: p.careInstructions.join('\n'), highlights: p.highlights.join('\n'), rating: String(p.rating), reviewCount: String(p.reviewCount),
      featured: p.featured, status: p.status,
      images: p.images.map((i) => ({ id: i.id, url: i.url, publicId: i.publicId, alt: i.alt, width: i.width, height: i.height })),
      variants: p.variants.map((v) => ({ id: v.id, colorName: v.colorName, colorHex: v.colorHex, sku: v.sku, stock: v.stock, baseStock: v.stock, isActive: v.isActive })),
    });
  }
  if (existing.error) return <div className="adm-err">{existing.error}</div>;
  if (!form) return <div className="adm-empty">Loading…</div>;
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm({ ...form, [k]: v });
  const setVar = (i: number, patch: Partial<Variant>) => set('variants', form.variants.map((v, j) => (j === i ? { ...v, ...patch } : v)));
  const move = (i: number, d: number) => {
    const a = [...form.images]; const j = i + d;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j]!, a[i]!]; set('images', a);
  };
  const save = async () => {
    setSaving(true);
    const body = {
      name: form.name, slug: form.slug || undefined, subtitle: form.subtitle, description: form.description,
      price: toPaise(form.price), compareAtPrice: toPaise(form.compareAtPrice), badge: form.badge || null, categoryId: form.categoryId || null,
      material: form.material, dimensions: form.dimensions, weight: form.weight,
      careInstructions: lines(form.careInstructions), highlights: lines(form.highlights),
      rating: Number(form.rating) || 0, reviewCount: Number(form.reviewCount) || 0, featured: form.featured, status: form.status,
      images: form.images.map((i) => ({ ...i, alt: i.alt || form.name })),
      variants: form.variants.map((v) => ({ ...v, stock: Number(v.stock) || 0 })),
    };
    const ok = await act(async () => {
      const r = await api<{ product: { id: string } }>(isNew ? '/api/admin/products' : `/api/admin/products/${id}`, { method: isNew ? 'POST' : 'PUT', body });
      if (isNew) window.location.href = `/admin/products/${r.product.id}`;
    }, 'Product saved');
    setSaving(false);
    if (ok && !isNew) { setForm(null); existing.reload(); }
  };
  const remove = async () => {
    if (!(await confirmDo('Delete this product? If it has orders it will be archived instead.'))) return;
    if (await act(() => api(`/api/admin/products/${id}`, { method: 'DELETE' }), 'Removed')) window.location.href = '/admin/products';
  };
  return (
    <>
      <PageHead title={isNew ? 'New product' : form.name || 'Product'}>
        <Link className="adm-btn" href="/admin/products">← Products</Link>
        {!isNew && <button className="adm-btn dng" onClick={remove}>Delete</button>}
        <button className="adm-btn pri" disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save'}</button>
      </PageHead>
      <div className="adm-grid">
        <div className="adm-card adm-grid">
          <div className="adm-row">
            <Field label="Name"><input className="adm-in" value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={140} /></Field>
            <Field label="Subtitle"><input className="adm-in" value={form.subtitle} onChange={(e) => set('subtitle', e.target.value)} maxLength={200} /></Field>
            <Field label="Slug" hint="Leave blank to generate from the name"><input className="adm-in" value={form.slug} onChange={(e) => set('slug', e.target.value)} /></Field>
          </div>
          <Field label="Description"><textarea className="adm-ta" value={form.description} onChange={(e) => set('description', e.target.value)} maxLength={5000} /></Field>
          <div className="adm-row">
            <Field label="Price (₹)"><input className="adm-in" inputMode="decimal" value={form.price} onChange={(e) => set('price', e.target.value)} /></Field>
            <Field label="Compare-at price (₹)" hint="Optional strike-through price"><input className="adm-in" inputMode="decimal" value={form.compareAtPrice} onChange={(e) => set('compareAtPrice', e.target.value)} /></Field>
            <Field label="Badge"><input className="adm-in" value={form.badge} onChange={(e) => set('badge', e.target.value)} maxLength={30} placeholder="e.g. New" /></Field>
            <Field label="Category"><select className="adm-sel" value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)}><option value="">— none —</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
            <Field label="Status"><select className="adm-sel" value={form.status} onChange={(e) => set('status', e.target.value as Form['status'])}><option>draft</option><option>active</option><option>archived</option></select></Field>
          </div>
          <div className="adm-row">
            <Field label="Material"><input className="adm-in" value={form.material} onChange={(e) => set('material', e.target.value)} /></Field>
            <Field label="Dimensions"><input className="adm-in" value={form.dimensions} onChange={(e) => set('dimensions', e.target.value)} /></Field>
            <Field label="Weight"><input className="adm-in" value={form.weight} onChange={(e) => set('weight', e.target.value)} /></Field>
            <Field label="Rating (0–5)"><input className="adm-in" inputMode="decimal" value={form.rating} onChange={(e) => set('rating', e.target.value)} /></Field>
            <Field label="Review count"><input className="adm-in" inputMode="numeric" value={form.reviewCount} onChange={(e) => set('reviewCount', e.target.value)} /></Field>
          </div>
          <div className="adm-row">
            <Field label="Highlights" hint="One per line"><textarea className="adm-ta" value={form.highlights} onChange={(e) => set('highlights', e.target.value)} /></Field>
            <Field label="Care instructions" hint="One per line"><textarea className="adm-ta" value={form.careInstructions} onChange={(e) => set('careInstructions', e.target.value)} /></Field>
          </div>
          <Check label="Featured on the storefront" checked={form.featured} onChange={(v) => set('featured', v)} />
        </div>

        <div className="adm-card">
          <strong>Images</strong> <span style={{ color: 'var(--mute)' }}>— first image is the main one. Uploads are resized to 1600px and stored on Cloudinary.</span>
          <div className="adm-imgs" style={{ margin: '12px 0' }}>
            {form.images.map((im, i) => (
              <div className="it" key={im.url}>
                {i === 0 && <span className="pri">Main</span>}
                <img src={thumb(im.url, 200)} alt={im.alt} />
                <div className="ct">
                  <button type="button" className="adm-btn sm" onClick={() => move(i, -1)} aria-label="Move left">←</button>
                  <button type="button" className="adm-btn sm" onClick={() => move(i, 1)} aria-label="Move right">→</button>
                  <button type="button" className="adm-btn sm dng" onClick={() => set('images', form.images.filter((_, j) => j !== i))} aria-label="Remove">✕</button>
                </div>
              </div>
            ))}
          </div>
          {form.images.length < 10 && <UploadButton folder="products" multiple label="Upload images" onDone={(u: Uploaded[]) => set('images', [...form.images, ...u.map((x) => ({ url: x.url, publicId: x.publicId, alt: '', width: x.width, height: x.height }))].slice(0, 10))} />}
        </div>

        <div className="adm-card adm-scroll">
          <strong>Colour variants &amp; stock</strong>
          <table className="adm-tbl" style={{ marginTop: 8 }}><thead><tr><th>Colour</th><th>Hex</th><th>SKU</th><th>Stock</th><th>Active</th><th></th></tr></thead><tbody>
            {form.variants.map((v, i) => (
              <tr key={v.id ?? i}>
                <td><input className="adm-in" value={v.colorName} onChange={(e) => setVar(i, { colorName: e.target.value })} /></td>
                <td><input type="color" value={v.colorHex} onChange={(e) => setVar(i, { colorHex: e.target.value.toUpperCase() })} aria-label="Colour" /></td>
                <td><input className="adm-in" value={v.sku} onChange={(e) => setVar(i, { sku: e.target.value.toUpperCase() })} /></td>
                <td><input className="adm-in" style={{ width: 90 }} inputMode="numeric" value={v.stock} onChange={(e) => setVar(i, { stock: Number(e.target.value.replace(/\D/g, '')) })} /></td>
                <td><input type="checkbox" checked={v.isActive} onChange={(e) => setVar(i, { isActive: e.target.checked })} aria-label="Active" /></td>
                <td>{form.variants.length > 1 && !v.id && <button className="adm-btn sm dng" onClick={() => set('variants', form.variants.filter((_, j) => j !== i))}>✕</button>}</td>
              </tr>
            ))}
          </tbody></table>
          <button className="adm-btn sm" style={{ marginTop: 8 }} onClick={() => set('variants', [...form.variants, newVariant()])}>+ Add variant</button>
          <div style={{ color: 'var(--mute)', fontSize: 12, marginTop: 6 }}>Saved variants can be deactivated but not removed (orders reference them).</div>
        </div>
      </div>
    </>
  );
}
