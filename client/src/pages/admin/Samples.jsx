import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useApp } from '../../AppContext.jsx';
import Icon from '../../components/Icon.jsx';
import { useConfirm } from './Confirm.jsx';

function Switch({ on, onChange, disabled, label }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={'switch' + (on ? ' on' : '')} disabled={disabled} onClick={() => onChange(!on)}>
      <span />
    </button>
  );
}

const KINDS = [
  ['like', 'Likes', 'Shows up as “liked you” in their Likes page.'],
  ['message', 'Likes + message', 'Their card says “wants to message you”; the text is locked until chat is unlocked.'],
  ['match', 'Match + DM', 'An instant match with a first message: “sent you a message, unlock to read”.'],
];

// Test mode only: sample profiles like / message / match one of your test accounts.
function TestTools({ d, onSent }) {
  const { toast } = useApp();
  const [members, setMembers] = useState([]);
  const [f, setF] = useState({ email: '', kind: 'like', count: 3, text: '' });
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState(null);
  useEffect(() => { api('/admin/users?filter=all&page=1').then((r) => setMembers(r.users)).catch(() => {}); }, []);

  if (!d.testTools) {
    return (
      <div className="card setting-list">
        <div className="setting"><div><b><Icon name="lock" size={15} /> Test tools are off</b><small>{d.testToolsOff} Sending likes and messages from sample profiles only works on your own computer while payments are in test mode, so it can never reach real paying members.</small></div></div>
      </div>
    );
  }
  async function send(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api('/admin/samples/send', { method: 'POST', body: f });
      setLast(r);
      toast(`✓ Sent ${r.sent} to ${r.to}`);
      onSent();
    } catch (err) { toast(err.message); } finally { setBusy(false); }
  }
  return (
    <form className="card form test-tools" onSubmit={send}>
      <h3 className="card-title"><Icon name="zap" size={18} /> Test tools <span className="tag demo">Test mode only</span></h3>
      <p className="muted">Make sample profiles like or message one of your test accounts, to see what members see. Log in as that account in another browser (or a private window) to watch it arrive live.</p>
      <label>Send to (account email)
        <input list="test-members" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="yourtest@gmail.com" />
        <datalist id="test-members">{members.map((m) => <option key={m.id} value={m.email}>{m.name}</option>)}</datalist>
      </label>
      <div>
        <span className="field-label">What to send</span>
        <div className="kind-list">
          {KINDS.map(([k, l, help]) => (
            <button type="button" key={k} className={'kind' + (f.kind === k ? ' active' : '')} onClick={() => setF({ ...f, kind: k })}>
              <b>{l}</b><small>{help}</small>
            </button>
          ))}
        </div>
      </div>
      <div className="row">
        <label>From how many sample profiles?
          <input type="number" min="1" max="10" value={f.count} onChange={(e) => setF({ ...f, count: e.target.value })} />
        </label>
        {f.kind !== 'like' && <label>Message<input value={f.text} maxLength={300} onChange={(e) => setF({ ...f, text: e.target.value })} placeholder="Leave empty for a random hello" /></label>}
      </div>
      <button className="btn primary block" disabled={busy}>{busy ? 'Sending…' : 'Send'}</button>
      {last && <p className="muted small-note"><Icon name="check" size={14} /> {last.names.join(', ')} → {last.to}</p>}
    </form>
  );
}

