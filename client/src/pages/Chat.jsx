import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { api } from '../api.js';
import { useApp } from '../AppContext.jsx';
import Avatar from '../components/Avatar.jsx';
import Icon from '../components/Icon.jsx';

export default function Chat() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { me, price, openPaywall, socket, toast } = useApp();
  const [match, setMatch] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const listRef = useRef();

  // Who is this chat with?
  useEffect(() => {
    api('/matches')
      .then(({ matches }) => {
        const m = matches.find((x) => x.id === id);
        if (m) setMatch(m);
        else { toast('That match is gone'); navigate('/matches', { replace: true }); }
      })
      .catch(() => navigate('/matches', { replace: true }));
  }, [id, navigate, toast]);

  // Message history (only for people who unlocked chat).
  useEffect(() => {
    setMessages([]);
    if (!me.isPaid) return;
    api(`/matches/${id}/messages`).then((d) => setMessages(d.messages)).catch((err) => toast(err.message));
  }, [id, me.isPaid, toast]);

  // Live messages.
  useEffect(() => {
    if (!socket) return;
    const onMessage = (m) => {
      if (m.matchId === id && !m.locked) setMessages((cur) => (cur.some((x) => x.id === m.id) ? cur : [...cur, m]));
      else if (m.matchId === id && m.senderId !== me.id) toast(`🔒 ${match?.user.name || 'They'} sent you a message. Unlock chat to read it`);
    };
    socket.on('message', onMessage);
    return () => socket.off('message', onMessage);
  }, [socket, id, me.id, toast, match]);

  useEffect(() => { listRef.current?.scrollTo(0, 1e9); }, [messages]);

  function send(e) {
    e.preventDefault();
    const body = text.trim();
    if (!body || !socket) return;
    socket.emit('message', { matchId: id, body }, (res) => {
      if (res?.error) {
        toast(res.error);
        if (res.code === 'PAYMENT_REQUIRED') openPaywall();
      }
    });
    setText('');
  }

  async function unmatch() {
    if (!confirm(`Unmatch ${match.user.name}? This removes the chat for both of you.`)) return;
    await api('/matches/' + id, { method: 'DELETE' });
    toast('Unmatched');
    navigate('/matches');
  }

  if (!match) return <div className="chat" />;

  return (
    <div className="chat">
      <div className="chat-head">
        <button className="icon-btn back-btn" onClick={() => navigate('/matches')} aria-label="Back"><Icon name="arrowLeft" /></button>
        <Avatar user={match.user} size={42} />
        <div className="chat-who">
          <b>{match.user.name}, {match.user.age}</b>
          {match.user.city && <small><Icon name="pin" size={12} /> {match.user.city}</small>}
        </div>
        <button className="btn ghost small danger" onClick={unmatch}>Unmatch</button>
      </div>

      {!me.isPaid ? (
        <div className="chat-locked">
          <div className="lock-circle"><Icon name="lock" size={32} /></div>
          <h3>Unlock chat to talk to {match.user.name}</h3>
          <p className="muted">One-time payment of ₹{price}. Message every match, no limits.</p>
          <button className="btn primary lg" onClick={openPaywall}>Unlock for ₹{price}</button>
        </div>
      ) : (
        <>
          <ul className="messages" ref={listRef}>
            {messages.length === 0 && (
              <li className="chat-hint">You matched with {match.user.name}. Say hello! 👋</li>
            )}
            {messages.map((m) => (
              <li key={m.id} className={m.senderId === me.id ? 'mine' : ''}>
                {m.body}
                <time>{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
              </li>
            ))}
          </ul>
          <form className="chat-form" onSubmit={send}>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder={`Message ${match.user.name}…`} autoComplete="off" maxLength={1000} />
            <button className="send-btn" aria-label="Send" disabled={!text.trim()}><Icon name="send" size={20} /></button>
          </form>
        </>
      )}
    </div>
  );
}
