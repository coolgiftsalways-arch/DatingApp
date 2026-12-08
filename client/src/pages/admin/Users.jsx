import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useApp } from '../../AppContext.jsx';
import Avatar from '../../components/Avatar.jsx';
import Icon from '../../components/Icon.jsx';
import { fmtDate, fmtTime, inr, Pager } from './Admin.jsx';
import { useConfirm } from './Confirm.jsx';

const FILTERS = ['all', 'paid', 'premium', 'banned', 'admin', 'demo'];

function Tags({ u }) {
  return (
    <span className="tags">
      {u.isAdmin && <span className="tag admin">Admin</span>}
      {u.banned && <span className="tag banned">Banned</span>}
      {u.isPremium && <span className="tag premium">Premium</span>}
      {u.isPaid && !u.isPremium && <span className="tag paid">Paid</span>}
      {u.isBoosted && <span className="tag boost">Boosted</span>}
      {u.isDemo && <span className="tag demo">Demo</span>}
      {!u.isPaid && !u.banned && !u.isDemo && !u.isAdmin && <span className="tag free">Free</span>}
    </span>
  );
}

const PRODUCT = { chat: 'Chat unlock', premium: 'Premium', boost: 'Boost', superlikes: 'Super Likes' };

// One button with a short line underneath saying what it does.
function Action({ icon, title, text, onClick, danger }) {
  return (
    <button className={'action' + (danger ? ' danger' : '')} onClick={onClick}>
      <Icon name={icon} size={18} />
      <span><b>{title}</b><small>{text}</small></span>
    </button>
  );
}

