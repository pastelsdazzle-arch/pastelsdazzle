'use client';
import { useState } from 'react';
import { Pencil, Plus, TicketPercent, Trash2 } from 'lucide-react';
import { act, api, Badge, Check, confirmDo, Empty, Field, fmtDate, fromLocalInput, LoadError, Loading, Modal, money, PageHead, Pager, qs, Rupees, toLocalInput, toPaise, toRupees, useFetch } from './ui';

interface Coupon {
  id: string; code: string; description: string; type: 'percent' | 'fixed'; value: number; maxDiscount: number; minSubtotal: number; freeShipping: boolean;
  usageLimit: number; perCustomerLimit: number; usedCount: number; startsAt: string | null; expiresAt: string | null; isActive: boolean;
}
interface F {
  id?: string; code: string; description: string; type: 'percent' | 'fixed'; value: string; maxDiscount: string; minSubtotal: string; freeShipping: boolean;
  usageLimit: string; perCustomerLimit: string; startsAt: string; expiresAt: string; isActive: boolean;
}
const blank: F = { code: '', description: '', type: 'percent', value: '10', maxDiscount: '', minSubtotal: '', freeShipping: false, usageLimit: '', perCustomerLimit: '1', startsAt: '', expiresAt: '', isActive: true };

function CouponBadge({ c }: { c: Coupon }) {
  if (!c.isActive) return <Badge>Off</Badge>;
  if (c.expiresAt && new Date(c.expiresAt) <= new Date()) return <Badge tone="bad">Ended</Badge>;
  if (c.usageLimit > 0 && c.usedCount >= c.usageLimit) return <Badge tone="bad">Used up</Badge>;
  if (c.startsAt && new Date(c.startsAt) > new Date()) return <Badge tone="info">Starts later</Badge>;
  return <Badge tone="ok">Working</Badge>;
}

const TABS = [['', 'All'], ['active', 'Working'], ['inactive', 'Off'], ['expired', 'Ended']] as const;

