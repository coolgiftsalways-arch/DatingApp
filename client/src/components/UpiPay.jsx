import { useEffect, useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { api } from '../api.js';
import Icon from './Icon.jsx';

const isPhone = () => /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

// Pay by UPI through a Razorpay payment link: a QR code on a computer, a button on a phone.
// Checks every 4 seconds whether the payment has arrived.
export default function UpiPay({ link, onPaid, onBack }) {
  const [message, setMessage] = useState('');
  const [checking, setChecking] = useState(false);
  const [left, setLeft] = useState(() => Math.max(0, new Date(link.expiresAt) - Date.now()));
  const qrBox = useRef(null);
  const phone = isPhone();

  async function check(manual) {
    if (manual) { setChecking(true); setMessage(''); }
    try {
      const s = await api('/pay/link/' + link.linkId);
      if (s.paid) return onPaid(s.user);
      if (s.expired) setMessage('This QR code has expired. Go back and press Pay again.');
      else if (manual) setMessage("We haven't received it yet. If you've paid, wait a few seconds.");
    } catch { /* try again next time */ } finally {
      if (manual) setChecking(false);
    }
  }

  useEffect(() => {
    const t = setInterval(() => check(false), 4000);
    const c = setInterval(() => setLeft(Math.max(0, new Date(link.expiresAt) - Date.now())), 1000);
    return () => { clearInterval(t); clearInterval(c); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [link.linkId]);

  // Save the QR as a picture, to open from the gallery in any UPI app.
  function downloadQr() {
    const qr = qrBox.current?.querySelector('canvas');
    if (!qr) return;
    const c = document.createElement('canvas');
    c.width = 680; c.height = 860;
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#ff3d71'; x.fillRect(0, 0, c.width, 100);
    x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = 'bold 46px Arial, sans-serif'; x.fillText('SparkMatch', 340, 68);
    x.imageSmoothingEnabled = false; x.drawImage(qr, 40, 130, 600, 600);
    x.fillStyle = '#111'; x.font = 'bold 40px Arial, sans-serif'; x.fillText(`Pay ₹${link.amount}`, 340, 790);
    x.fillStyle = '#555'; x.font = '26px Arial, sans-serif'; x.fillText('Scan with any UPI app', 340, 830);
    const a = document.createElement('a');
    a.download = 'SparkMatch-pay-QR.png';
    a.href = c.toDataURL('image/png');
    a.click();
  }

  const mm = Math.floor(left / 60000);
  const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, '0');

  return (
    <div className="upi-pay">
      <h2>Pay ₹{link.amount}</h2>
      {phone ? (
        <p className="muted">Tap below to pay with GPay, PhonePe, Paytm or any UPI app. You'll come straight back here.</p>
      ) : (
        <>
          <p className="muted">Scan with your phone's camera or any UPI app.</p>
          <div className="qr-box" ref={qrBox}><QRCodeCanvas value={link.url} size={220} level="M" /></div>
          <button type="button" className="link small-link qr-save" onClick={downloadQr}><Icon name="download" size={14} /> Save QR image</button>
        </>
      )}
      <div className="upi-apps">GPay · PhonePe · Paytm · BHIM · any UPI app</div>
      <a className="btn primary block lg" href={link.url} target={phone ? '_self' : '_blank'} rel="noreferrer">
        {phone ? `Pay ₹${link.amount} with UPI` : 'Open payment page instead'}
      </a>
      <p className="waiting"><span className="pulse-dot" /> Waiting for your payment… {left > 0 && <small>QR works for {mm}:{ss}</small>}</p>
      <button className="btn ghost block" onClick={() => check(true)} disabled={checking}>{checking ? 'Checking…' : "I've paid"}</button>
      {message && <p className="muted small-msg">{message}</p>}
      <button className="link muted" onClick={onBack}><Icon name="arrowLeft" size={14} /> Choose another way to pay</button>
      <p className="secure-note"><Icon name="shield" size={14} /> Secure payment by Razorpay</p>
    </div>
  );
}
