import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api } from './api.js';

const AppContext = createContext(null);
const PAID_TOAST = { chat: '🎉 Chat unlocked!', premium: '👑 Welcome to Premium!', boost: '⚡ You are boosted for 30 minutes!', superlikes: '⭐ 5 Super Likes added!' };

export const useApp = () => useContext(AppContext);

export function AppProvider({ children }) {
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [price, setPrice] = useState(299);
  const [demoPayments, setDemoPayments] = useState(false);
  const [upiLink, setUpiLink] = useState(false); // Razorpay on: offer "Pay by UPI (QR)"
  const [toastMsg, setToastMsg] = useState('');
  const [checkout, setCheckout] = useState(null); // { product, reason } while the buy screen is open
  const [products, setProducts] = useState(null);
  const [likesCount, setLikesCount] = useState(0);
  const [newMatch, setNewMatch] = useState(null);
  const [socket, setSocket] = useState(null);
  const toastTimer = useRef();

  const toast = useCallback((msg) => {
    setToastMsg(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(''), 2500);
  }, []);

  const refreshMe = useCallback(async () => {
    try {
      const data = await api('/me');
      setMe(data.user);
      setPrice(data.price);
      setDemoPayments(data.demoPayments);
      setProducts(data.products);
    } catch {
      setMe(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
    // Price for the homepage/pricing, available before login.
    api('/config').then((c) => { setPrice(c.price); setDemoPayments(c.demoPayments); setProducts(c.products); setUpiLink(Boolean(c.upiLink)); }).catch(() => {});
  }, [refreshMe]);

  // Back from a Razorpay payment link (UPI on a phone): ?payment=done&product=chat or ?payment=failed
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const result = q.get('payment');
    if (!result) return;
    window.history.replaceState(null, '', window.location.pathname);
    if (result === 'done') {
      refreshMe().then(() => toast(PAID_TOAST[q.get('product')] || '🎉 Payment received!'));
    } else {
      toast("The payment didn't go through. No money was taken. Please try again.");
    }
  }, [refreshMe, toast]);

  // How many people liked me that I haven't swiped on yet (badge on "Likes").
  const userId = me?.id;
  const refreshLikes = useCallback(() => {
    api('/likes').then((d) => setLikesCount(d.count)).catch(() => {});
  }, []);
  useEffect(() => { if (userId) refreshLikes(); }, [userId, refreshLikes]);

  // One live connection per logged-in user.
  useEffect(() => {
    if (!userId) return;
    const s = io({ withCredentials: true });
    s.on('match', (m) => setNewMatch(m));
    s.on('unlocked', () => refreshMe());
    s.on('superlike', () => { toast('⭐ Someone just Super Liked you!'); refreshLikes(); });
    s.on('liked', (l) => { toast(l?.message ? `💬 ${l.name || 'Someone'} liked you and wants to message you` : '💗 Someone just liked you!'); refreshLikes(); });
    // A message for a chat that isn't open right now: let them know.
    s.on('message', (m) => {
      if (m.senderId === userId || location.pathname === '/chat/' + m.matchId) return;
      toast(m.locked ? `💬 ${m.senderName || 'Someone'} sent you a message. Unlock chat to read it` : '💬 New message');
    });
    setSocket(s);
    return () => { s.disconnect(); setSocket(null); };
  }, [userId, refreshMe, toast, refreshLikes]);

  const value = {
    me, setMe, loading, refreshMe, price, demoPayments, upiLink, socket,
    toast, toastMsg,
    products, likesCount, refreshLikes,
    checkout,
    // Opens the buy screen for a product: chat, premium, boost or superlikes.
    openCheckout: (product, reason) => setCheckout({ product, reason: typeof reason === 'string' ? reason : '' }),
    openPaywall: (reason) => setCheckout({ product: 'chat', reason: typeof reason === 'string' ? reason : '' }),
    closePaywall: () => setCheckout(null),
    newMatch, setNewMatch,
  };
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
