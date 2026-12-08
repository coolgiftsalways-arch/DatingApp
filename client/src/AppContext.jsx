import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api } from './api.js';

const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

export function AppProvider({ children }) {
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [price, setPrice] = useState(299);
  const [demoPayments, setDemoPayments] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [paywallReason, setPaywallReason] = useState('');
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
    } catch {
      setMe(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
    // Price for the homepage/pricing, available before login.
    api('/config').then((c) => { setPrice(c.price); setDemoPayments(c.demoPayments); }).catch(() => {});
  }, [refreshMe]);

  // One live connection per logged-in user.
  const userId = me?.id;
  useEffect(() => {
    if (!userId) return;
    const s = io({ withCredentials: true });
    s.on('match', (m) => setNewMatch(m));
    s.on('unlocked', () => refreshMe());
    // A message for a chat that isn't open right now: let them know.
    s.on('message', (m) => {
      if (m.senderId === userId || location.pathname === '/chat/' + m.matchId) return;
      toast(m.locked ? `💬 ${m.senderName || 'Someone'} sent you a message. Unlock chat to read it` : '💬 New message');
    });
    setSocket(s);
    return () => { s.disconnect(); setSocket(null); };
  }, [userId, refreshMe, toast]);

  const value = {
    me, setMe, loading, refreshMe, price, demoPayments, socket,
    toast, toastMsg,
    paywallOpen, paywallReason,
    openPaywall: (reason) => { setPaywallReason(typeof reason === 'string' ? reason : ''); setPaywallOpen(true); },
    closePaywall: () => setPaywallOpen(false),
    newMatch, setNewMatch,
  };
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
