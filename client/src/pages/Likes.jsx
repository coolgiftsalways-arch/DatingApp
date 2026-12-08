import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../AppContext.jsx';
import { gradientFor } from '../colors.js';
import Icon from '../components/Icon.jsx';

// "Likes you": everyone sees how many; Premium sees who, and can like back for an instant match.
export default function Likes() {
  const { me, products, openCheckout, setNewMatch, refreshLikes, toast } = useApp();
  const [data, setData] = useState(null);

  const load = () => api('/likes').then(setData).catch(() => setData({ count: 0, profiles: null }));
  useEffect(() => { load(); }, [me.isPremium]);

  async function answer(p, liked) {
    setData((d) => ({ count: d.count - 1, profiles: d.profiles.filter((x) => x.id !== p.id) }));
    try {
      const { match } = await api('/swipe', { method: 'POST', body: { targetId: p.id, liked } });
      if (match) setNewMatch(match);
    } catch (err) {
      toast(err.message);
      load();
    }
    refreshLikes();
  }

  if (!data) return <div className="conv-empty"><div className="spinner" /></div>;
  const { count, profiles } = data;

  return (
    <div className="likes-page">
      <div className="match-grid-head">
        <div>
          <h1 className="page-title" style={{ marginBottom: 4 }}>Likes you <span className="count">{count}</span></h1>
          <p className="muted">{count ? 'These people already liked you. Like them back to match instantly.' : 'When someone likes you, they show up here.'}</p>
        </div>
      </div>

      {!profiles && count > 0 && (
        <div className="unlock-hero premium-bar">
          <div className="plan-ic premium on-grad"><Icon name="crown" size={24} /></div>
          <div className="unlock-hero-text">
            <b>{count} {count === 1 ? 'person likes' : 'people like'} you 💘</b>
            <small>Get Premium to see who, and match with them instantly.</small>
          </div>
          <button className="btn white" onClick={() => openCheckout('premium', `See all ${count} people who liked you.`)}>
            <Icon name="crown" size={17} /> See who · ₹{products?.premium.price}
          </button>
        </div>
      )}

      {count === 0 && (
        <div className="conv-empty">
          <div className="conv-empty-icon"><Icon name="heart" size={36} /></div>
          <h3>No new likes yet</h3>
          <p className="muted">A Boost puts you in front of more people.</p>
          <button className="btn primary" onClick={() => openCheckout('boost')}><Icon name="zap" size={16} /> Boost my profile</button>
        </div>
      )}

      <div className="match-grid">
        {profiles
          ? profiles.map((p) => (
            <article key={p.id} className="match-card static">
              <div className="match-photo" style={p.photo ? { backgroundImage: `url("${p.photo}")` } : { background: gradientFor(p.id) }}>
                {!p.photo && <span className="match-initial">{p.name[0]}</span>}
                {p.superLiked
                  ? <span className="matched-pill super"><Icon name="star" size={13} fill="currentColor" /> Super Like</span>
                  : <span className="matched-pill"><Icon name="heart" size={13} fill="currentColor" /> Likes you</span>}
                <div className="match-photo-info">
                  <b>{p.name}, {p.age}</b>
                  {p.city && <span><Icon name="pin" size={12} /> {p.city}</span>}
                </div>
              </div>
              <div className="match-card-foot like-actions">
                <button className="btn ghost small" onClick={() => answer(p, false)} title="Pass"><Icon name="x" size={16} /></button>
                <button className="btn primary small" onClick={() => answer(p, true)}><Icon name="heart" size={15} fill="currentColor" stroke={0} /> Like back</button>
              </div>
            </article>
          ))
          : Array.from({ length: Math.min(count, 8) }, (_, i) => (
            <article key={i} className="match-card blurred" onClick={() => openCheckout('premium', `See all ${count} people who liked you.`)}>
              <div className="match-photo" style={{ background: gradientFor('like' + i) }} />
              <span className="blur-lock"><Icon name="lock" size={22} /></span>
              <div className="match-card-foot"><span className="blur-line" /><span className="blur-line short" /></div>
            </article>
          ))}
      </div>
    </div>
  );
}
