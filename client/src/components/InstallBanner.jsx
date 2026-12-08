import { useState } from 'react';
import { useInstall, isIOS } from '../pwa.js';
import IosInstallModal from './IosInstallModal.jsx';

export default function InstallBanner() {
  const { canInstall, install } = useInstall();
  const [dismissed, setDismissed] = useState(() => Boolean(localStorage.getItem('installDismissed')));
  const [iosHelp, setIosHelp] = useState(false);
  if (!canInstall || dismissed) return null;

  return (
    <div className="install-banner">
      <img src="/icons/icon-192.png" alt="" />
      <div>
        <b>Install SparkMatch</b>
        <br />
        <small>{isIOS() ? 'Add it to your home screen for the full app experience.' : 'Install it on your phone, free.'}</small>
      </div>
      <button className="btn primary small" onClick={async () => (await install()) === 'ios' && setIosHelp(true)}>Install</button>
      <button className="link" title="Close" onClick={() => { localStorage.setItem('installDismissed', '1'); setDismissed(true); }}>✕</button>
      <IosInstallModal open={iosHelp} onClose={() => setIosHelp(false)} />
    </div>
  );
}
