'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowLeft, ArrowRight, ExternalLink, Plus, ShoppingBag, Star, Trash2 } from 'lucide-react';
import {
  act, api, Badge, Check, confirmDo, Empty, Field, LoadError, Loading, money, PageHead, Pager, qs, Rupees, SearchBox, Thumb, thumb, toast, toPaise, toRupees, UploadButton, useDebounced, useFetch, type Uploaded,
} from './ui';
import { shadeFor } from '@/lib/colours';
import { ColourPicker } from './ColourPicker';
import { useUnsaved } from './use-unsaved';

interface Row { id: string; name: string; slug: string; price: number; compareAtPrice: number; weightGrams: number; status: string; featured: boolean; categoryName: string | null; stock: number; variantCount: number; image: string | null }
interface Cat { id: string; name: string }

const TABS = [['', 'All'], ['active', 'In the shop'], ['draft', 'Hidden'], ['archived', 'Archived']] as const;
const ProductBadge = ({ status }: { status: string }) => <Badge tone={status === 'active' ? 'ok' : status === 'draft' ? 'warn' : 'none'}>{status === 'active' ? 'In the shop' : status === 'draft' ? 'Hidden' : 'Archived'}</Badge>;

export function ProductsList({ initialStock = '' }: { initialStock?: string }) {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [categoryId, setCat] = useState('');
  const [stock, setStock] = useState(initialStock);
  const [sel, setSel] = useState<string[]>([]);
  const dq = useDebounced(q);
  const { data, error, loading, reload } = useFetch<{ rows: Row[]; total: number; pages: number }>(`/api/admin/products?${qs({ q: dq, status, categoryId, stock, page, perPage: 20 })}`);
  const cats = useFetch<{ categories: Cat[] }>('/api/admin/categories').data?.categories ?? [];
  const bulk = async (action: 'activate' | 'draft' | 'archive' | 'delete') => {
    const n = `${sel.length} ${sel.length === 1 ? 'product' : 'products'}`;
    if (action === 'delete' && !(await confirmDo({ title: `Delete ${n}?`, body: 'Products that have been ordered are archived instead, so past orders stay correct. The rest are deleted for good.', yes: 'Delete', danger: true }))) return;
    await act(async () => {
      const r = await api<{ skipped?: number }>('/api/admin/products/bulk', { method: 'POST', body: { ids: sel, action } });
      if (r.skipped) toast(`Done, but ${r.skipped} could not be changed. A product needs at least one colour on sale to be shown.`, 'err');
      else toast({ activate: 'Now showing in the shop', draft: 'Hidden from the shop', archive: 'Archived', delete: 'Deleted' }[action]);
      setSel([]);
      reload();
    });
  };
  const go = (set: (v: string) => void) => (v: string) => { set(v); setPage(1); setSel([]); };
  const filtered = !!(dq || status || categoryId || stock);
  const all = !!data?.rows.length && sel.length === data.rows.length;
  return (
    <>
      <PageHead title="Products" sub="Your bags, their prices and stock"><Link className="adm-btn pri" href="/admin/products/new"><Plus size={17} /> Add product</Link></PageHead>
      <div className="adm-card flush">
        <div className="adm-tabs" role="group" aria-label="Show products">
          {TABS.map(([k, label]) => <button key={k} type="button" className={status === k ? 'on' : ''} aria-pressed={status === k} onClick={() => go(setStatus)(k)}>{label}</button>)}
        </div>
        <div className="adm-bar">
          <SearchBox placeholder="Search product name or code" value={q} onChange={go(setQ)} />
          <select className="adm-sel" aria-label="Category" value={categoryId} onChange={(e) => go(setCat)(e.target.value)}><option value="">All categories</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <select className="adm-sel" aria-label="Stock" value={stock} onChange={(e) => go(setStock)(e.target.value)}><option value="">Any stock</option><option value="low">Running low</option><option value="out">Sold out</option></select>
        </div>
        {sel.length > 0 && (
          <div className="adm-selbar">
            <b>{sel.length} selected</b>
            <button type="button" className="adm-btn sm" onClick={() => bulk('activate')}>Show in shop</button>
            <button type="button" className="adm-btn sm" onClick={() => bulk('draft')}>Hide</button>
            <button type="button" className="adm-btn sm" onClick={() => bulk('archive')}>Archive</button>
            <button type="button" className="adm-btn sm dng" onClick={() => bulk('delete')}>Delete</button>
          </div>
        )}
        {error && <LoadError message={error} retry={reload} />}
        {!data ? loading && <Loading /> : data.rows.length ? (
          <div className={`adm-scroll ${loading ? 'adm-dim' : ''}`}>
            <table className="adm-tbl cards">
              <thead><tr><th style={{ width: 40 }}><input type="checkbox" aria-label="Select all" checked={all} onChange={(e) => setSel(e.target.checked ? data.rows.map((r) => r.id) : [])} /></th><th>Product</th><th>Category</th><th>Status</th><th className="r">Stock</th><th className="r">Price</th></tr></thead>
              <tbody>
                {data.rows.map((p) => (
                  <tr key={p.id} className="click" onClick={() => router.push(`/admin/products/${p.id}`)}>
                    <td className="pick" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={`Select ${p.name}`} checked={sel.includes(p.id)} onChange={(e) => setSel(e.target.checked ? [...sel, p.id] : sel.filter((x) => x !== p.id))} /></td>
                    <td className="lead"><div className="adm-cell"><Thumb url={p.image} /><div><Link className="ttl" href={`/admin/products/${p.id}`} onClick={(e) => e.stopPropagation()}>{p.name}</Link><div className="adm-sub">{p.variantCount} {p.variantCount === 1 ? 'colour' : 'colours'}{p.featured && ' · Featured'}{!p.weightGrams && ' · Packed weight missing'}</div></div></div></td>
                    <td data-l="Category">{p.categoryName ?? 'None'}</td>
                    <td data-l="Status"><ProductBadge status={p.status} /></td>
                    <td data-l="Stock" className="r">{p.stock === 0 ? <Badge tone="bad">Sold out</Badge> : p.stock}</td>
                    <td data-l="Price" className="r adm-num"><b>{money(p.price)}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty icon={ShoppingBag} title={filtered ? 'No products match' : 'No products yet'}>
            {filtered ? 'Try a different word or filter.' : <><span>Add your first bag to start selling.</span><Link className="adm-btn pri" href="/admin/products/new"><Plus size={17} /> Add product</Link></>}
          </Empty>
        )}
        {data && <Pager page={page} pages={data.pages} total={data.total} noun="product" onPage={(p) => { setPage(p); setSel([]); }} />}
      </div>
    </>
  );
}

/** key: tells colours apart in the form, also before they are saved. */
interface Variant { key: string; id?: string; colorName: string; colorHex: string; sku: string; stock: number; baseStock?: number; isActive: boolean }
/** colour: the key of the colour this photo shows; null = every colour. */
interface Img { colour: string | null; id?: string; url: string; publicId: string | null; alt: string; width?: number | null; height?: number | null }
interface Form {
  name: string; slug: string; subtitle: string; description: string; price: string; compareAtPrice: string; badge: string; categoryId: string;
  material: string; dimensions: string; weight: string; weightGrams: string; careInstructions: string; highlights: string; rating: string; reviewCount: string;
  featured: boolean; status: 'draft' | 'active' | 'archived'; images: Img[]; variants: Variant[];
}
const NO_SHADE = '#CCCCCC';
const MAX_PHOTOS = 10;
let lastKey = 0;
const newVariant = (): Variant => ({ key: `new-${lastKey++}`, colorName: '', colorHex: NO_SHADE, sku: '', stock: 0, isActive: true });
const EMPTY: Form = {
  name: '', slug: '', subtitle: '', description: '', price: '', compareAtPrice: '', badge: '', categoryId: '', material: '', dimensions: '', weight: '', weightGrams: '',
  careInstructions: '', highlights: '', rating: '0', reviewCount: '0', featured: false, status: 'draft', images: [], variants: [newVariant()],
};
const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);

/** Shape of GET /api/admin/products/[id] (amounts in paise). */
interface ApiProduct {
  name: string; slug: string; subtitle: string; description: string; price: number; compareAtPrice: number;
  badge: string | null; categoryId: string | null; material: string; dimensions: string; weight: string; weightGrams: number;
  careInstructions: string[]; highlights: string[]; rating: number; reviewCount: number; featured: boolean;
  status: Form['status']; images: (Omit<Img, 'colour'> & { variantId: string | null })[]; variants: (Omit<Variant, 'key'> & { id: string })[];
}

const toForm = (p: ApiProduct): Form => ({
  name: p.name, slug: p.slug, subtitle: p.subtitle, description: p.description, price: toRupees(p.price), compareAtPrice: p.compareAtPrice ? toRupees(p.compareAtPrice) : '',
  badge: p.badge ?? '', categoryId: p.categoryId ?? '', material: p.material, dimensions: p.dimensions, weight: p.weight, weightGrams: p.weightGrams ? String(p.weightGrams) : '',
  careInstructions: p.careInstructions.join('\n'), highlights: p.highlights.join('\n'), rating: String(p.rating), reviewCount: String(p.reviewCount),
  featured: p.featured, status: p.status,
  images: p.images.map((i) => ({ colour: i.variantId, id: i.id, url: i.url, publicId: i.publicId, alt: i.alt, width: i.width, height: i.height })),
  variants: p.variants.map((v) => ({ key: v.id, id: v.id, colorName: v.colorName, colorHex: v.colorHex, sku: v.sku, stock: v.stock, baseStock: v.stock, isActive: v.isActive })),
});

/** A product code such as PD-CAM-DUS, so nobody has to invent one. */
const suggestSku = (name: string, colour: string) => {
  const part = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
  return ['PD', part(name), part(colour)].filter(Boolean).join('-');
};

/** Fills empty product codes, keeping every code in the form different. */
function withCodes(name: string, variants: Variant[]): Variant[] {
  const taken = new Set(variants.map((v) => v.sku.trim()).filter(Boolean));
  return variants.map((v) => {
    if (v.sku.trim() || !v.colorName.trim()) return v;
    const base = suggestSku(name, v.colorName);
    let sku = base;
    for (let n = 2; taken.has(sku); n++) sku = `${base}-${n}`;
    taken.add(sku);
    return { ...v, sku };
  });
}

/** What still has to be filled in, in plain words. */
function problems(f: Form): string[] {
  const out: string[] = [];
  if (f.name.trim().length < 2) out.push('Add a product name');
  if (!(Number(f.price) > 0)) out.push('Add a price');
  if (Number(f.compareAtPrice) > 0 && Number(f.compareAtPrice) < Number(f.price)) out.push('The original price must be higher than the selling price');
  if (Number(f.weightGrams) > 100_000) out.push('The packed weight is in grams, so 1 kg is 1000');
  f.variants.forEach((v, i) => {
    if (!v.colorName.trim()) out.push(`Name colour ${i + 1}`);
    else if (!/^[A-Z0-9][A-Z0-9_-]{1,39}$/.test(v.sku.trim())) out.push(`Add a product code for ${v.colorName} (letters, numbers and dashes)`);
  });
  const codes = f.variants.map((v) => v.sku.trim()).filter(Boolean);
  if (new Set(codes).size !== codes.length) out.push('Each colour needs its own product code');
  if (f.status === 'active' && !f.variants.some((v) => v.isActive)) out.push('Put at least one colour on sale before showing this in the shop');
  if (f.status === 'active' && !f.images.length) out.push('Add at least one photo before showing this in the shop');
  return out;
}

export function ProductEditor({ id }: { id: string }) {
  const isNew = id === 'new';
  const { data, error, loading, reload } = useFetch<{ product: ApiProduct }>(isNew ? null : `/api/admin/products/${id}`);
  const back = { href: '/admin/products', label: 'All products' };
  if (!isNew && !data) return <><PageHead title="Product" back={back} />{error ? <LoadError message={error} retry={reload} /> : loading && <div className="adm-card"><Loading rows={9} /></div>}</>;
  return <ProductForm key={id} id={isNew ? null : id} initial={data ? toForm(data.product) : EMPTY} />;
}

function ProductForm({ id, initial }: { id: string | null; initial: Form }) {
  const router = useRouter();
  const cats = useFetch<{ categories: Cat[] }>('/api/admin/categories').data?.categories ?? [];
  const [saved, setSaved] = useState(initial);
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [tried, setTried] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  useUnsaved(dirty && !saving);
  const missing = tried ? problems(form) : [];

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const setVar = (i: number, patch: Partial<Variant>) => setForm((f) => ({ ...f, variants: f.variants.map((v, j) => (j === i ? { ...v, ...patch } : v)) }));
  const [picking, setPicking] = useState<number | null>(null);
  const fillCodes = () => setForm((f) => (f.name.trim() ? { ...f, variants: withCodes(f.name, f.variants) } : f));
  /** Replaces the photos of one colour (null = the shared ones), leaving all others as they are. */
  const setPhotos = (colour: string | null, next: (now: Img[]) => Img[]) =>
    setForm((f) => ({ ...f, images: [...f.images.filter((i) => i.colour !== colour), ...next(f.images.filter((i) => i.colour === colour)).slice(0, MAX_PHOTOS)] }));
  const save = async () => {
    setTried(true);
    const variants = withCodes(form.name, form.variants);
    // Shared photos first, then each colour's, so the main photo is always the first shared one if there is any.
    const images = [null, ...variants.map((v) => v.key)].flatMap((key, n) => form.images.filter((i) => i.colour === key).map((i) => ({ ...i, variantIndex: n ? n - 1 : null, alt: i.alt || (n ? `${form.name} in ${variants[n - 1]!.colorName}` : form.name) })));
    set('variants', variants);
    const todo = problems({ ...form, variants });
    if (todo.length) return toast(todo[0]!, 'err');
    setSaving(true);
    const body = {
      name: form.name, slug: form.slug || undefined, subtitle: form.subtitle, description: form.description,
      price: toPaise(form.price), compareAtPrice: toPaise(form.compareAtPrice), badge: form.badge || null, categoryId: form.categoryId || null,
      material: form.material, dimensions: form.dimensions, weight: form.weight, weightGrams: Number(form.weightGrams) || 0,
      careInstructions: lines(form.careInstructions), highlights: lines(form.highlights),
      rating: Number(form.rating) || 0, reviewCount: Number(form.reviewCount) || 0, featured: form.featured, status: form.status,
      images,
      variants: variants.map((v) => ({ ...v, stock: Number(v.stock) || 0 })),
    };
    await act(async () => {
      const { product } = await api<{ product: ApiProduct & { id: string } }>(id ? `/api/admin/products/${id}` : '/api/admin/products', { method: id ? 'PUT' : 'POST', body });
      // Show exactly what was stored, so the next save starts from the current values and stock.
      const { product: fresh } = await api<{ product: ApiProduct }>(`/api/admin/products/${product.id}`);
      setSaved(toForm(fresh));
      setForm(toForm(fresh));
      setTried(false);
      if (!id) router.replace(`/admin/products/${product.id}`);
    }, id ? 'Changes saved' : 'Product added');
    setSaving(false);
  };
  const remove = async () => {
    if (!(await confirmDo({ title: `Delete ${saved.name}?`, body: 'If it has been ordered before, it is archived instead so past orders stay correct. Otherwise it is deleted for good.', yes: 'Delete', danger: true }))) return;
    setSaving(true);
    if (await act(() => api(`/api/admin/products/${id}`, { method: 'DELETE' }), 'Product removed')) router.push('/admin/products');
    else setSaving(false);
  };
  const saveButton = <button type="button" className="adm-btn pri" disabled={saving || (!!id && !dirty)} onClick={save}>{saving ? 'Saving…' : id ? 'Save changes' : 'Add product'}</button>;

  return (
    <>
      <PageHead title={id ? saved.name : 'Add product'} back={{ href: '/admin/products', label: 'All products' }}>
        {id && <ProductBadge status={saved.status} />}
        {id && saved.status === 'active' && <a className="adm-btn" href={`/products/${saved.slug}`} target="_blank" rel="noopener"><ExternalLink size={16} /> View in shop</a>}
        {saveButton}
      </PageHead>
      {missing.length > 0 && <div className="adm-err" role="alert" style={{ marginBottom: 18 }}><div><b>Please fix this before saving</b><ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>{missing.map((m) => <li key={m}>{m}</li>)}</ul></div></div>}
      <div className="adm-two">
        <div className="adm-grid">
          <section className="adm-card adm-grid">
            <h2>About this bag</h2>
            <Field label="Name"><input className="adm-in" value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={140} placeholder="For example Camille Canvas Bucket" /></Field>
            <Field label="Short line" optional hint="Shown under the name."><input className="adm-in" value={form.subtitle} onChange={(e) => set('subtitle', e.target.value)} maxLength={200} /></Field>
            <Field label="Description" optional><textarea className="adm-ta" rows={6} value={form.description} onChange={(e) => set('description', e.target.value)} maxLength={5000} /></Field>
          </section>

          <section className="adm-card">
            <h2>Photos</h2>
            <p className="adm-sub">Up to {MAX_PHOTOS}, shown for every colour. The first one is the main photo in the shop. Photos of a single colour go under that colour below.</p>
            <Photos images={form.images.filter((i) => i.colour === null)} main onChange={(next) => setPhotos(null, next)} colour={null} />
          </section>

          <section className="adm-card">
            <h2>Colours and stock</h2>
            <p className="adm-sub">Each colour has its own stock and photos. When stock reaches 0, that colour shows as sold out. Tap the square to choose the shade.</p>
            {form.variants.map((v, i) => (
              <div className="adm-col" key={v.key}>
                <div className="adm-var">
                  <button type="button" className="adm-swatch pick" style={{ backgroundColor: v.colorHex }} onClick={() => setPicking(i)} title="Choose the colour" aria-label={`Choose the shade for ${v.colorName || `colour ${i + 1}`}`} />
                  <Field label="Colour name"><input className="adm-in" value={v.colorName} maxLength={60} placeholder="Dusty Blush" onChange={(e) => setVar(i, { colorName: e.target.value })} onBlur={() => { const known = shadeFor(v.colorName); if (known && v.colorHex === NO_SHADE) setVar(i, { colorHex: known }); fillCodes(); }} /></Field>
                  <div className="v-sku"><Field label="Product code"><input className="adm-in" value={v.sku} maxLength={40} onChange={(e) => setVar(i, { sku: e.target.value.toUpperCase() })} /></Field></div>
                  <Field label="In stock"><input className="adm-in" inputMode="numeric" value={v.stock} onChange={(e) => setVar(i, { stock: Number(e.target.value.replace(/\D/g, '')) })} /></Field>
                  <div className="v-on"><Check label="On sale" checked={v.isActive} onChange={(on) => setVar(i, { isActive: on })} /></div>
                  {form.variants.length > 1 && !v.id ? <button type="button" className="adm-btn sm ico dng" aria-label={`Remove colour ${i + 1}`} onClick={() => setForm((f) => ({ ...f, variants: f.variants.filter((x) => x.key !== v.key), images: f.images.filter((x) => x.colour !== v.key) }))}><Trash2 size={15} /></button> : <span />}
                </div>
                <div className="ph">
                  <b>Photos of {v.colorName.trim() || `colour ${i + 1}`}</b>
                  <p className="adm-sub">Shown when a customer picks this colour. Leave empty to use the photos above.</p>
                  <Photos images={form.images.filter((x) => x.colour === v.key)} colour={v.key} onChange={(next) => setPhotos(v.key, next)} />
                </div>
              </div>
            ))}
            <button type="button" className="adm-btn sm" style={{ marginTop: 14 }} onClick={() => set('variants', [...form.variants, newVariant()])}><Plus size={15} /> Add another colour</button>
            {form.variants.some((v) => v.id) && <p className="adm-sub" style={{ marginTop: 10 }}>To stop selling a saved colour, turn off “On sale”. It stays here because past orders use it.</p>}
          </section>

          <section className="adm-card adm-grid">
            <div><h2>Details</h2><p className="adm-sub">All optional. Shown on the product page when filled in.</p></div>
            <div className="adm-row">
              <Field label="Material"><input className="adm-in" value={form.material} onChange={(e) => set('material', e.target.value)} maxLength={200} /></Field>
              <Field label="Size"><input className="adm-in" value={form.dimensions} onChange={(e) => set('dimensions', e.target.value)} maxLength={100} placeholder="28 × 22 × 12 cm" /></Field>
              <Field label="Bag weight"><input className="adm-in" value={form.weight} onChange={(e) => set('weight', e.target.value)} maxLength={50} placeholder="650 g" /></Field>
            </div>
            <div className="adm-row">
              <Field label="Highlights" hint="One on each line"><textarea className="adm-ta" value={form.highlights} onChange={(e) => set('highlights', e.target.value)} /></Field>
              <Field label="Care instructions" hint="One on each line"><textarea className="adm-ta" value={form.careInstructions} onChange={(e) => set('careInstructions', e.target.value)} /></Field>
            </div>
          </section>
        </div>

        <div className="adm-grid">
          <section className="adm-card adm-grid">
            <h2>Price</h2>
            <Field label="Selling price"><Rupees value={form.price} onChange={(v) => set('price', v)} /></Field>
            <Field label="Original price" optional hint="Fill this in to show a discount. It appears crossed out."><Rupees value={form.compareAtPrice} onChange={(v) => set('compareAtPrice', v)} /></Field>
          </section>
          <section className="adm-card adm-grid">
            <h2>Shipping</h2>
            <Field label="Packed weight in grams" hint="The bag with its box, dust bag and wrapping. Shipping is charged by weight. If this is empty, it counts as 1 kg."><input className="adm-in" inputMode="numeric" maxLength={6} value={form.weightGrams} onChange={(e) => set('weightGrams', e.target.value.replace(/\D/g, ''))} placeholder="For example 650" /></Field>
          </section>
          <section className="adm-card adm-grid">
            <h2>In the shop</h2>
            <Field label="Who can see it" hint={form.status === 'active' ? 'Customers can see and buy this bag.' : form.status === 'draft' ? 'Only you can see this bag.' : 'Put away. Kept for past orders.'}>
              <select className="adm-sel" value={form.status} onChange={(e) => set('status', e.target.value as Form['status'])}><option value="active">In the shop</option><option value="draft">Hidden</option><option value="archived">Archived</option></select>
            </Field>
            <Field label="Category"><select className="adm-sel" value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)}><option value="">None</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
            <Field label="Label on the photo" optional><input className="adm-in" value={form.badge} onChange={(e) => set('badge', e.target.value)} maxLength={30} placeholder="For example New" /></Field>
            <Check label="Featured" hint="Show this bag first in the shop." checked={form.featured} onChange={(v) => set('featured', v)} />
          </section>
          <section className="adm-card adm-grid">
            <h2>Rating and web address</h2>
            <div className="adm-row" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <Field label="Stars (0 to 5)"><input className="adm-in" inputMode="decimal" value={form.rating} onChange={(e) => set('rating', e.target.value.replace(/[^\d.]/g, ''))} /></Field>
              <Field label="Reviews"><input className="adm-in" inputMode="numeric" value={form.reviewCount} onChange={(e) => set('reviewCount', e.target.value.replace(/\D/g, ''))} /></Field>
            </div>
            <p className="adm-sub" style={{ display: 'flex', gap: 6 }}><Star size={14} style={{ marginTop: 3 }} /> Only enter ratings from real customers.</p>
            <Field label="Web address" optional hint={id ? 'Changing this breaks links people have already shared.' : 'Leave empty and we make one from the name.'}><input className="adm-in" value={form.slug} onChange={(e) => set('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-'))} placeholder="camille-canvas-bucket" /></Field>
          </section>
          {id && <button type="button" className="adm-btn dng" disabled={saving} onClick={remove}><Trash2 size={16} /> Delete product</button>}
        </div>
      </div>
      {dirty && (
        <div className="adm-savebar" style={{ marginTop: 18 }}>
          <b>{id ? 'You have unsaved changes' : 'This product is not saved yet'}</b>
          <div className="adm-actions">
            <button type="button" className="adm-btn" disabled={saving} onClick={async () => { if (await confirmDo({ title: 'Undo all changes?', body: 'Everything you changed since the last save is lost.', yes: 'Undo changes', danger: true })) { setForm(saved); setTried(false); } }}>Undo changes</button>
            {saveButton}
          </div>
        </div>
      )}
      {picking !== null && form.variants[picking] && (
        <ColourPicker hex={form.variants[picking].colorHex} name={form.variants[picking].colorName} onClose={() => setPicking(null)} onPick={(colorHex, colorName) => { setVar(picking, { colorHex, colorName }); fillCodes(); setPicking(null); }} />
      )}
    </>
  );
}

