'use client';
import { useState } from 'react';
import { act, api, Badge, Check, confirmDo, Field, fmtDate, fromLocalInput, Modal, money, PageHead, Pager, qs, toLocalInput, toPaise, toRupees, useFetch } from './ui';

interface Coupon {
  id: string; code: string; description: string; type: 'percent' | 'fixed'; value: number; maxDiscount: number; minSubtotal: number; freeShipping: boolean;
  usageLimit: number; perCustomerLimit: number; usedCount: number; startsAt: string | null; expiresAt: string | null; isActive: boolean;
}
interface F {
  id?: string; code: string; description: string; type: 'percent' | 'fixed'; value: string; maxDiscount: string; minSubtotal: string; freeShipping: boolean;
  usageLimit: string; perCustomerLimit: string; startsAt: string; expiresAt: string; isActive: boolean;
}
const blank: F = { code: '', description: '', type: 'percent', value: '10', maxDiscount: '', minSubtotal: '', freeShipping: false, usageLimit: '', perCustomerLimit: '1', startsAt: '', expiresAt: '', isActive: true };

const state = (c: Coupon) => {
  if (!c.isActive) return 'inactive';
  if (c.expiresAt && new Date(c.expiresAt) <= new Date()) return 'expired';
  if (c.usageLimit > 0 && c.usedCount >= c.usageLimit) return 'expired';
  if (c.startsAt && new Date(c.startsAt) > new Date()) return 'pending';
  return 'active';
};

