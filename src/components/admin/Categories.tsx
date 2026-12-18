'use client';
import { useState } from 'react';
import { act, api, Badge, Check, confirmDo, Field, Modal, PageHead, SingleImage, thumb, useFetch } from './ui';

interface Cat { id: string; name: string; slug: string; description: string; imageUrl: string | null; imagePublicId: string | null; sortOrder: number; isActive: boolean; productCount: number }
const blank = { name: '', slug: '', description: '', imageUrl: null as string | null, imagePublicId: null as string | null, sortOrder: 0, isActive: true };

export function Categories() {
  const { data, error, reload } = useFetch<{ categories: Cat[] }>('/api/admin/categories');
  const [edit, setEdit] = useState<(typeof blank & { id?: string }) | null>(null);
  const save = async () => {
    if (!edit) return;
    const { id, name, slug, description, imageUrl, imagePublicId, sortOrder, isActive } = edit;
    const body = { name, slug: slug || undefined, description, imageUrl, imagePublicId, sortOrder: Number(sortOrder) || 0, isActive };
    if (await act(() => api(id ? `/api/admin/categories/${id}` : '/api/admin/categories', { method: id ? 'PUT' : 'POST', body }), 'Category saved')) { setEdit(null); reload(); }
  };
  return (
    <>
      <PageHead title="Categories"><button className="adm-btn pri" onClick={() => setEdit({ ...blank })}>+ New category</button></PageHead>
      <div className="adm-card adm-scroll">
        {error && <div className="adm-err">{error}</div>}
        <table className="adm-tbl"><thead><tr><th></th><th>Name</th><th>Slug</th><th>Products</th><th>Order</th><th>Status</th><th></th></tr></thead><tbody>
          {data?.categories.map((c) => (
            <tr key={c.id}>
              <td>{c.imageUrl && <img className="adm-thumb" src={thumb(c.imageUrl, 96)} alt="" loading="lazy" />}</td>
              <td>{c.name}</td><td>{c.slug}</td><td>{c.productCount}</td><td>{c.sortOrder}</td>
              <td><Badge v={c.isActive ? 'active' : 'inactive'} /></td>
              <td style={{ whiteSpace: 'nowrap' }}>
                <button className="adm-btn sm" onClick={() => setEdit({ ...c })}>Edit</button>{' '}
                <button className="adm-btn sm dng" onClick={async () => { if (await confirmDo(`Delete "${c.name}"?`) && (await act(() => api(`/api/admin/categories/${c.id}`, { method: 'DELETE' }), 'Deleted'))) reload(); }}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody></table>
        {data && !data.categories.length && <div className="adm-empty">No categories yet</div>}
      </div>
      {edit && (
        <Modal title={edit.id ? 'Edit category' : 'New category'} onClose={() => setEdit(null)}>
          <div className="adm-grid">
            <Field label="Name"><input className="adm-in" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} maxLength={80} /></Field>
            <Field label="Slug" hint="Blank = generated from the name"><input className="adm-in" value={edit.slug} onChange={(e) => setEdit({ ...edit, slug: e.target.value })} /></Field>
            <Field label="Description"><textarea className="adm-ta" value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} maxLength={500} /></Field>
            <SingleImage folder="categories" url={edit.imageUrl} onChange={(v) => setEdit({ ...edit, imageUrl: v?.url ?? null, imagePublicId: v?.publicId ?? null })} />
            <Field label="Sort order"><input className="adm-in" inputMode="numeric" value={edit.sortOrder} onChange={(e) => setEdit({ ...edit, sortOrder: Number(e.target.value.replace(/\D/g, '')) })} /></Field>
            <Check label="Visible on the storefront" checked={edit.isActive} onChange={(v) => setEdit({ ...edit, isActive: v })} />
          </div>
          <div className="adm-actions"><button className="adm-btn" onClick={() => setEdit(null)}>Cancel</button><button className="adm-btn pri" onClick={save}>Save</button></div>
        </Modal>
      )}
    </>
  );
}
