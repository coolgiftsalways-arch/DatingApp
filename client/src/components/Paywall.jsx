import { useEffect, useState } from 'react';
import Modal from './Modal.jsx';
import { useApp } from '../AppContext.jsx';
import { api } from '../api.js';
import Icon from './Icon.jsx';
import UpiPay from './UpiPay.jsx';

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = resolve;
    s.onerror = () => reject(new Error('Could not load the payment page'));
    document.head.append(s);
  });
}

// What each product page shows.
export const PRODUCT_INFO = {
  chat: {
    icon: 'chat',
    title: 'Unlock chat',
    perks: ['Message all your matches', 'Message anyone before you match', "Read every message you've received", 'Real-time chat & notifications', 'No subscription, pay once'],
    done: '🎉 Chat unlocked!',
  },
  premium: {
    icon: 'crown',
    title: 'SparkMatch Premium',
    perks: ['See everyone who liked you', '5 Super Likes every day', '1 free Boost', 'Chat unlocked with everyone', '30 days, no auto-renew'],
    done: '👑 Welcome to Premium!',
  },
  boost: {
    icon: 'zap',
    title: 'Boost your profile',
    perks: ['Be one of the first profiles people see', 'More people see you, so more likes', 'Lasts 30 minutes'],
    done: '⚡ You are boosted for 30 minutes!',
  },
  superlikes: {
    icon: 'star',
    title: '5 Super Likes',
    perks: ['They see a ⭐ on your card', 'You show up first in their deck', 'Stand out from regular likes', 'Never expire'],
    done: '⭐ 5 Super Likes added!',
  },
};

// The buy screen for any product, with a coupon box.
export default function Paywall() {
  const { checkout, closePaywall, products, demoPayments, upiLink, setMe, toast } = useApp();
  const [step, setStep] = useState('info'); // info → method → upi
  const [link, setLink] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [quote, setQuote] = useState(null); // price with coupon applied
  const [showCoupon, setShowCoupon] = useState(false);
  const key = checkout?.product;

  useEffect(() => { setError(''); setCode(''); setQuote(null); setShowCoupon(false); setStep('info'); setLink(null); }, [key]);
  if (!checkout || !products) return null;
  const info = PRODUCT_INFO[key];
  const product = products[key];

  function done(user) {
    setMe(user);
    closePaywall();
    toast(info.done);
  }

  async function applyCoupon(e) {
    e.preventDefault();
    if (!code.trim()) return;
    setError('');
    try {
      setQuote(await api('/pay/quote', { method: 'POST', body: { product: key, coupon: code } }));
    } catch (err) {
      setQuote(null);
      setError(err.message);
    }
  }

  // Pay pressed: free, demo, or (with Razorpay) choose UPI QR or card/net banking.
  function startPay() {
    const amount = quote ? quote.amount : product.price;
    if (amount > 0 && upiLink && !demoPayments) { setError(''); setStep('method'); } else pay();
  }

  async function payByUpi() {
    setBusy(true);
    setError('');
    try {
      const l = await api('/pay/link', { method: 'POST', body: { product: key, coupon: quote?.coupon || undefined } });
      setLink(l);
      setStep('upi');
      if (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)) window.location.assign(l.url);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function leaveUpi() {
    if (link) api(`/pay/link/${link.linkId}/cancel`, { method: 'POST' }).catch(() => {});
    setLink(null);
    setStep('method');
  }

  async function pay() {
    setBusy(true);
    setError('');
    const body = { product: key, coupon: quote?.coupon || undefined };
    try {
      const order = await api('/pay/order', { method: 'POST', body });
      if (order.done) return done(order.user);
      if (order.demo) return done((await api('/pay/demo', { method: 'POST', body })).user);
      await loadRazorpay();
      new window.Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: 'SparkMatch',
        description: order.description,
        prefill: { name: order.name, email: order.email },
        theme: { color: '#fd297b' },
        handler: async (resp) => {
          try { done((await api('/pay/verify', { method: 'POST', body: resp })).user); }
          catch (err) { setError(err.message); }
        },
      }).open();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const amount = quote ? quote.amount : product.price;

  if (step === 'upi' && link) {
    return (
      <Modal open onClose={closePaywall}>
        <UpiPay link={link} onPaid={done} onBack={leaveUpi} />
      </Modal>
    );
  }

  if (step === 'method') {
    return (
      <Modal open onClose={closePaywall}>
        <h2>How would you like to pay?</h2>
        <p className="muted">{info.title} · <b>₹{amount}</b></p>
        <div className="pay-methods">
          <button className="pay-method recommended" onClick={payByUpi} disabled={busy}>
            <span className="pm-icon upi">UPI</span>
            <span><b>UPI <em>Fastest</em></b><small>GPay, PhonePe, Paytm. Scan a QR or tap to pay</small></span>
            <Icon name="arrowRight" size={18} />
          </button>
          <button className="pay-method" onClick={pay} disabled={busy}>
            <span className="pm-icon"><Icon name="card" size={20} /></span>
            <span><b>Card, net banking or wallet</b><small>Visa, Mastercard, RuPay, all banks</small></span>
            <Icon name="arrowRight" size={18} />
          </button>
        </div>
        {busy && <p className="muted">Opening payment…</p>}
        {error && <p className="error">{error}</p>}
        <button className="link muted" onClick={() => setStep('info')}><Icon name="arrowLeft" size={14} /> Back</button>
        <p className="secure-note"><Icon name="shield" size={14} /> Secure payment by Razorpay</p>
      </Modal>
    );
  }

  return (
    <Modal open onClose={closePaywall}>
      <div className={'modal-icon ' + key}><Icon name={info.icon} size={28} /></div>
      <h2>{info.title}</h2>
      {checkout.reason && <p className="paywall-reason">{checkout.reason}</p>}
      <p className="price">
        {quote?.discount > 0 && <s className="was">₹{quote.original}</s>}
        {amount === 0 ? 'Free' : `₹${amount}`} <small>{product.note.toLowerCase()}</small>
      </p>
      {quote?.discount > 0 && <p className="coupon-ok"><Icon name="check" size={15} /> {quote.coupon} applied: you save ₹{quote.discount}</p>}
      <ul className="perks">
        {info.perks.map((p) => <li key={p}><Icon name="check" size={18} /> {p}</li>)}
      </ul>

      {!quote && (showCoupon ? (
        <form className="coupon-form" onSubmit={applyCoupon}>
          <input autoFocus value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Coupon code" maxLength={30} />
          <button className="btn ghost small" disabled={!code.trim()}>Apply</button>
        </form>
      ) : (
        <button className="link coupon-link" onClick={() => setShowCoupon(true)}><Icon name="tag" size={14} /> Have a coupon code?</button>
      ))}

      <button className="btn primary block lg" onClick={startPay} disabled={busy}>
        {busy ? 'Please wait…' : amount === 0 ? 'Get it free' : `Pay ₹${amount}`}
      </button>
      <p className="secure-note"><Icon name="shield" size={14} /> Secure payment by Razorpay · UPI, cards, net banking</p>
      {demoPayments && <p className="demo-note">Demo mode: no real money is charged.</p>}
      <button className="link muted" onClick={closePaywall}>Not now</button>
      {error && <p className="error">{error}</p>}
    </Modal>
  );
}
