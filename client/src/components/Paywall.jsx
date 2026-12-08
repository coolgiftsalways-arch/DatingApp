import { useState } from 'react';
import Modal from './Modal.jsx';
import { useApp } from '../AppContext.jsx';
import { api } from '../api.js';
import Icon from './Icon.jsx';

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

// The ₹299 "unlock chat" screen.
export default function Paywall() {
  const { paywallOpen, paywallReason, closePaywall, price, demoPayments, setMe, toast } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function unlocked(user) {
    setMe(user);
    closePaywall();
    toast('🎉 Chat unlocked!');
  }

  async function pay() {
    setBusy(true);
    setError('');
    try {
      const order = await api('/pay/order', { method: 'POST' });
      if (order.alreadyPaid) return unlocked((await api('/me')).user);
      if (order.demo) return unlocked((await api('/pay/demo', { method: 'POST' })).user);
      await loadRazorpay();
      new window.Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: 'SparkMatch',
        description: 'Unlock chat (one-time)',
        prefill: { name: order.name, email: order.email },
        theme: { color: '#fd297b' },
        handler: async (resp) => {
          try { unlocked((await api('/pay/verify', { method: 'POST', body: resp })).user); }
          catch (err) { setError(err.message); }
        },
      }).open();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={paywallOpen} onClose={closePaywall}>
      <div className="modal-icon"><Icon name="chat" size={28} /></div>
      <h2>Unlock chat</h2>
      {paywallReason && <p className="paywall-reason">{paywallReason}</p>}
      <p className="price">₹{price} <small>one-time</small></p>
      <ul className="perks">
        <li><Icon name="check" size={18} /> Message all your matches</li>
        <li><Icon name="check" size={18} /> Message anyone before you match</li>
        <li><Icon name="check" size={18} /> Read every message you've received</li>
        <li><Icon name="check" size={18} /> Real-time chat & notifications</li>
        <li><Icon name="check" size={18} /> No subscription, pay once</li>
      </ul>
      <button className="btn primary block lg" onClick={pay} disabled={busy}>{busy ? 'Please wait…' : `Pay ₹${price}`}</button>
      <p className="secure-note"><Icon name="shield" size={14} /> Secure payment by Razorpay · UPI, cards, net banking</p>
      {demoPayments && <p className="demo-note">Demo mode: no real money is charged.</p>}
      <button className="link muted" onClick={closePaywall}>Not now</button>
      {error && <p className="error">{error}</p>}
    </Modal>
  );
}
