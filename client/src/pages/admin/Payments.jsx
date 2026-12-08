import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { fmtTime, inr, Pager, PRODUCT_NAMES } from './Admin.jsx';

const VIA = { razorpay: 'Razorpay', demo: 'Test payment', coupon: 'Free with code' };
const FILTERS = [['paid', 'Paid', 'Money received'], ['created', "Didn't finish", 'Opened the payment window but never paid'], ['all', 'Everything', '']];

export default function Payments() {
  const [status, setStatus] = useState('paid');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  useEffect(() => { setData(null); api(`/admin/payments?status=${status}&page=${page}`).then(setData).catch(() => setData({ payments: [], total: 0, page: 1, pages: 1 })); }, [status, page]);
  const hint = FILTERS.find((f) => f[0] === status)[2];

  return (
    <div className="card admin-card">
      <div className="admin-toolbar">
        <div className="chips">
          {FILTERS.map(([k, l]) => (
            <button key={k} className={'chip' + (status === k ? ' active' : '')} onClick={() => { setStatus(k); setPage(1); }}>{l}</button>
          ))}
        </div>
        {hint && <small className="muted">{hint}</small>}
      </div>
      {!data ? <div className="spinner" /> : (
        <>
          <p className="muted table-count">{data.total.toLocaleString('en-IN')} {data.total === 1 ? 'payment' : 'payments'}</p>
          <div className="table-wrap">
            <table className="admin-table">
              <thead><tr><th>When</th><th>Who</th><th>Bought</th><th className="num">Amount</th><th>Discount code</th><th>Paid with</th><th>Result</th></tr></thead>
              <tbody>
                {data.payments.map((p) => (
                  <tr key={p.id}>
                    <td className="nowrap">{fmtTime(p.at)}</td>
                    <td>{p.user ? <><b>{p.user.name}</b><small className="block muted">{p.user.email}</small></> : <span className="muted">Account deleted</span>}</td>
                    <td>{PRODUCT_NAMES[p.product] || p.product}</td>
                    <td className="num"><b>{inr(p.amount)}</b>{p.discount > 0 && <small className="block muted">saved {inr(p.discount)}</small>}</td>
                    <td>{p.coupon ? <span className="code">{p.coupon}</span> : <span className="muted">—</span>}</td>
                    <td title={p.paymentId || p.orderId}>{VIA[p.provider] || p.provider}</td>
                    <td>{p.status === 'paid' ? <span className="tag paid">✓ Paid</span> : <span className="tag free">Didn't finish</span>}</td>
                  </tr>
                ))}
                {!data.payments.length && <tr><td colSpan={7} className="empty-row">{status === 'created' ? 'Nobody left a payment unfinished. 🎉' : 'No payments yet. They will show up here as soon as someone buys something.'}</td></tr>}
              </tbody>
            </table>
          </div>
          <Pager page={data.page} pages={data.pages} onPage={setPage} />
        </>
      )}
    </div>
  );
}
