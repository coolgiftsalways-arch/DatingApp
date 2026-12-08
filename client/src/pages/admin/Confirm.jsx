import { useState } from 'react';
import Modal from '../../components/Modal.jsx';
import Icon from '../../components/Icon.jsx';

// A friendly "Are you sure?" box. Usage:
//   const [confirmBox, ask] = useConfirm();
//   if (await ask({ title, text, ok: 'Ban', danger: true })) { ... }
//   ...and render {confirmBox} somewhere.
export function useConfirm() {
  const [q, setQ] = useState(null);
  const ask = (opts) => new Promise((resolve) => setQ({ ...opts, resolve }));
  const close = (answer) => { q.resolve(answer); setQ(null); };
  const box = q && (
    <Modal open onClose={() => close(false)}>
      <div className={'modal-icon ' + (q.danger ? 'danger-icon' : 'neutral-icon')}><Icon name={q.icon || (q.danger ? 'shield' : 'check')} size={26} /></div>
      <h2>{q.title}</h2>
      {q.text && <p className="muted">{q.text}</p>}
      <button className={'btn block lg ' + (q.danger ? 'danger-solid' : 'primary')} onClick={() => close(true)} autoFocus>{q.ok || 'Yes'}</button>
      <button className="btn ghost block" onClick={() => close(false)}>Cancel</button>
    </Modal>
  );
  return [box, ask];
}
