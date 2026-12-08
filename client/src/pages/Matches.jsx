import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../api.js';
import { useApp } from '../AppContext.jsx';
import { gradientFor } from '../colors.js';
import Avatar from '../components/Avatar.jsx';
import Icon from '../components/Icon.jsx';
import Chat from './Chat.jsx';

// All of my matches, kept fresh when messages or new matches arrive.
function useMatches(activeId) {
  const { me, socket, newMatch } = useApp();
  const [matches, setMatches] = useState(null);
  useEffect(() => {
    const load = () => api('/matches').then((d) => setMatches(d.matches)).catch(() => setMatches([]));
    load();
    socket?.on('message', load);
    socket?.on('match', load);
    return () => { socket?.off('message', load); socket?.off('match', load); };
  }, [socket, newMatch, me?.isPaid, activeId]);
  return matches;
}

function MatchList({ matches, activeId }) {
  const { me, price, openPaywall } = useApp();
  return (
    <>
      <div className="conv-head"><h2>Messages</h2>{matches?.length ? <span className="count">{matches.length}</span> : null}</div>
      {!me.isPaid && (
        <div className="unlock-banner">
          <Icon name="lock" size={20} />
          <div><b>Chat is locked</b><small>Pay once to message all your matches.</small></div>
          <button className="btn primary small" onClick={openPaywall}>₹{price}</button>
        </div>
      )}
      {matches?.length === 0 && (
        <div className="empty-small">
          <Icon name="heart" size={28} />
          <p>No matches yet.<br />Keep swiping, they're out there!</p>
          <Link className="btn ghost small" to="/">Discover people</Link>
        </div>
      )}
      <ul className="match-list">
        {matches?.map((m) => (
          <li key={m.id}>
            <Link to={'/chat/' + m.id} className={m.id === activeId ? 'active' : ''}>
              <Avatar user={m.user} size={48} />
              <div className="match-text">
                <b>{m.user.name}, {m.user.age}</b>
                <small>{m.lastMessage || 'New match. Say hi! 👋'}</small>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

// One person you matched with, as a photo card.
function MatchCard({ m }) {
  const { me, price, openPaywall } = useApp();
  const navigate = useNavigate();
  const u = m.user;
  const locked = !me.isPaid;
  const hasLockedMsg = locked && m.lastMessage;
  const open = () => (locked ? openPaywall() : navigate('/chat/' + m.id));

  return (
    <article className="match-card" onClick={open} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && open()}>
      <div className="match-photo" style={u.photo ? { backgroundImage: `url("${u.photo}")` } : { background: gradientFor(u.id) }}>
        {!u.photo && <span className="match-initial">{u.name[0]}</span>}
        <span className="matched-pill"><Icon name="heart" size={13} fill="currentColor" /> Matched</span>
        {hasLockedMsg && <span className="msg-pill"><Icon name="chat" size={13} /><span className="pill-text"> 1 new</span></span>}
        <div className="match-photo-info">
          <b>{u.name}, {u.age}</b>
          {u.city && <span><Icon name="pin" size={12} /> {u.city}</span>}
        </div>
      </div>
      <div className="match-card-foot">
        {hasLockedMsg && <div className="locked-msg" title="Unlock chat to read"><Icon name="lock" size={13} /><span className="blur-line" /><span className="blur-line short" /></div>}
        {!locked && m.lastMessage && <p className="last-msg">{m.lastMessage}</p>}
        {locked ? (
          <button className="btn primary block small" onClick={(e) => { e.stopPropagation(); openPaywall(); }}>
            <Icon name="lock" size={15} /> {hasLockedMsg ? 'Read message' : 'Unlock chat'}<span className="btn-price"> · ₹{price}</span>
          </button>
        ) : (
          <Link className="btn ghost block small" to={'/chat/' + m.id} onClick={(e) => e.stopPropagation()}>
            <Icon name="chat" size={15} /> Message
          </Link>
        )}
      </div>
    </article>
  );
}

function MatchGrid({ matches }) {
  const { me, price, openPaywall } = useApp();
  if (!matches) return <div className="conv-empty"><div className="spinner" /></div>;
  if (!matches.length) {
    return (
      <div className="conv-empty">
        <div className="conv-empty-icon"><Icon name="heart" size={36} /></div>
        <h3>No matches yet</h3>
        <p className="muted">When someone you liked likes you back, they show up here.</p>
        <Link className="btn primary" to="/">Discover people</Link>
      </div>
    );
  }
  const waiting = matches.filter((m) => m.lastMessage).length;

  return (
    <div className="match-grid-page">
      <div className="match-grid-head">
        <div>
          <h2>Your matches <span className="count">{matches.length}</span></h2>
          <p className="muted">{me.isPaid ? 'Tap anyone to start chatting.' : 'You liked each other. Unlock chat to start talking.'}</p>
        </div>
      </div>

      {!me.isPaid && (
        <div className="unlock-hero">
          <div className="stack">
            {matches.slice(0, 4).map((m) => <Avatar key={m.id} user={m.user} size={46} />)}
            {matches.length > 4 && <span className="stack-more">+{matches.length - 4}</span>}
          </div>
          <div className="unlock-hero-text">
            <b>{matches.length} {matches.length === 1 ? 'person wants' : 'people want'} to talk to you 💘</b>
            <small>{waiting ? `${waiting} sent you a message. ` : ''}Pay ₹{price} once to chat with all of them. No subscription.</small>
          </div>
          <button className="btn white" onClick={openPaywall}><Icon name="unlock" size={17} /> Unlock for ₹{price}</button>
        </div>
      )}

      <div className="match-grid">
        {matches.map((m) => <MatchCard key={m.id} m={m} />)}
      </div>
    </div>
  );
}

// /matches: your match cards (with the message list beside them on desktop).
// /chat/:id: the conversation. On phones only one of them shows at a time.
export default function Messages() {
  const { id } = useParams();
  const matches = useMatches(id);
  return (
    <div className={'messages-page' + (id ? ' has-chat' : '')}>
      <aside className="conv-list"><MatchList matches={matches} activeId={id} /></aside>
      <section className="conv-pane">
        {id ? <Chat key={id} /> : <MatchGrid matches={matches} />}
      </section>
    </div>
  );
}
