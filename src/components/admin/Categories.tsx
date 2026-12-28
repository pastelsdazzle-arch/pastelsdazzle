'use client';
import { useState } from 'react';
import { FolderOpen, Pencil, Plus, Trash2 } from 'lucide-react';
import { act, api, Badge, Check, confirmDo, Empty, Field, LoadError, Loading, Modal, PageHead, Pager, SingleImage, Thumb, useFetch } from './ui';

interface Cat { id: string; name: string; slug: string; description: string; imageUrl: string | null; imagePublicId: string | null; sortOrder: number; isActive: boolean; productCount: number }
const blank = { name: '', slug: '', description: '', imageUrl: null as string | null, imagePublicId: null as string | null, sortOrder: 0, isActive: true };

export function Categories() {
  const { data, error, loading, reload } = useFetch<{ categories: Cat[] }>('/api/admin/categories');
  const [edit, setEdit] = useState<(typeof blank & { id?: string }) | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!edit) return;
    setBusy(true);
    const { id, name, slug, description, imageUrl, imagePublicId, sortOrder, isActive } = edit;
    const body = { name, slug: slug || undefined, description, imageUrl, imagePublicId, sortOrder: Number(sortOrder) || 0, isActive };
    if (await act(() => api(id ? `/api/admin/categories/${id}` : '/api/admin/categories', { method: id ? 'PUT' : 'POST', body }), 'Category saved')) { setEdit(null); reload(); }
    setBusy(false);
  };
  const remove = async (c: Cat) => {
    if (!(await confirmDo({ title: `Delete ${c.name}?`, body: c.productCount ? `${c.productCount} ${c.productCount === 1 ? 'product is' : 'products are'} in this category.` : 'No products are in this category.', yes: 'Delete', danger: true }))) return;
    if (await act(() => api(`/api/admin/categories/${c.id}`, { method: 'DELETE' }), 'Category deleted')) reload();
  };
  return (
    <>
      <PageHead title="Categories" sub="Groups that help customers find a bag"><button type="button" className="adm-btn pri" onClick={() => setEdit({ ...blank })}><Plus size={17} /> Add category</button></PageHead>
      <div className="adm-card flush">
        {error && <LoadError message={error} retry={reload} />}
        {!data ? loading && <Loading rows={5} /> : data.categories.length ? (
          <table className="adm-tbl cards">
            <thead><tr><th>Category</th><th>Products</th><th>Position</th><th>Status</th><th><span className="adm-sr">Actions</span></th></tr></thead>
            <tbody>
              {data.categories.map((c) => (
                <tr key={c.id}>
                  <td className="lead"><div className="adm-cell"><Thumb url={c.imageUrl} /><b>{c.name}</b></div></td>
                  <td data-l="Products">{c.productCount}</td><td data-l="Position">{c.sortOrder}</td>
                  <td data-l="Status">{c.isActive ? <Badge tone="ok">In the shop</Badge> : <Badge>Hidden</Badge>}</td>
                  <td><div className="acts"><button type="button" className="adm-btn sm" onClick={() => setEdit({ ...c })}><Pencil size={14} /> Edit</button><button type="button" className="adm-btn sm ico dng" aria-label={`Delete ${c.name}`} onClick={() => remove(c)}><Trash2 size={15} /></button></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty icon={FolderOpen} title="No categories yet">Add one, for example Clutches or Potlis.</Empty>}
        {data && <Pager page={1} pages={1} total={data.categories.length} noun="category" onPage={() => {}} />}
      </div>
      {edit && (
        <Modal title={edit.id ? 'Edit category' : 'Add category'} onClose={() => setEdit(null)}>
          <form onSubmit={save}>
          <div className="adm-grid">
            <Field label="Name"><input className="adm-in" required minLength={2} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} maxLength={80} /></Field>
            <Field label="Web address" optional hint="Leave empty and we make one from the name."><input className="adm-in" value={edit.slug} onChange={(e) => setEdit({ ...edit, slug: e.target.value })} /></Field>
            <Field label="Description" optional><textarea className="adm-ta" value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} maxLength={500} /></Field>
            <SingleImage label="Photo" folder="categories" url={edit.imageUrl} onChange={(v) => setEdit({ ...edit, imageUrl: v?.url ?? null, imagePublicId: v?.publicId ?? null })} />
            <Field label="Position" hint="Lower numbers come first."><input className="adm-in" inputMode="numeric" value={edit.sortOrder} onChange={(e) => setEdit({ ...edit, sortOrder: Number(e.target.value.replace(/\D/g, '')) })} /></Field>
            <Check label="Show in the shop" checked={edit.isActive} onChange={(v) => setEdit({ ...edit, isActive: v })} />
          </div>
          <div className="adm-actions"><button type="button" className="adm-btn" onClick={() => setEdit(null)}>Go back</button><button className="adm-btn pri" disabled={busy}>{busy ? 'Saving…' : 'Save category'}</button></div>
          </form>
        </Modal>
      )}
    </>
  );
}
