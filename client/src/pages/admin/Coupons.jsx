import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useApp } from '../../AppContext.jsx';
import Icon from '../../components/Icon.jsx';
import { fmtDate, inr, PRODUCT_NAMES } from './Admin.jsx';
import { useConfirm } from './Confirm.jsx';

const BLANK = { code: '', percentOff: 20, maxUses: '', days: '', products: [] };
const QUICK = [10, 20, 30, 50, 100];

export default function Coupons() {
  const { toast, products } = useApp();
  const [confirmBox, ask] = useConfirm();
  const [list, setList] = useState(null);
  const [form, setForm] = useState(BLANK);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => api('/admin/coupons').then((d) => setList(d.coupons)).catch(() => setList([]));
  useEffect(() => { load(); }, []);

  async function create(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api('/admin/coupons', { method: 'POST', body: form });
      toast(`🏷️ ${form.code} is ready to share`);
      setForm(BLANK);
      load();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  const toggleProduct = (p) => setForm((f) => ({ ...f, products: f.products.includes(p) ? f.products.filter((x) => x !== p) : [...f.products, p] }));
  async function setActive(c, active) {
    await api('/admin/coupons/' + c.code, { method: 'PATCH', body: { active } });
    toast(active ? `${c.code} works again` : `${c.code} is paused`);
    load();
  }
  async function remove(c) {
    const ok = await ask({ title: `Delete ${c.code}?`, text: 'Customers will not be able to use this code any more. Past payments that used it stay in the records.', ok: 'Delete code', danger: true, icon: 'trash' });
    if (!ok) return;
    await api('/admin/coupons/' + c.code, { method: 'DELETE' });
    toast(`${c.code} deleted`);
    load();
  }
  function copy(code) {
    navigator.clipboard?.writeText(code).then(() => toast(`Copied ${code}`), () => {});
  }
  const expired = (c) => c.expiresAt && new Date(c.expiresAt) < new Date();
  const usedUp = (c) => c.maxUses && c.uses >= c.maxUses;
  const pct = Math.min(100, Math.max(0, Number(form.percentOff) || 0));
  const previewKeys = form.products.length ? form.products : Object.keys(PRODUCT_NAMES);

  return (
    <div className="coupon-layout">
      <form className="card form coupon-create" onSubmit={create}>
        <h3 className="card-title"><Icon name="plus" size={18} /> Create a discount code</h3>
        <label>
          Code customers type
          <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '') })} placeholder="e.g. DIWALI20" maxLength={30} required />
          <small className="help">Letters and numbers only, like FRIENDS10.</small>
        </label>
        <div>
          <span className="field-label">How much off?</span>
          <div className="chips">
            {QUICK.map((q) => <button type="button" key={q} className={'chip' + (pct === q ? ' active' : '')} onClick={() => setForm({ ...form, percentOff: q })}>{q === 100 ? 'Free' : `${q}%`}</button>)}
            <label className="pct-input"><input type="number" min="1" max="100" value={form.percentOff} onChange={(e) => setForm({ ...form, percentOff: e.target.value })} required aria-label="Percent off" />%</label>
          </div>
        </div>
        <div>
          <span className="field-label">Works on</span>
          <div className="chips">
            <button type="button" className={'chip' + (!form.products.length ? ' active' : '')} onClick={() => setForm({ ...form, products: [] })}>Everything</button>
            {Object.entries(PRODUCT_NAMES).map(([k, l]) => <button type="button" key={k} className={'chip' + (form.products.includes(k) ? ' active' : '')} onClick={() => toggleProduct(k)}>{l}</button>)}
          </div>
        </div>
        <div className="row">
          <label>How many people can use it?<input type="number" min="0" value={form.maxUses} onChange={(e) => setForm({ ...form, maxUses: e.target.value })} placeholder="No limit" /></label>
          <label>Stops working after (days)<input type="number" min="0" value={form.days} onChange={(e) => setForm({ ...form, days: e.target.value })} placeholder="Never" /></label>
        </div>
        {products && pct > 0 && (
          <div className="price-preview">
            <small>Customers will pay:</small>
            {previewKeys.filter((k) => products[k]).map((k) => {
              const was = products[k].price;
              const now = Math.round(was * (100 - pct)) / 100;
              return <div key={k}><span>{PRODUCT_NAMES[k]}</span><span><s>{inr(was)}</s> <b>{now ? inr(now) : 'Free'}</b></span></div>;
            })}
          </div>
        )}
        <button className="btn primary block" disabled={busy}>{busy ? 'Creating…' : 'Create code'}</button>
        {error && <p className="error">{error}</p>}
      </form>

      <div className="card admin-card">
        <h3 className="card-title">Your codes</h3>
        {!list ? <div className="spinner" /> : !list.length ? (
          <div className="empty-box"><Icon name="tag" size={28} /><p>No discount codes yet.<br />Create one on the left and share it on Instagram, WhatsApp or anywhere.</p></div>
        ) : (
          <div className="table-wrap">
            <table className="admin-table">
              <thead><tr><th>Code</th><th className="num">Off</th><th>Works on</th><th>Used</th><th>Status</th><th /></tr></thead>
              <tbody>
                {list.map((c) => (
                  <tr key={c.code}>
                    <td><button className="code copyable" onClick={() => copy(c.code)} title="Copy code">{c.code} <Icon name="copy" size={13} /></button></td>
                    <td className="num">{c.percentOff === 100 ? 'Free' : `${c.percentOff}%`}</td>
                    <td>{c.products.length ? c.products.map((p) => PRODUCT_NAMES[p] || p).join(', ') : 'Everything'}</td>
                    <td className="nowrap">{c.uses} {c.maxUses ? `of ${c.maxUses}` : (c.uses === 1 ? 'time' : 'times')}<small className="block muted">{c.expiresAt ? `ends ${fmtDate(c.expiresAt)}` : 'no end date'}</small></td>
                    <td>
                      {!c.active ? <span className="tag free">Paused</span> : expired(c) ? <span className="tag banned">Ended</span> : usedUp(c) ? <span className="tag banned">All used</span> : <span className="tag paid">Working</span>}
                    </td>
                    <td className="num nowrap">
                      <button className="btn ghost small" onClick={() => setActive(c, !c.active)}>{c.active ? 'Pause' : 'Turn on'}</button>{' '}
                      <button className="icon-btn" title="Delete code" aria-label={`Delete ${c.code}`} onClick={() => remove(c)}><Icon name="trash" size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {confirmBox}
    </div>
  );
}
