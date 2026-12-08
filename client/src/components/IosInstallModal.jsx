import Modal from './Modal.jsx';

export default function IosInstallModal({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose}>
      <img src="/icons/icon-192.png" width="72" height="72" alt="" />
      <h2>Install on iPhone</h2>
      <ol className="steps">
        <li>Tap the <b>Share</b> button <span className="share-ico">⬆︎</span> at the bottom of Safari</li>
        <li>Scroll and tap <b>Add to Home Screen</b></li>
        <li>Tap <b>Add</b>, then open SparkMatch from your home screen</li>
      </ol>
      <p className="muted">Open this site in Safari to install. Notifications on iPhone work after installing.</p>
      <button className="btn primary" onClick={onClose}>Got it</button>
    </Modal>
  );
}
