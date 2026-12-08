import { useApp } from '../AppContext.jsx';
import { PRODUCT_INFO } from '../components/Paywall.jsx';
import Icon from '../components/Icon.jsx';

const until = (d) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

// Plans and add-ons, all in one place.
export default function Premium() {
  const { me, products, openCheckout } = useApp();
  if (!products) return null;

  return (
    <div className="premium-page">
      <div className="premium-hero">
        <span className="eyebrow"><Icon name="crown" size={16} /> SparkMatch Premium</span>
        <h1>Get more matches, faster.</h1>
        <p className="muted">See who already likes you, stand out with Super Likes, and jump to the front with a Boost.</p>
      </div>

      <div className="plan-grid">
        <div className={'plan' + (me.isPaid ? ' owned' : '')}>
          <div className="plan-ic chat"><Icon name="chat" size={24} /></div>
          <h3>Chat unlock</h3>
          <p className="plan-price">₹{products.chat.price}<small> once</small></p>
          <ul>{PRODUCT_INFO.chat.perks.slice(0, 4).map((p) => <li key={p}><Icon name="check" size={16} /> {p}</li>)}</ul>
          {me.isPaid
            ? <span className="plan-owned"><Icon name="check" size={16} /> Unlocked</span>
            : <button className="btn ghost block" onClick={() => openCheckout('chat')}>Unlock chat</button>}
        </div>

        <div className={'plan featured' + (me.isPremium ? ' owned' : '')}>
          <span className="ribbon">Best value</span>
          <div className="plan-ic premium"><Icon name="crown" size={24} /></div>
          <h3>Premium</h3>
          <p className="plan-price">₹{products.premium.price}<small> / 30 days</small></p>
          <ul>{PRODUCT_INFO.premium.perks.map((p) => <li key={p}><Icon name="check" size={16} /> {p}</li>)}</ul>
          {me.isPremium ? (
            <>
              <span className="plan-owned"><Icon name="check" size={16} /> Active until {until(me.premiumUntil)}</span>
              <button className="btn ghost block" onClick={() => openCheckout('premium')}>Add 30 more days</button>
            </>
          ) : <button className="btn primary block" onClick={() => openCheckout('premium')}>Get Premium</button>}
        </div>
      </div>

      <h2 className="addons-title">Add-ons</h2>
      <div className="addon-grid">
        <div className="addon">
          <div className="plan-ic boost"><Icon name="zap" size={22} /></div>
          <div>
            <b>Boost · ₹{products.boost.price}</b>
            <small>Be one of the first profiles people see for 30 minutes.{me.boosts ? ` You have ${me.boosts} unused.` : ''}</small>
          </div>
          <button className="btn ghost small" onClick={() => openCheckout('boost')}>Buy</button>
        </div>
        <div className="addon">
          <div className="plan-ic superlikes"><Icon name="star" size={22} /></div>
          <div>
            <b>5 Super Likes · ₹{products.superlikes.price}</b>
            <small>They see a ⭐ on your card. You have {me.superLikesLeft} left.</small>
          </div>
          <button className="btn ghost small" onClick={() => openCheckout('superlikes')}>Buy</button>
        </div>
      </div>
      <p className="muted small-print"><Icon name="tag" size={14} /> Have a coupon code? Enter it on the payment screen.</p>
    </div>
  );
}
