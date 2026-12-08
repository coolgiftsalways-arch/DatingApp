import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import { useApp } from '../AppContext.jsx';
import { gradientFor } from '../colors.js';
import Icon from '../components/Icon.jsx';
import Avatar from '../components/Avatar.jsx';
import SiteHeader from '../components/SiteHeader.jsx';
import SiteFooter from '../components/SiteFooter.jsx';

function PreviewCard({ p, className }) {
  return (
    <div className={'preview-card ' + className} style={p.photo ? { backgroundImage: `url("${p.photo}")` } : { background: gradientFor(p.id) }}>
      {!p.photo && <span className="preview-initial">{p.name[0]}</span>}
      <div className="preview-info">
        <b>{p.name}, {p.age}</b>
        {p.city && <span><Icon name="pin" size={13} /> {p.city}</span>}
      </div>
    </div>
  );
}

const FAQ = [
  ['Is SparkMatch free?', 'Yes. Browsing, creating a profile, liking people and getting matches are all free. You only pay if you want to chat.'],
  ['What does the chat unlock include?', 'Unlimited messages with all of your matches, reading every message you have received, and real-time chat. It is a one-time payment, not a subscription.'],
  ['What is Premium?', 'Premium lasts 30 days and shows you everyone who already liked you, gives you 5 Super Likes a day and a free Boost, and includes chat. It does not renew automatically.'],
  ['How do I pay?', 'Securely through Razorpay with UPI, cards, net banking or wallets. We never see or store your card details.'],
  ['Do I need an account to look around?', 'No. You can browse profiles straight away. You only need a free account to like someone.'],
  ['Who can join?', 'SparkMatch is for adults 18 and over.'],
];