/** One group of photos: the shared ones, or the ones of a single colour. */
function Photos({ images, colour, main, onChange }: { images: Img[]; colour: string | null; main?: boolean; onChange: (next: (now: Img[]) => Img[]) => void }) {
  const move = (i: number, d: number) =>
    onChange((now) => {
      const a = [...now];
      if (a[i] && a[i + d]) [a[i], a[i + d]] = [a[i + d]!, a[i]!];
      return a;
    });
  return (
    <>
      {images.length > 0 && (
        <div className="adm-imgs">
          {images.map((im, i) => (
            <div className="it" key={im.url}>
              {main && i === 0 && <span className="main">Main</span>}
              <img src={thumb(im.url, 300)} alt={im.alt || `Photo ${i + 1}`} />
              <div className="ct">
                <button type="button" className="adm-btn sm ico" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move photo ${i + 1} earlier`}><ArrowLeft size={15} /></button>
                <button type="button" className="adm-btn sm ico" disabled={i === images.length - 1} onClick={() => move(i, 1)} aria-label={`Move photo ${i + 1} later`}><ArrowRight size={15} /></button>
                <button type="button" className="adm-btn sm ico dng" onClick={() => onChange((now) => now.filter((x) => x.url !== im.url))} aria-label={`Remove photo ${i + 1}`}><Trash2 size={15} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
      {images.length < MAX_PHOTOS && (
        <div style={{ marginTop: 12 }}>
          <UploadButton folder="products" multiple label="Upload photos" onDone={(u: Uploaded[]) => onChange((now) => [...now, ...u.map((x) => ({ colour, url: x.url, publicId: x.publicId, alt: '', width: x.width, height: x.height }))])} />
        </div>
      )}
    </>
  );
}
