import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api.js';
import Logo from '../../components/Logo.jsx';
import Icon from '../../components/Icon.jsx';
import PasswordInput from '../../components/PasswordInput.jsx';
import Admin from './Admin.jsx';

// /admin: log in with email + password (from server/.env), then the admin panel.
export default function AdminGate() {
  const [who, setWho] = useState(undefined); // undefined = checking, null = logged out
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const check = () => api('/admin/session').then(setWho).catch(() => setWho(null));
  useEffect(() => { check(); }, []);

  async function login(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    setBusy(true);
    setError('');
    try {
      await api('/admin/login', { method: 'POST', body: { email: f.get('email'), password: f.get('password') } });
      await check();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    await api('/admin/logout', { method: 'POST' }).catch(() => {});
    setWho(null);
  }

  if (who === undefined) return <div className="splash"><div className="spinner" /></div>;
  if (who) return <Admin who={who} onLogout={logout} />;

  return (
    <div className="admin-login">
      <form className="card form admin-login-box" onSubmit={login}>
        <Logo />
        <div className="modal-icon admin-lock"><Icon name="shield" size={26} /></div>
        <h1>Admin login</h1>
        <p className="muted">Manage members, payments and discount codes.</p>
        <label>Email<input name="email" type="email" autoFocus required autoComplete="username" placeholder="admin@example.com" /></label>
        <label>Password<PasswordInput name="password" required autoComplete="current-password" placeholder="Your admin password" /></label>
        <button className="btn primary block lg" disabled={busy}>{busy ? 'Checking…' : 'Log in'}</button>
        {error && <p className="error">{error}</p>}
        <p className="login-help">
          <Icon name="info" size={14} /> Admin emails and the password are set in <code>server/.env</code> as <code>ADMIN_EMAILS</code> and <code>ADMIN_PASSWORD</code>.
        </p>
        <Link to="/" className="back-link"><Icon name="arrowLeft" size={16} /> Back to the website</Link>
      </form>
    </div>
  );
}
