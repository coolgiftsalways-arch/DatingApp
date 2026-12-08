import { useState } from 'react';
import { Link } from 'react-router';
import Logo from '../../components/Logo.jsx';
import Icon from '../../components/Icon.jsx';
import Overview from './Overview.jsx';
import Users from './Users.jsx';
import Payments from './Payments.jsx';
import Coupons from './Coupons.jsx';
import Help from './Help.jsx';
import Samples from './Samples.jsx';
import AddProfiles from './AddProfiles.jsx';

const SECTIONS = [
  { key: 'overview', label: 'Dashboard', icon: 'chart', title: 'Dashboard', sub: 'How SparkMatch is doing at a glance.' },
  { key: 'users', label: 'Members', icon: 'users', title: 'Members', sub: 'Find anyone who signed up. Click a person to see details or take action.' },
  { key: 'payments', label: 'Payments', icon: 'card', title: 'Payments', sub: 'Every purchase on the site, newest first.' },
  { key: 'coupons', label: 'Discount codes', icon: 'tag', title: 'Discount codes', sub: 'Create codes that give customers money off.' },
  { key: 'samples', label: 'Sample profiles', icon: 'sparkles', title: 'Sample profiles & likes', sub: 'Where members\u2019 likes and messages come from, and the test profiles you control.' },
  { key: 'add', label: 'Add profiles', icon: 'plus', title: 'Add sample profiles', sub: 'Make test profiles: many at once by age and gender, or one by hand with a photo.' },
  { key: 'help', label: 'Help', icon: 'info', title: 'Help', sub: 'Quick answers for common admin jobs.' },
];

// The admin panel: sidebar + one section at a time.
export default function Admin({ who, onLogout }) {
  const [tab, setTab] = useState('overview');
  const [usersFilter, setUsersFilter] = useState('all');
  const [menu, setMenu] = useState(false);
  const current = SECTIONS.find((s) => s.key === tab);
  const go = (k, filter) => { if (k === 'users') setUsersFilter(filter || 'all'); setTab(k); setMenu(false); window.scrollTo(0, 0); };

  return (
    <div className={'admin-shell' + (menu ? ' menu-open' : '')}>
      <header className="admin-topbar">
        <button className="icon-btn" onClick={() => setMenu(true)} aria-label="Open menu"><Icon name="menu" /></button>
        <b>{current.label}</b>
        <span className="tag admin">Admin</span>
      </header>
      <div className="admin-scrim" onClick={() => setMenu(false)} />
      <aside className="admin-side">
        <div className="admin-brand"><Logo size={30} /><span className="tag admin">Admin</span></div>
        <nav className="admin-nav">
          {SECTIONS.map((s) => (
            <button key={s.key} className={tab === s.key ? 'active' : ''} onClick={() => go(s.key)} aria-current={tab === s.key ? 'page' : undefined}>
              <Icon name={s.icon} size={19} /> <span>{s.label}</span>
            </button>
          ))}
        </nav>
        <div className="admin-side-foot">
          <div className="admin-who">
            <div className="admin-avatar">{(who.name || '?')[0].toUpperCase()}</div>
            <div><b>{who.name}</b><small>Logged in as admin</small></div>
          </div>
          <Link to="/" className="btn ghost block small"><Icon name="eye" size={15} /> View website</Link>
          {who.via !== 'site' && <button className="btn ghost block small" onClick={onLogout}><Icon name="logout" size={15} /> Log out</button>}
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-page-head">
          <h1>{current.title}</h1>
          <p className="muted">{current.sub}</p>
        </header>
        {tab === 'overview' && <Overview go={go} who={who} />}
        {tab === 'users' && <Users who={who} initialFilter={usersFilter} key={usersFilter} />}
        {tab === 'payments' && <Payments />}
        {tab === 'coupons' && <Coupons />}
        {tab === 'samples' && <Samples />}
        {tab === 'add' && <AddProfiles go={go} />}
        {tab === 'help' && <Help go={go} />}
      </main>
    </div>
  );
}

export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
export const fmtTime = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');
export const inr = (n) => { const v = Number(n || 0); return '₹' + v.toLocaleString('en-IN', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }); };
export const PRODUCT_NAMES = { chat: 'Chat unlock', premium: 'Premium (30 days)', boost: 'Boost', superlikes: '5 Super Likes' };

export function Pager({ page, pages, onPage }) {
  if (pages <= 1) return null;
  return (
    <div className="pager">
      <button className="btn ghost small" disabled={page <= 1} onClick={() => onPage(page - 1)}><Icon name="arrowLeft" size={15} /> Previous</button>
      <span>Page {page} of {pages}</span>
      <button className="btn ghost small" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next <Icon name="arrowRight" size={15} /></button>
    </div>
  );
}