// Sample profiles: what they are, where members' likes and messages come from, and switches.
export default function Samples() {
  const { toast } = useApp();
  const [confirmBox, ask] = useConfirm();
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const load = () => api('/admin/samples').then(setD).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);
  if (error) return <p className="error">{error}</p>;
  if (!d) return <div className="conv-empty"><div className="spinner" /></div>;
  const c = d.counts;
  const n = (v) => Number(v || 0).toLocaleString('en-IN');
  const pl = (v, word) => `${n(v)} ${word}${v === 1 ? '' : word.endsWith('h') ? 'es' : 's'}`;

  async function set(patch, msg) {
    try { setD(await api('/admin/samples', { method: 'PATCH', body: patch })); toast(msg); } catch (e) { toast(e.message); }
  }
  async function clear() {
    if (!(await ask({ title: 'Remove sample activity?', text: `This removes ${n(c.likesFromSamples)} likes, ${n(c.matchesWithSamples)} matches and ${n(c.messagesFromSamples)} messages that came from sample profiles. Real members' likes and chats are not touched. The sample profiles stay.`, ok: 'Remove sample activity', danger: true, icon: 'refresh' }))) return;
    setD(await api('/admin/samples/clear', { method: 'POST' }));
    toast('Sample activity removed');
  }
  async function removeAll() {
    if (!(await ask({ title: `Delete all ${n(c.profiles)} sample profiles?`, text: 'The sample profiles and all their likes, matches and messages are deleted. Real members are not touched. You can add them back any time with "npm run seed".', ok: 'Delete sample profiles', danger: true, icon: 'trash' }))) return;
    setD(await api('/admin/samples/delete', { method: 'POST' }));
    toast('Sample profiles deleted');
  }

  return (
    <div className="samples">
      <div className="card explain">
        <h3><Icon name="info" size={18} /> Where do likes and messages come from?</h3>
        <div className="explain-grid">
          <div>
            <b>From real members</b>
            <p>When a member swipes right on someone, that person sees “liked you”. If both swipe right it's a match and they can chat (after paying to unlock chat). Messages sent with a like show up as “wants to message you”.</p>
            <p className="big-num">{pl(c.realLikes, 'like')} · {pl(c.realMatches, 'match')}</p>
          </div>
          <div>
            <b>From sample profiles</b>
            <p>
              Made-up people added by <code>npm run seed</code> so the site isn't empty while you test. Seeding makes some of them like every account and start a chat
              {d.live ? '.' : ', and in test mode they like you back and say hi when you like them.'}
            </p>
            <p className="big-num">{pl(c.likesFromSamples, 'like')} · {pl(c.matchesWithSamples, 'match')} · {pl(c.messagesFromSamples, 'message')}</p>
          </div>
        </div>
        {c.likesFromSamples > 0 && <p className="note-line"><Icon name="info" size={14} /> {n(c.membersReached)} {c.membersReached === 1 ? 'account has' : 'accounts have'} likes from sample profiles. Before you go live, press “Remove sample activity” below so members only see real people.</p>}
      </div>

      <div className="card setting-list">
        <div className="setting">
          <div>
            <b>Show sample profiles to members</b>
            <small>{d.settings.show ? 'On: sample profiles appear in the swipe deck, Likes and Matches.' : 'Off: members only see real people.'} {n(c.profiles)} sample profiles exist.</small>
            {d.live && d.settings.show && <small className="warn">Your site is live. Real members can't tell these people aren't real; turning this off is recommended.</small>}
          </div>
          <Switch label="Show sample profiles" on={d.settings.show} onChange={(v) => set({ show: v }, v ? 'Sample profiles shown' : 'Sample profiles hidden')} />
        </div>
        <div className="setting">
          <div>
            <b>Sample profiles like back and say hi</b>
            <small>{d.live
              ? 'Always off on the live site: members would be paying to chat with people who don’t exist.'
              : 'Test mode only. Lets you try matching and the locked chat with one account.'}</small>
          </div>
          <Switch label="Sample profiles like back" on={d.settings.likeBack} disabled={d.live} onChange={(v) => set({ likeBack: v }, v ? 'They will like back' : 'They will not like back')} />
        </div>
        {d.testTools && (
          <div className="setting">
            <div>
              <b>Make cards by age automatically</b>
              <small>When a member is running out of sample profiles within 3 years of their age, 10 new ones in their age range (and their type) are made. A 22-year-old gets profiles aged 19–25.</small>
            </div>
            <Switch label="Make cards by age" on={d.settings.autoFill} onChange={(v) => set({ autoFill: v }, v ? 'Cards by age: on' : 'Cards by age: off')} />
          </div>
        )}
        {d.settings.likeBack && !d.live && (
          <div className="setting">
            <div>
              <b>How often they like back</b>
              <small>Count your right swipes on sample profiles: {d.settings.likeBackEvery === 1 ? 'every one is a match.' : `every ${d.settings.likeBackEvery}${d.settings.likeBackEvery === 2 ? 'nd' : d.settings.likeBackEvery === 3 ? 'rd' : 'th'} one is a match.`} Profiles that already liked you (from Test tools or the seed) always match.</small>
              <div className="chips every-chips">
                {[[1, 'Every like'], [2, 'Every 2nd'], [3, 'Every 3rd'], [5, 'Every 5th'], [10, 'Every 10th']].map(([k, l]) => (
                  <button key={k} type="button" className={'chip' + (d.settings.likeBackEvery === k ? ' active' : '')} onClick={() => set({ likeBackEvery: k }, `Matches on ${l.toLowerCase()}`)}>{l}</button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <TestTools d={d} onSent={load} />

      <div className="card setting-list">
        <div className="setting">
          <div><b>Remove sample activity</b><small>Deletes every like, match and message from sample profiles. Keeps the profiles.</small></div>
          <button className="btn ghost small" onClick={clear} disabled={!c.likesFromSamples && !c.matchesWithSamples}><Icon name="refresh" size={15} /> Remove</button>
        </div>
        <div className="setting">
          <div><b>Delete all sample profiles</b><small>For launch day. Add them back with <code>npm run seed</code>.</small></div>
          <button className="btn ghost small danger" onClick={removeAll} disabled={!c.profiles}><Icon name="trash" size={15} /> Delete</button>
        </div>
      </div>
      {confirmBox}
    </div>
  );
}