export function Coupons() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const { data, error, loading, reload } = useFetch<{ items: Coupon[]; total: number; perPage: number }>(`/api/admin/coupons?${qs({ status, page, perPage: 20 })}`);
  const [f, setF] = useState<F | null>(null);
  const edit = (c: Coupon) => setF({
    id: c.id, code: c.code, description: c.description, type: c.type, value: c.type === 'fixed' ? toRupees(c.value) : String(c.value),
    maxDiscount: c.maxDiscount ? toRupees(c.maxDiscount) : '', minSubtotal: c.minSubtotal ? toRupees(c.minSubtotal) : '', freeShipping: c.freeShipping,
    usageLimit: c.usageLimit ? String(c.usageLimit) : '', perCustomerLimit: c.perCustomerLimit ? String(c.perCustomerLimit) : '',
    startsAt: toLocalInput(c.startsAt), expiresAt: toLocalInput(c.expiresAt), isActive: c.isActive,
  });
  const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f) return;
    setBusy(true);
    const body = {
      code: f.code, description: f.description, type: f.type,
      value: f.type === 'fixed' ? toPaise(f.value) : Math.round(Number(f.value) || 0),
      maxDiscount: toPaise(f.maxDiscount), minSubtotal: toPaise(f.minSubtotal), freeShipping: f.freeShipping,
      usageLimit: Number(f.usageLimit) || 0, perCustomerLimit: Number(f.perCustomerLimit) || 0,
      startsAt: fromLocalInput(f.startsAt), expiresAt: fromLocalInput(f.expiresAt), isActive: f.isActive,
    };
    if (await act(() => api(f.id ? `/api/admin/coupons/${f.id}` : '/api/admin/coupons', { method: f.id ? 'PUT' : 'POST', body }), 'Coupon saved')) { setF(null); reload(); }
    setBusy(false);
  };
  const remove = async (c: Coupon) => {
    if (!(await confirmDo({ title: `Delete ${c.code}?`, body: 'Customers can no longer use it. Past orders keep their discount.', yes: 'Delete', danger: true }))) return;
    if (await act(() => api(`/api/admin/coupons/${c.id}`, { method: 'DELETE' }), 'Coupon deleted')) reload();
  };
  const gen = () => setF((x) => x && { ...x, code: `PD${Math.random().toString(36).slice(2, 8).toUpperCase()}` });
  return (
    <>
      <PageHead title="Coupons" sub="Discount codes customers can enter at checkout"><button type="button" className="adm-btn pri" onClick={() => setF({ ...blank })}><Plus size={17} /> Add coupon</button></PageHead>
      <div className="adm-card flush">
        <div className="adm-tabs" role="group" aria-label="Show coupons">
          {TABS.map(([k, label]) => <button key={k} type="button" className={status === k ? 'on' : ''} aria-pressed={status === k} onClick={() => { setStatus(k); setPage(1); }}>{label}</button>)}
        </div>
        {error && <LoadError message={error} retry={reload} />}
        {!data ? loading && <Loading rows={4} /> : data.items.length ? (
          <div className={`adm-scroll ${loading ? 'adm-dim' : ''}`}>
            <table className="adm-tbl cards">
              <thead><tr><th>Code</th><th>Discount</th><th>Minimum order</th><th>Used</th><th>Dates</th><th>Status</th><th><span className="adm-sr">Actions</span></th></tr></thead>
              <tbody>
                {data.items.map((c) => (
                  <tr key={c.id}>
                    <td className="lead"><div><b>{c.code}</b><div className="adm-sub">{c.description}</div></div></td>
                    <td data-l="Discount"><div>{c.type === 'percent' ? `${c.value}% off` : `${money(c.value)} off`}<div className="adm-sub">{[c.maxDiscount && c.type === 'percent' ? `up to ${money(c.maxDiscount)}` : '', c.freeShipping ? 'free shipping' : ''].filter(Boolean).join(', ')}</div></div></td>
                    <td data-l="Minimum order">{c.minSubtotal ? money(c.minSubtotal) : 'None'}</td>
                    <td data-l="Used">{c.usedCount}{c.usageLimit ? ` of ${c.usageLimit}` : ''}</td>
                    <td data-l="Dates">{!c.startsAt && !c.expiresAt ? 'Always' : `${c.startsAt ? `From ${fmtDate(c.startsAt, false)}` : ''}${c.startsAt && c.expiresAt ? ' ' : ''}${c.expiresAt ? `${c.startsAt ? 'until' : 'Until'} ${fmtDate(c.expiresAt, false)}` : ''}`}</td>
                    <td data-l="Status"><CouponBadge c={c} /></td>
                    <td><div className="acts"><button type="button" className="adm-btn sm" onClick={() => edit(c)}><Pencil size={14} /> Edit</button><button type="button" className="adm-btn sm ico dng" aria-label={`Delete ${c.code}`} onClick={() => remove(c)}><Trash2 size={15} /></button></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty icon={TicketPercent} title={status ? 'No coupons here' : 'No coupons yet'}>{!status && 'Add a code such as WELCOME10 to give customers a discount.'}</Empty>}
        {data && <Pager page={page} pages={Math.max(1, Math.ceil(data.total / data.perPage))} total={data.total} noun="coupon" onPage={setPage} />}
      </div>
      {f && (
        <Modal title={f.id ? 'Edit coupon' : 'Add coupon'} onClose={() => setF(null)}>
          <form onSubmit={save}>
          <div className="adm-grid">
            <div className="adm-row">
              <Field label="Code" hint="What customers type at checkout."><span style={{ display: 'flex', gap: 6 }}><input className="adm-in" required minLength={3} value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} maxLength={30} />{!f.id && <button type="button" className="adm-btn" onClick={gen}>Make one</button>}</span></Field>
              <Field label="Description" optional hint="Customers see this when they apply the code."><input className="adm-in" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={200} /></Field>
            </div>
            <div className="adm-row">
              <Field label="Discount type"><select className="adm-sel" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as F['type'] })}><option value="percent">Percentage</option><option value="fixed">Fixed amount (₹)</option></select></Field>
              <Field label={f.type === 'percent' ? 'Percent off' : 'Amount off'}>{f.type === 'percent' ? <input className="adm-in" type="number" min={1} max={100} step={1} required value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /> : <Rupees value={f.value} onChange={(value) => setF({ ...f, value })} />}</Field>
              {f.type === 'percent' && <Field label="Most it can take off" optional><Rupees value={f.maxDiscount} onChange={(maxDiscount) => setF({ ...f, maxDiscount })} /></Field>}
              <Field label="Minimum order" optional><Rupees value={f.minSubtotal} onChange={(minSubtotal) => setF({ ...f, minSubtotal })} /></Field>
            </div>
            <div className="adm-row">
              <Field label="Total uses" hint="Leave empty for no limit"><input className="adm-in" inputMode="numeric" value={f.usageLimit} onChange={(e) => setF({ ...f, usageLimit: e.target.value.replace(/\D/g, '') })} /></Field>
              <Field label="Uses per customer" hint="Leave empty for no limit"><input className="adm-in" inputMode="numeric" value={f.perCustomerLimit} onChange={(e) => setF({ ...f, perCustomerLimit: e.target.value.replace(/\D/g, '') })} /></Field>
              <Field label="Starts" optional><input className="adm-in" type="datetime-local" value={f.startsAt} onChange={(e) => setF({ ...f, startsAt: e.target.value })} /></Field>
              <Field label="Ends" optional><input className="adm-in" type="datetime-local" value={f.expiresAt} onChange={(e) => setF({ ...f, expiresAt: e.target.value })} /></Field>
            </div>
            <Check label="Also gives free shipping" checked={f.freeShipping} onChange={(v) => setF({ ...f, freeShipping: v })} />
            <Check label="Working" hint="Turn off to pause this code." checked={f.isActive} onChange={(v) => setF({ ...f, isActive: v })} />
          </div>
          <div className="adm-actions"><button type="button" className="adm-btn" onClick={() => setF(null)}>Go back</button><button className="adm-btn pri" disabled={busy}>{busy ? 'Saving…' : 'Save coupon'}</button></div>
          </form>
        </Modal>
      )}
    </>
  );
}