export function Coupons() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const { data, error, reload } = useFetch<{ items: Coupon[]; total: number; perPage: number }>(`/api/admin/coupons?${qs({ status, page, perPage: 20 })}`);
  const [f, setF] = useState<F | null>(null);
  const edit = (c: Coupon) => setF({
    id: c.id, code: c.code, description: c.description, type: c.type, value: c.type === 'fixed' ? toRupees(c.value) : String(c.value),
    maxDiscount: c.maxDiscount ? toRupees(c.maxDiscount) : '', minSubtotal: c.minSubtotal ? toRupees(c.minSubtotal) : '', freeShipping: c.freeShipping,
    usageLimit: c.usageLimit ? String(c.usageLimit) : '', perCustomerLimit: c.perCustomerLimit ? String(c.perCustomerLimit) : '',
    startsAt: toLocalInput(c.startsAt), expiresAt: toLocalInput(c.expiresAt), isActive: c.isActive,
  });
  const save = async () => {
    if (!f) return;
    const body = {
      code: f.code, description: f.description, type: f.type,
      value: f.type === 'fixed' ? toPaise(f.value) : Math.round(Number(f.value) || 0),
      maxDiscount: toPaise(f.maxDiscount), minSubtotal: toPaise(f.minSubtotal), freeShipping: f.freeShipping,
      usageLimit: Number(f.usageLimit) || 0, perCustomerLimit: Number(f.perCustomerLimit) || 0,
      startsAt: fromLocalInput(f.startsAt), expiresAt: fromLocalInput(f.expiresAt), isActive: f.isActive,
    };
    if (await act(() => api(f.id ? `/api/admin/coupons/${f.id}` : '/api/admin/coupons', { method: f.id ? 'PUT' : 'POST', body }), 'Coupon saved')) { setF(null); reload(); }
  };
  const gen = () => setF((x) => x && { ...x, code: `PD${Math.random().toString(36).slice(2, 8).toUpperCase()}` });
  return (
    <>
      <PageHead title="Coupons"><button className="adm-btn pri" onClick={() => setF({ ...blank })}>+ New coupon</button></PageHead>
      <div className="adm-bar">
        <select className="adm-sel" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">All</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="expired">Expired</option></select>
      </div>
      <div className="adm-card adm-scroll">
        {error && <div className="adm-err">{error}</div>}
        <table className="adm-tbl"><thead><tr><th>Code</th><th>Discount</th><th>Min order</th><th>Used</th><th>Valid</th><th>Status</th><th></th></tr></thead><tbody>
          {data?.items.map((c) => (
            <tr key={c.id}>
              <td><b>{c.code}</b><div style={{ color: 'var(--mute)', fontSize: 12 }}>{c.description}</div></td>
              <td>{c.type === 'percent' ? `${c.value}%${c.maxDiscount ? ` (max ${money(c.maxDiscount)})` : ''}` : money(c.value)}{c.freeShipping && ' + free shipping'}</td>
              <td>{c.minSubtotal ? money(c.minSubtotal) : '—'}</td>
              <td>{c.usedCount}{c.usageLimit ? ` / ${c.usageLimit}` : ''}</td>
              <td style={{ whiteSpace: 'nowrap' }}>{c.startsAt ? fmtDate(c.startsAt, false) : 'Now'} → {c.expiresAt ? fmtDate(c.expiresAt, false) : 'No end'}</td>
              <td><Badge v={state(c)} /></td>
              <td style={{ whiteSpace: 'nowrap' }}>
                <button className="adm-btn sm" onClick={() => edit(c)}>Edit</button>{' '}
                <button className="adm-btn sm dng" onClick={async () => { if (await confirmDo(`Delete coupon ${c.code}? Past orders keep their discount.`) && (await act(() => api(`/api/admin/coupons/${c.id}`, { method: 'DELETE' }), 'Deleted'))) reload(); }}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody></table>
        {data && !data.items.length && <div className="adm-empty">No coupons</div>}
      </div>
      {data && <Pager page={page} pages={Math.max(1, Math.ceil(data.total / data.perPage))} total={data.total} onPage={setPage} />}
      {f && (
        <Modal title={f.id ? 'Edit coupon' : 'New coupon'} onClose={() => setF(null)}>
          <div className="adm-grid">
            <div className="adm-row">
              <Field label="Code"><div style={{ display: 'flex', gap: 6 }}><input className="adm-in" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} maxLength={30} />{!f.id && <button type="button" className="adm-btn" onClick={gen}>Generate</button>}</div></Field>
              <Field label="Description (internal)"><input className="adm-in" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={200} /></Field>
            </div>
            <div className="adm-row">
              <Field label="Type"><select className="adm-sel" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as F['type'] })}><option value="percent">Percentage</option><option value="fixed">Fixed amount (₹)</option></select></Field>
              <Field label={f.type === 'percent' ? 'Percent off (1–100)' : 'Amount off (₹)'}><input className="adm-in" inputMode="decimal" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></Field>
              {f.type === 'percent' && <Field label="Max discount (₹)" hint="Blank = no cap"><input className="adm-in" inputMode="decimal" value={f.maxDiscount} onChange={(e) => setF({ ...f, maxDiscount: e.target.value })} /></Field>}
              <Field label="Minimum order (₹)"><input className="adm-in" inputMode="decimal" value={f.minSubtotal} onChange={(e) => setF({ ...f, minSubtotal: e.target.value })} /></Field>
            </div>
            <div className="adm-row">
              <Field label="Total uses" hint="Blank = unlimited"><input className="adm-in" inputMode="numeric" value={f.usageLimit} onChange={(e) => setF({ ...f, usageLimit: e.target.value.replace(/\D/g, '') })} /></Field>
              <Field label="Uses per customer" hint="Blank = unlimited"><input className="adm-in" inputMode="numeric" value={f.perCustomerLimit} onChange={(e) => setF({ ...f, perCustomerLimit: e.target.value.replace(/\D/g, '') })} /></Field>
              <Field label="Starts"><input className="adm-in" type="datetime-local" value={f.startsAt} onChange={(e) => setF({ ...f, startsAt: e.target.value })} /></Field>
              <Field label="Expires"><input className="adm-in" type="datetime-local" value={f.expiresAt} onChange={(e) => setF({ ...f, expiresAt: e.target.value })} /></Field>
            </div>
            <Check label="Also gives free shipping" checked={f.freeShipping} onChange={(v) => setF({ ...f, freeShipping: v })} />
            <Check label="Active" checked={f.isActive} onChange={(v) => setF({ ...f, isActive: v })} />
          </div>
          <div className="adm-actions"><button className="adm-btn" onClick={() => setF(null)}>Cancel</button><button className="adm-btn pri" onClick={save}>Save</button></div>
        </Modal>
      )}
    </>
  );
}