export default function Landing() {
  const { price, products } = useApp();
  const [preview, setPreview] = useState([]);
  const [showcase, setShowcase] = useState([]);
  const [open, setOpen] = useState(0);

  useEffect(() => {
    api('/browse?show=everyone').then((d) => {
      setPreview(d.profiles.slice(0, 3));
      setShowcase(d.profiles.length >= 7 ? d.profiles.slice(3, 7) : d.profiles.slice(0, 4));
    }).catch(() => {});
  }, []);

  return (
    <div className="site">
      <SiteHeader />

      <section className="hero">
        <div className="container hero-inner">
          <div className="hero-copy">
            <span className="eyebrow"><Icon name="sparkles" size={16} /> Real people. Real matches.</span>
            <h1>Find your person,<br /><span className="grad-text">one swipe at a time.</span></h1>
            <p className="lead">Browse profiles for free, no sign-up needed. Like someone you fancy, match when they like you back, and start talking.</p>
            <div className="hero-cta">
              <Link className="btn primary lg" to="/browse">Start browsing <Icon name="arrowRight" size={18} /></Link>
              <Link className="btn ghost lg" to="/signup">Create free account</Link>
            </div>
            <ul className="hero-points">
              <li><Icon name="check" size={16} /> Free to browse & match</li>
              <li><Icon name="check" size={16} /> 18+ only</li>
              <li><Icon name="check" size={16} /> ₹{price} one-time to chat</li>
            </ul>
          </div>
          <div className="hero-visual" aria-hidden="true">
            {preview.length >= 3 ? (
              <>
                <PreviewCard p={preview[2]} className="back-2" />
                <PreviewCard p={preview[1]} className="back-1" />
                <PreviewCard p={preview[0]} className="front" />
              </>
            ) : (
              <div className="preview-card front placeholder" style={{ background: gradientFor('spark') }} />
            )}
            <div className="hero-badge like"><Icon name="heart" size={18} fill="currentColor" /> It's a match!</div>
          </div>
        </div>
      </section>

      <section id="how" className="section">
        <div className="container">
          <h2 className="section-title">How it works</h2>
          <p className="section-sub">Three simple steps from hello to happily chatting.</p>
          <div className="steps-grid">
            <div className="step-card">
              <div className="step-icon"><Icon name="eye" size={24} /></div>
              <span className="step-no">01</span>
              <h3>Browse for free</h3>
              <p>See who's on SparkMatch right away. No account, no email, no fuss.</p>
            </div>
            <div className="step-card">
              <div className="step-icon"><Icon name="heart" size={24} /></div>
              <span className="step-no">02</span>
              <h3>Like & match</h3>
              <p>Create a free profile and like people. When they like you back, it's a match.</p>
            </div>
            <div className="step-card">
              <div className="step-icon"><Icon name="chat" size={24} /></div>
              <span className="step-no">03</span>
              <h3>Unlock chat</h3>
              <p>Pay ₹{price} once to message all your matches, with no monthly fees.</p>
            </div>
          </div>
        </div>
      </section>

      {showcase.length >= 2 && (
        <section id="matches" className="section alt">
          <div className="container">
            <h2 className="section-title">Matching is free. <span className="grad-text">Chat when you're ready.</span></h2>
            <p className="section-sub">Here's what your Matches page looks like. Everyone who likes you back shows up here, and one payment of ₹{price} unlocks chat with all of them.</p>
            <div className="showcase">
              <div className="showcase-bar">
                <div className="stack">
                  {showcase.map((p) => <Avatar key={p.id} user={p} size={40} />)}
                </div>
                <div className="unlock-hero-text">
                  <b>{showcase.length} people want to talk to you 💘</b>
                  <small>Pay ₹{price} once to chat with all of them.</small>
                </div>
                <Link className="btn white" to="/signup"><Icon name="unlock" size={17} /> Unlock chat</Link>
              </div>
              <div className="match-grid">
                {showcase.map((p, i) => (
                  <article key={p.id} className="match-card static">
                    <div className="match-photo" style={p.photo ? { backgroundImage: `url("${p.photo}")` } : { background: gradientFor(p.id) }}>
                      {!p.photo && <span className="match-initial">{p.name[0]}</span>}
                      <span className="matched-pill"><Icon name="heart" size={13} fill="currentColor" /> Matched</span>
                      {i % 2 === 0 && <span className="msg-pill"><Icon name="chat" size={13} /><span className="pill-text"> 1 new</span></span>}
                      <div className="match-photo-info">
                        <b>{p.name}, {p.age}</b>
                        {p.city && <span><Icon name="pin" size={12} /> {p.city}</span>}
                      </div>
                    </div>
                    <div className="match-card-foot">
                      <div className="locked-msg"><Icon name="lock" size={13} /><span className="blur-line" /><span className="blur-line short" /></div>
                      <Link className="btn primary block small" to="/signup"><Icon name="lock" size={15} /> Unlock chat<span className="btn-price"> · ₹{price}</span></Link>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      <section id="pricing" className="section">
        <div className="container">
          <h2 className="section-title">Simple pricing</h2>
          <p className="section-sub">Start free. Pay once when you're ready to talk.</p>
          <div className="pricing-grid three">
            <div className="price-card">
              <h3>Free</h3>
              <p className="price-big">₹0</p>
              <p className="muted">Forever</p>
              <ul>
                <li><Icon name="check" size={18} /> Browse profiles</li>
                <li><Icon name="check" size={18} /> Create your profile</li>
                <li><Icon name="check" size={18} /> Like people & get matches</li>
                <li><Icon name="check" size={18} /> 1 Super Like a day</li>
              </ul>
              <Link className="btn ghost block" to="/browse">Start browsing</Link>
            </div>
            <div className="price-card featured">
              <span className="ribbon">Most popular</span>
              <h3>Chat unlock</h3>
              <p className="price-big">₹{price}</p>
              <p className="muted">One-time payment</p>
              <ul>
                <li><Icon name="check" size={18} /> Everything in Free</li>
                <li><Icon name="check" size={18} /> Message all your matches</li>
                <li><Icon name="check" size={18} /> Message anyone before you match</li>
                <li><Icon name="check" size={18} /> Real-time chat & notifications</li>
              </ul>
              <Link className="btn primary block" to="/signup">Get started</Link>
            </div>
            <div className="price-card gold">
              <span className="ribbon gold">Best value</span>
              <h3><Icon name="crown" size={18} /> Premium</h3>
              <p className="price-big">₹{products?.premium.price ?? 499}</p>
              <p className="muted">30 days · no auto-renew</p>
              <ul>
                <li><Icon name="check" size={18} /> Chat unlocked</li>
                <li><Icon name="check" size={18} /> See who liked you</li>
                <li><Icon name="check" size={18} /> 5 Super Likes every day</li>
                <li><Icon name="check" size={18} /> 1 free Boost</li>
              </ul>
              <Link className="btn ghost block" to="/signup">Go Premium</Link>
            </div>
          </div>
          <p className="addons-line">
            <span><Icon name="zap" size={16} /> Boost ₹{products?.boost.price ?? 49}: be seen first for 30 min</span>
            <span><Icon name="star" size={16} /> 5 Super Likes ₹{products?.superlikes.price ?? 99}</span>
            <span><Icon name="tag" size={16} /> Coupon codes accepted</span>
          </p>
        </div>
      </section>

      <section className="section alt">
        <div className="container trust-grid">
          <div className="trust-item"><Icon name="shield" size={26} /><div><h3>18+ only</h3><p>Everyone confirms they're an adult when they sign up.</p></div></div>
          <div className="trust-item"><Icon name="lock" size={26} /><div><h3>Private by default</h3><p>Your email is never shown. Only your card details are public.</p></div></div>
          <div className="trust-item"><Icon name="card" size={26} /><div><h3>Secure payments</h3><p>Payments are processed by Razorpay. We never store card details.</p></div></div>
          <div className="trust-item"><Icon name="x" size={26} /><div><h3>Unmatch anytime</h3><p>Not feeling it? Unmatch and the chat is gone for both of you.</p></div></div>
        </div>
      </section>

      <section id="faq" className="section">
        <div className="container narrow">
          <h2 className="section-title">Questions? Answers.</h2>
          <div className="faq">
            {FAQ.map(([q, a], i) => (
              <div key={q} className={'faq-item' + (open === i ? ' open' : '')}>
                <button onClick={() => setOpen(open === i ? -1 : i)}>
                  {q}
                  <span className="faq-toggle">{open === i ? '−' : '+'}</span>
                </button>
                {open === i && <p>{a}</p>}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section cta-band">
        <div className="container cta-inner">
          <h2>Someone's waiting to match with you.</h2>
          <Link className="btn white lg" to="/browse">Start browsing free <Icon name="arrowRight" size={18} /></Link>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
