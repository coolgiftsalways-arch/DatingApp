import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../api.js';
import { useApp } from '../AppContext.jsx';
import { gradientFor } from '../colors.js';
import Icon from '../components/Icon.jsx';
import InstallBanner from '../components/InstallBanner.jsx';
import Modal from '../components/Modal.jsx';
import { getShowPref, setShowPref, getSeen, addSeen, clearSeen, savePendingLike } from '../guest.js';

const NUDGE_EVERY = 10; // ask visitors to sign up after this many profiles

function SwipeCard({ profile, top, onSwipe, flyOut, onMessage }) {
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef(0);

  const offset = flyOut === 'up' ? 0 : flyOut ? (flyOut === 'right' ? 700 : -700) : dx;
  const style = {
    transform: flyOut === 'up' ? 'translateY(-900px)' : `translateX(${offset}px) rotate(${offset / 18}deg)`,
    opacity: flyOut ? 0 : 1,
    transition: dragging ? 'none' : undefined,
    background: profile.photo ? `center / cover no-repeat url("${profile.photo}")` : gradientFor(profile.id),
  };

  const handlers = top && !flyOut ? {
    onPointerDown: (e) => { start.current = e.clientX; setDragging(true); e.currentTarget.setPointerCapture(e.pointerId); },
    onPointerMove: (e) => dragging && setDx(e.clientX - start.current),
    onPointerUp: () => {
      setDragging(false);
      if (Math.abs(dx) > 100) onSwipe(dx > 0);
      else setDx(0);
    },
  } : {};

  return (
    <div className={'profile-card' + (top ? ' top' : '')} style={style} {...handlers}>
      {!profile.photo && <div className="initial">{profile.name[0]}</div>}
      <div className="stamp like" style={{ opacity: Math.max(0, offset / 100) }}>LIKE</div>
      <div className="stamp nope" style={{ opacity: Math.max(0, -offset / 100) }}>NOPE</div>
      {flyOut === 'up' && <div className="stamp super">SUPER</div>}
      {(profile.superLiked || profile.boosted) && (
        <div className="card-tags">
          {profile.superLiked && <span className="card-tag super"><Icon name="star" size={13} fill="currentColor" /> Super Liked you</span>}
          {profile.boosted && <span className="card-tag boost"><Icon name="zap" size={13} fill="currentColor" /> Boosted</span>}
        </div>
      )}
      {profile.sentMessage && (
        <div className="card-note">
          <span className="card-note-head"><Icon name="chat" size={14} /> {profile.name} sent you a message</span>
          {profile.message ? <p>“{profile.message}”</p> : <p className="card-note-locked"><Icon name="lock" size={13} /> <span className="blur-line" /><span className="blur-line short" /></p>}
        </div>
      )}
      <div className="info">
        <h3>{profile.name}<span>{profile.age}</span></h3>
        {profile.city && <p className="city"><Icon name="pin" size={15} /> {profile.city}</p>}
        {profile.bio && <p className="bio">{profile.bio}</p>}
      </div>
      {top && onMessage && (
        <button className="card-msg-btn" onPointerDown={(e) => e.stopPropagation()} onClick={onMessage} title={`Message ${profile.name}`}>
          <Icon name="send" size={18} /> Message
        </button>
      )}
    </div>
  );
}

