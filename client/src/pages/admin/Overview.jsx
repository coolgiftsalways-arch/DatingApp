import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import Icon from '../../components/Icon.jsx';
import { inr, PRODUCT_NAMES } from './Admin.jsx';
const shortDay = (k) => new Date(k + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

// One series of daily columns with a hover tooltip and a table view.
function DailyChart({ title, data, valueKey, format = (v) => v }) {
  const [hover, setHover] = useState(null);
  const [table, setTable] = useState(false);
  const values = data.map((d) => d[valueKey]);
  const max = Math.max(...values, 0);
  const niceMax = max <= 0 ? 1 : (() => { const p = 10 ** Math.floor(Math.log10(max)); const m = [1, 2, 2.5, 5, 10].find((x) => x * p >= max); return m * p; })();
  const ticks = [0, niceMax / 2, niceMax];
  const total = values.reduce((a, b) => a + b, 0);
  const peak = values.indexOf(max);

  return (
    <div className="card chart-card">
      <div className="chart-head">
        <div>
          <h3>{title}</h3>
          <small className="muted">Last 14 days · {format(total)} in total</small>
        </div>
        <button className="link small-link" onClick={() => setTable(!table)}>{table ? 'Show chart' : 'Show table'}</button>
      </div>
      {table ? (
        <table className="admin-table compact">
          <thead><tr><th>Day</th><th className="num">{title}</th></tr></thead>
          <tbody>{data.map((d) => <tr key={d.date}><td>{shortDay(d.date)}</td><td className="num">{format(d[valueKey])}</td></tr>)}</tbody>
        </table>
      ) : (
        <div className="chart" onMouseLeave={() => setHover(null)}>
          <div className="chart-y">{[...ticks].reverse().map((t) => <span key={t}>{format(t)}</span>)}</div>
          <div className="chart-plot">
            {ticks.map((t) => <div key={t} className="gridline" style={{ bottom: `${(t / niceMax) * 100}%` }} />)}
            {data.map((d, i) => {
              const v = d[valueKey];
              return (
                <div key={d.date} className={'col' + (hover === i ? ' hover' : '')} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0}
                  aria-label={`${shortDay(d.date)}: ${format(v)}`}>
                  {v > 0 && <div className="bar" style={{ height: `${(v / niceMax) * 100}%` }} />}
                  {i === peak && max > 0 && hover === null && <span className="bar-label" style={{ bottom: `${(v / niceMax) * 100}%` }}>{format(v)}</span>}
                  {hover === i && (
                    <div className="tip" style={{ bottom: `${Math.min(80, (v / niceMax) * 100) + 6}%` }}>
                      <b>{format(v)}</b><small>{shortDay(d.date)}</small>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="chart-x">
            {data.map((d, i) => <span key={d.date}>{(data.length - 1 - i) % 3 === 0 ? shortDay(d.date) : ''}</span>)}
          </div>
        </div>
      )}
    </div>
  );
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function Overview({ go, who }) {
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api('/admin/stats').then(setS).catch((e) => setError(e.message)); }, []);
  if (error) return <p className="error">{error}</p>;
  if (!s) return <div className="conv-empty"><div className="spinner" /></div>;

  const n = (v) => Number(v || 0).toLocaleString('en-IN');
  const tiles = [
    { icon: 'card', label: 'Money earned (last 30 days)', value: inr(s.revenue.last30), sub: `${inr(s.revenue.today)} today · ${inr(s.revenue.total)} since the start`, to: 'payments' },
    { icon: 'users', label: 'Members', value: n(s.users), sub: `${n(s.newToday)} joined today · ${n(s.new7d)} this week`, to: 'users' },
    { icon: 'unlock', label: 'Paid to chat', value: n(s.chatUsers), sub: s.users ? `${Math.round((s.chatUsers / s.users) * 100)}% of members have paid` : 'No members yet', to: 'users' },
    { icon: 'crown', label: 'Premium members', value: n(s.premium), sub: `${n(s.boosted)} boosted right now`, to: 'users' },
    { icon: 'heart', label: 'Matches made', value: n(s.matches), sub: `${n(s.messages)} messages sent`, to: null },
    { icon: 'shield', label: 'Banned members', value: n(s.banned), sub: `${n(s.demoUsers)} sample profiles`, to: 'users' },
  ];

  return (
    <>
      <div className="card hello">
        <div>
          <h2>{greeting()}{who?.name && !who.name.includes('@') ? `, ${who.name.split(' ')[0]}` : ''} 👋</h2>
          <p>
            Today <b>{n(s.newToday)}</b> {s.newToday === 1 ? 'person' : 'people'} joined and you earned <b>{inr(s.revenue.today)}</b>.
            {s.startedNotPaid > 0 && <> <b>{n(s.startedNotPaid)}</b> {s.startedNotPaid === 1 ? 'person' : 'people'} started paying this week but didn't finish.</>}
          </p>
        </div>
        <div className="hello-actions">
          <button className="btn primary small" onClick={() => go('coupons')}><Icon name="tag" size={15} /> Make a discount code</button>
          <button className="btn ghost small" onClick={() => go('users')}><Icon name="search" size={15} /> Find a member</button>
        </div>
      </div>
      {s.revenue.includesDemo && <p className="demo-note admin-note"><Icon name="info" size={14} /> Test mode: these numbers include practice payments (no real money changed hands).</p>}
      <div className="stat-grid">
        {tiles.map((t) => {
          const Tag = t.to ? 'button' : 'div';
          return (
            <Tag key={t.label} className={'card stat' + (t.to ? ' clickable' : '')} onClick={t.to ? () => go(t.to) : undefined}>
              <span className="stat-icon"><Icon name={t.icon} size={18} /></span>
              <small>{t.label}</small>
              <b>{t.value}</b>
              <span>{t.sub}</span>
            </Tag>
          );
        })}
      </div>
      <div className="chart-grid">
        <DailyChart title="Money earned" data={s.daily} valueKey="revenue" format={inr} />
        <DailyChart title="New members" data={s.daily} valueKey="signups" />
      </div>
      <div className="card">
        <h3 className="card-title">What people buy</h3>
        <table className="admin-table">
          <thead><tr><th>Product</th><th className="num">Earned</th><th className="num">Share</th></tr></thead>
          <tbody>
            {Object.keys(PRODUCT_NAMES).map((k) => {
              const v = s.revenue.byProduct[k] || 0;
              return <tr key={k}><td>{PRODUCT_NAMES[k]}</td><td className="num">{inr(v)}</td><td className="num">{s.revenue.total ? Math.round((v / s.revenue.total) * 100) : 0}%</td></tr>;
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