// One member: details, payments and what an admin can do.
function UserPanel({ id, who, onClose, onChanged }) {
  const { me, toast } = useApp();
  const [confirmBox, ask] = useConfirm();
  const [d, setD] = useState(null);
  const load = () => api('/admin/users/' + id).then(setD).catch((e) => { toast(e.message); onClose(); });
  useEffect(() => { load(); }, [id]);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !document.querySelector('.modal') && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function act(action, done, question) {
    if (question && !(await ask(question))) return;
    try {
      await api(`/admin/users/${id}/action`, { method: 'POST', body: { action } });
      toast('✓ ' + done);
      load();
      onChanged();
    } catch (e) { toast(e.message); }
  }
  async function remove() {
    const ok = await ask({ title: `Delete ${d.user.name}'s account?`, text: 'Their profile, photos, matches and messages are removed for good. Payment records are kept. This cannot be undone.', ok: 'Yes, delete forever', danger: true, icon: 'trash' });
    if (!ok) return;
    try {
      await api('/admin/users/' + id, { method: 'DELETE' });
      toast('Account deleted');
      onChanged();
      onClose();
    } catch (e) { toast(e.message); }
  }

  const u = d?.user;
  const isMe = u && (u.id === me?.id || (who?.email && u.email === who.email));
  const first = u?.name.split(' ')[0];

  return (
    <div className="drawer-bg" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Member details">
        <button className="icon-btn drawer-close" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        {!d ? <div className="spinner" /> : (
          <>
            <div className="drawer-user">
              <Avatar user={u} size={64} />
              <div>
                <h2>{u.name}, {u.age}</h2>
                <small className="muted">{u.email}</small>
                <Tags u={u} />
              </div>
            </div>
            <dl className="facts">
              <dt>Joined</dt><dd>{fmtDate(u.createdAt)}</dd>
              <dt>Looking for</dt><dd>{u.gender}, interested in {u.interestedIn}</dd>
              {u.city && <><dt>City</dt><dd>{u.city}</dd></>}
              <dt>Chat</dt><dd>{u.isPaid ? 'Unlocked ✓' : 'Locked (has not paid)'}</dd>
              <dt>Premium</dt><dd>{u.isPremium ? `Active until ${fmtDate(u.premiumUntil)}` : 'No'}</dd>
              <dt>Extras left</dt><dd>⚡ {u.boosts} {u.boosts === 1 ? 'Boost' : 'Boosts'} · ⭐ {u.superLikes} Super Likes</dd>
              {u.bio && <><dt>Bio</dt><dd>{u.bio}</dd></>}
            </dl>
            <div className="mini-stats">
              <div><b>{d.counts.matches}</b><small>Matches</small></div>
              <div><b>{d.counts.messagesSent}</b><small>Messages</small></div>
              <div><b>{d.counts.likesGiven}</b><small>Likes given</small></div>
              <div><b>{d.counts.likesReceived}</b><small>Likes got</small></div>
            </div>

            {(d.counts.likesFromSamples > 0 || d.counts.matchesWithSamples > 0) && (
              <p className="muted small-note sample-note"><Icon name="info" size={14} /> {d.counts.likesFromSamples} of their likes and {d.counts.matchesWithSamples} of their matches are from sample profiles (made-up people from <code>npm run seed</code>).</p>
            )}
            <h3 className="drawer-h">Give a gift</h3>
            <div className="action-list">
              {u.isPaid
                ? <Action icon="lock" title="Lock chat again" text="Use this if a payment was refunded." onClick={() => act('revokeChat', 'Chat locked', { title: `Lock chat for ${first}?`, text: 'They will have to pay again to send messages.', ok: 'Lock chat', danger: true, icon: 'lock' })} />
                : <Action icon="unlock" title="Unlock chat for free" text="They can message their matches without paying." onClick={() => act('grantChat', 'Chat unlocked')} />}
              <Action icon="crown" title="Give 30 days of Premium" text={u.isPremium ? 'Adds 30 days on top of what they have.' : 'See who liked them, more Super Likes and more.'} onClick={() => act('premium30', '30 days of Premium added')} />
              {u.isPremium && <Action icon="x" title="End Premium now" text="Their Premium stops straight away." onClick={() => act('endPremium', 'Premium ended', { title: `End ${first}'s Premium?`, text: 'Premium stops right now. Nothing is refunded automatically.', ok: 'End Premium', danger: true, icon: 'crown' })} />}
              <Action icon="zap" title="Give 1 Boost" text="Puts their profile at the top for a while." onClick={() => act('boost', 'Boost added')} />
              <Action icon="star" title="Give 5 Super Likes" text="Extra Super Likes to stand out." onClick={() => act('superlikes5', '5 Super Likes added')} />
            </div>

            <h3 className="drawer-h">Admin access</h3>
            <div className="action-list">
              {u.isAdmin
                ? (u.adminFromEnv
                    ? <p className="muted small-note"><Icon name="info" size={14} /> This email is listed in ADMIN_EMAILS in server/.env, so it is always an admin.</p>
                    : isMe
                      ? <p className="muted small-note">This is you.</p>
                      : <Action icon="shield" title="Remove admin access" text="They go back to being a normal member." onClick={() => act('removeAdmin', 'Admin access removed', { title: `Remove ${first}'s admin access?`, ok: 'Remove access', danger: true, icon: 'shield' })} />)
                : <Action icon="shield" title="Make admin" text="They can open this panel with their own password." onClick={() => act('makeAdmin', `${first} is now an admin`, { title: `Make ${first} an admin?`, text: 'They will be able to see every member and payment, ban people and create discount codes.', ok: 'Make admin', icon: 'shield' })} />}
            </div>

            {!isMe && (
              <>
                <h3 className="drawer-h">Problems</h3>
                <div className="action-list">
                  {u.banned
                    ? <Action icon="unlock" title="Un-ban" text="They can log in and be seen again." onClick={() => act('unban', `${first} is un-banned`)} />
                    : <Action icon="shield" title="Ban" text="Logs them out and hides them from everyone. You can undo this." danger onClick={() => act('ban', `${first} is banned`, { title: `Ban ${first}?`, text: 'They are logged out straight away and nobody can see or message them. You can un-ban them later.', ok: 'Ban', danger: true, icon: 'shield' })} />}
                  <Action icon="trash" title="Delete account" text="Removes everything about them for good." danger onClick={remove} />
                </div>
              </>
            )}

            <h3 className="drawer-h">Payments</h3>
            {d.payments.length === 0 ? <p className="muted">{first} hasn't bought anything yet.</p> : (
              <table className="admin-table compact">
                <tbody>
                  {d.payments.map((p) => (
                    <tr key={p.id}>
                      <td className="nowrap">{fmtTime(p.at)}</td><td>{PRODUCT[p.product] || p.product}{p.coupon ? ` · ${p.coupon}` : ''}</td>
                      <td className="num">{inr(p.amount)}</td><td>{p.status === 'paid' ? <span className="tag paid">✓ Paid</span> : <span className="tag free">Didn't finish</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
      </aside>
      <div onClick={(e) => e.stopPropagation()}>{confirmBox}</div>
    </div>
  );
}

const FILTER_LABELS = { all: 'Everyone', paid: 'Paid for chat', premium: 'Premium', banned: 'Banned', admin: 'Admins', demo: 'Sample profiles' };

export default function Users({ who, initialFilter = 'all' }) {
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState(initialFilter);
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(null);

  const load = () => api(`/admin/users?q=${encodeURIComponent(query)}&filter=${filter}&page=${page}`).then(setData).catch(() => setData({ users: [], total: 0, page: 1, pages: 1 }));
  useEffect(() => { load(); }, [query, filter, page]);
  const closePanel = useCallback(() => setOpen(null), []);

  return (
    <div className="card admin-card">
      <div className="admin-toolbar column">
        <form onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(q.trim()); }} className="search">
          <Icon name="search" size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a name, email or city…" aria-label="Search members" />
          {query && <button type="button" className="btn ghost small" onClick={() => { setQ(''); setQuery(''); setPage(1); }}>Clear</button>}
          <button className="btn primary small">Search</button>
        </form>
        <div className="chips">
          {FILTERS.map((f) => <button key={f} className={'chip' + (filter === f ? ' active' : '')} onClick={() => { setFilter(f); setPage(1); }}>{FILTER_LABELS[f]}</button>)}
        </div>
      </div>
      {!data ? <div className="spinner" /> : (
        <>
          <p className="muted table-count">{data.total.toLocaleString('en-IN')} {data.total === 1 ? 'member' : 'members'}{query && <> matching “{query}”</>} · click anyone to see details</p>
          <div className="table-wrap">
            <table className="admin-table">
              <thead><tr><th>Member</th><th>Joined</th><th>Status</th><th /></tr></thead>
              <tbody>
                {data.users.map((u) => (
                  <tr key={u.id} className="clickable" onClick={() => setOpen(u.id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setOpen(u.id)}>
                    <td><div className="cell-user"><Avatar user={u} size={36} /><div><b>{u.name}, {u.age}</b><small>{u.email}</small></div></div></td>
                    <td className="nowrap">{fmtDate(u.createdAt)}</td>
                    <td><Tags u={u} /></td>
                    <td className="num"><span className="open-hint">Open <Icon name="arrowRight" size={14} /></span></td>
                  </tr>
                ))}
                {!data.users.length && <tr><td colSpan={4} className="empty-row">{query ? `Nobody matches “${query}”. Check the spelling or try part of their email.` : 'Nobody here yet.'}</td></tr>}
              </tbody>
            </table>
          </div>
          <Pager page={data.page} pages={data.pages} onPage={setPage} />
        </>
      )}
      {open && <UserPanel id={open} who={who} onClose={closePanel} onChanged={load} />}
    </div>
  );
}