// guest = visitor without an account: browses public profiles, liking asks them to sign up.
export default function Discover({ guest = false }) {
  const { me, setMe, price, toast, setNewMatch, openPaywall, openCheckout, refreshLikes } = useApp();
  const navigate = useNavigate();
  const [profiles, setProfiles] = useState(null);
  const [flyOut, setFlyOut] = useState(null);
  const [show, setShow] = useState(getShowPref);
  const [nudge, setNudge] = useState(false);
  const [passed, setPassed] = useState(0);
  const [seedHint, setSeedHint] = useState(false);
  const recent = useRef([]); // ids just swiped, so recycled cards don't repeat straight away
  const [compose, setCompose] = useState(null); // profile being messaged
  const [note, setNote] = useState('');
  const loadingMore = useRef(false);
  const seenCount = useRef(0);
  const loadId = useRef(0); // bumps when "Show me" changes, so stale results are dropped

  const load = useCallback(async () => {
    if (loadingMore.current) return;
    loadingMore.current = true;
    const id = loadId.current;
    try {
      let { profiles: more, passed: passedCount = 0, seedHint: hint = false } = guest
        ? await api(`/browse?show=${show}&exclude=${getSeen().join(',')}`)
        : await api('/discover?skip=' + recent.current.join(','));
      // Visitors who have seen everyone start again from the top.
      if (guest && !more.length && getSeen().length) {
        clearSeen();
        more = (await api(`/browse?show=${show}&exclude=${recent.current.join(',')}`)).profiles;
      }
      if (id !== loadId.current) return;
      setPassed(passedCount);
      setSeedHint(hint);
      setProfiles((cur) => {
        const seen = new Set((cur || []).map((p) => p.id));
        return [...(cur || []), ...more.filter((p) => !seen.has(p.id))];
      });
    } catch (err) {
      toast(err.message);
      setProfiles((cur) => cur || []);
    } finally {
      loadingMore.current = false;
    }
  }, [toast, guest, show]);

  useEffect(() => { load(); }, [load]);

  // Deck is empty: bring back the people I passed on (or, for visitors, start over).
  async function startOver() {
    try {
      if (guest) clearSeen();
      else await api('/discover/reset', { method: 'POST' });
      loadId.current++;
      loadingMore.current = false;
      setProfiles(null);
      load();
    } catch (err) {
      toast(err.message);
    }
  }

  function changeShow(v) {
    if (v === show) return;
    setShowPref(v);
    clearSeen();
    loadId.current++;
    loadingMore.current = false;
    setProfiles(null);
    setShow(v);
  }

  const swipe = useCallback(async (liked, noteText, superLike = false) => {
    const p = profiles?.[0];
    if (!p || flyOut) return;

    if (superLike && !guest && me.superLikesLeft <= 0) {
      openCheckout('superlikes', `You're out of Super Likes for today. Get 5 more to stand out to ${p.name}.`);
      return;
    }
    if (guest && liked) {
      // Keep the like and send them to signup; it's applied once they have an account.
      savePendingLike(p);
      navigate('/signup', { state: { likeName: p.name } });
      return;
    }

    setFlyOut(superLike ? 'up' : liked ? 'right' : 'left');
    recent.current = [...recent.current, p.id].slice(-8);
    if (guest) {
      addSeen(p.id);
      if (++seenCount.current % NUDGE_EVERY === 0) setNudge(true);
    }
    setTimeout(() => {
      setFlyOut(null);
      setProfiles((cur) => {
        const rest = cur.slice(1);
        if (rest.length < 3) load();
        return rest;
      });
    }, 280);
    if (guest) return;
    try {
      const { match, messageSent, me: updated } = await api('/swipe', { method: 'POST', body: { targetId: p.id, liked, note: noteText, superLike } });
      if (updated) setMe(updated);
      if (superLike && !match) toast(`⭐ You Super Liked ${p.name}!`);
      if (match) setNewMatch(match);
      if (p.superLiked || match) refreshLikes();
      else if (messageSent) toast(`💬 Message sent! If ${p.name} likes you back, you'll match.`);
    } catch (err) {
      toast(err.message);
    }
  }, [profiles, flyOut, guest, navigate, load, setNewMatch, toast, me, setMe, openCheckout, refreshLikes]);

  // "Message before matching": free users see the unlock screen, paid users write a note.
  function messageTop() {
    const p = profiles?.[0];
    if (!p) return;
    if (guest) return navigate('/signup', { state: { likeName: p.name } });
    if (!me.isPaid) return openPaywall(`Message ${p.name} now, before you even match. Unlock chat once for ₹${price}.`);
    setNote('');
    setCompose(p);
  }
  function sendNote(e) {
    e.preventDefault();
    if (!note.trim()) return;
    setCompose(null);
    swipe(true, note.trim());
  }

  // Re-render now and then so the boost countdown stays right.
  const [, tick] = useState(0);
  useEffect(() => {
    if (!me?.boostUntil) return;
    const t = setInterval(() => tick((x) => x + 1), 30000);
    return () => clearInterval(t);
  }, [me?.boostUntil]);

  // Boost: use one I have, or buy one.
  const boostLeft = me?.boostUntil ? Math.max(0, Math.ceil((new Date(me.boostUntil) - Date.now()) / 6e4)) : 0;
  async function boost() {
    if (guest) return navigate('/signup');
    if (boostLeft) return toast(`⚡ You're boosted for ${boostLeft} more min`);
    if (!me.boosts) return openCheckout('boost', 'Be one of the first profiles people see for the next 30 minutes.');
    try {
      setMe((await api('/boost', { method: 'POST' })).user);
      toast('⚡ Boosted! You are at the front for 30 minutes.');
    } catch (err) {
      toast(err.message);
    }
  }

  // Desktop: ← pass, → like, ↑ super like
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest('input, textarea, select') || document.querySelector('.modal')) return;
      if (e.key === 'ArrowLeft') swipe(false);
      if (e.key === 'ArrowRight') swipe(true);
      if (e.key === 'ArrowUp' && !guest) { e.preventDefault(); swipe(true, undefined, true); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [swipe, guest]);

  const visible = (profiles || []).slice(0, 3);
  return (
    <div className="discover">
      {guest ? (
        <div className="show-me">
          <span>Show me</span>
          {['women', 'men', 'everyone'].map((v) => (
            <button key={v} className={'chip' + (show === v ? ' active' : '')} onClick={() => changeShow(v)}>{v}</button>
          ))}
        </div>
      ) : (
        <InstallBanner />
      )}

      <div className="deck">
        {profiles === null ? (
          <div className="deck-loading"><span className="spinner" /></div>
        ) : visible.length === 0 ? (
          <div className="deck-empty">
            <div className="deck-empty-icon"><Icon name="users" size={34} /></div>
            {guest ? (
              <>
                <h3>You've seen everyone for now</h3>
                <p>Create a free account to like people, match and chat.</p>
                <Link className="btn primary" to="/signup">Sign up free</Link>
                <button className="btn ghost small" onClick={startOver}><Icon name="refresh" size={16} /> Browse again</button>
              </>
            ) : (
              <>
                <h3>You're all caught up</h3>
                {seedHint && <p className="demo-note">Testing on your PC? Run <b>npm run seed</b> to add 40 demo profiles.</p>}
                <p>{passed ? `You've seen everyone for now. Want another look at the ${passed} ${passed === 1 ? 'person' : 'people'} you passed on?` : 'Check back soon. New people join every day.'}</p>
                {passed > 0 && <button className="btn primary" onClick={startOver}><Icon name="refresh" size={16} /> See them again</button>}
                <Link className="btn ghost small" to="/matches"><Icon name="heart" size={16} /> View your matches</Link>
              </>
            )}
          </div>
        ) : (
          [...visible].reverse().map((p, i, arr) => (
            <SwipeCard key={p.id} profile={p} top={i === arr.length - 1} flyOut={i === arr.length - 1 ? flyOut : null} onSwipe={swipe} onMessage={messageTop} />
          ))
        )}
      </div>

      <div className="actions">
        <button className="round nope" title="Pass (←)" onClick={() => swipe(false)} disabled={!visible.length}><Icon name="x" size={30} stroke={2.5} /></button>
        {!guest && (
          <button className="round star" title="Super Like (↑)" onClick={() => swipe(true, undefined, true)} disabled={!visible.length}>
            <Icon name="star" size={24} fill="currentColor" stroke={0} />
            {me.superLikesLeft > 0 && <span className="round-count">{me.superLikesLeft}</span>}
          </button>
        )}
        <button className="round msg" title="Send a message" onClick={messageTop} disabled={!visible.length}><Icon name="send" size={24} /></button>
        <button className="round like" title="Like (→)" onClick={() => swipe(true)} disabled={!visible.length}><Icon name="heart" size={30} fill="currentColor" stroke={0} /></button>
        {!guest && (
          <button className={'round boost' + (boostLeft ? ' on' : '')} title={boostLeft ? `Boosted: ${boostLeft} min left` : 'Boost'} onClick={boost}>
            <Icon name="zap" size={22} fill={boostLeft ? 'currentColor' : 'none'} />
            {boostLeft ? <span className="round-count">{boostLeft}m</span> : me.boosts > 0 && <span className="round-count">{me.boosts}</span>}
          </button>
        )}
      </div>
      <p className="key-hint">Tip: use <kbd>←</kbd> <kbd>→</kbd>{!guest && <> and <kbd>↑</kbd> for a Super Like</>} on your keyboard</p>

      {compose && (
        <Modal open onClose={() => setCompose(null)}>
          <div className="modal-icon"><Icon name="send" size={26} /></div>
          <h2>Message {compose.name}</h2>
          <p className="muted">This also likes them. They'll see your message on your card, and you match as soon as they like you back.</p>
          <form className="note-form" onSubmit={sendNote}>
            <textarea autoFocus maxLength={300} rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder={`Say something nice to ${compose.name}…`} />
            <button className="btn primary block" disabled={!note.trim()}><Icon name="send" size={16} /> Send & like</button>
          </form>
          <button className="link muted" onClick={() => setCompose(null)}>Cancel</button>
        </Modal>
      )}

      {guest && (
        <Modal open={nudge} onClose={() => setNudge(false)}>
          <div className="modal-icon"><Icon name="heart" size={28} fill="currentColor" stroke={0} /></div>
          <h2>Like what you see?</h2>
          <p className="muted">Create a free account to like people, get matches and chat.</p>
          <Link className="btn primary block" to="/signup">Sign up free</Link>
          <Link className="btn ghost block" to="/login">I have an account</Link>
          <button className="link muted" onClick={() => setNudge(false)}>Keep browsing</button>
        </Modal>
      )}
    </div>
  );
}
