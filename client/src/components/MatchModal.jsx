import { useNavigate } from 'react-router';
import Modal from './Modal.jsx';
import Avatar from './Avatar.jsx';
import { useApp } from '../AppContext.jsx';
import { enablePush, notifState } from '../pwa.js';

// "It's a match!" popup, shown when you match while swiping or someone matches you live.
export default function MatchModal() {
  const { me, price, openPaywall, newMatch, setNewMatch, toast } = useApp();
  const navigate = useNavigate();
  if (!newMatch) return null;
  const close = () => setNewMatch(null);

  return (
    <Modal open onClose={close}>
      <h2 className="match-title">It's a match!</h2>
      <Avatar user={newMatch.user} size={120} className="match-avatar" />
      <p>You and <b>{newMatch.user.name}</b> liked each other.</p>
      {me?.isPaid ? (
        <button className="btn primary block lg" onClick={() => { close(); navigate('/chat/' + newMatch.id); }}>Send a message</button>
      ) : (
        <button className="btn primary block lg" onClick={() => { close(); navigate('/chat/' + newMatch.id); openPaywall(`Say hi to ${newMatch.user.name}! Unlock chat to start talking.`); }}>
          🔒 Unlock chat to say hi · ₹{price}
        </button>
      )}
      <button className="btn ghost block" onClick={close}>Keep swiping</button>
      {notifState() === 'off' && (
        <button className="link muted" onClick={async () => { if (await enablePush().catch(() => false)) toast('🔔 Notifications on'); }}>
          🔔 Notify me when they reply
        </button>
      )}
    </Modal>
  );
}
