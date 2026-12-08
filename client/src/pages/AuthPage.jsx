import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { api } from '../api.js';
import { useApp } from '../AppContext.jsx';
import { getShowPref, peekPendingLike, takePendingLike, clearSeen } from '../guest.js';
import Logo from '../components/Logo.jsx';
import Icon from '../components/Icon.jsx';
import PasswordInput from '../components/PasswordInput.jsx';

// mode: 'login' | 'signup'
export default function AuthPage({ mode }) {
  const { refreshMe, setNewMatch, toast } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = peekPendingLike();
  const likeName = location.state?.likeName || pending?.name;
  const isLogin = mode === 'login';

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api(isLogin ? '/login' : '/signup', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });

      // Apply the like they made while browsing.
      let match = null;
      const like = takePendingLike();
      if (like) {
        try {
          match = (await api('/swipe', { method: 'POST', body: { targetId: like.id, liked: true } })).match;
        } catch { /* profile may be gone; ignore */ }
      }
      clearSeen();
      navigate('/', { replace: true });
      await refreshMe();
      if (match) setNewMatch(match);
      else if (like) toast(`You liked ${like.name} 💖`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <aside className="auth-aside">
        <Logo />
        <div className="auth-aside-copy">
          <h2>{likeName ? <>{likeName} could be<br />your next match.</> : <>Real people.<br />Real connections.</>}</h2>
          <ul>
            <li><Icon name="check" size={18} /> Free to browse, like and match</li>
            <li><Icon name="check" size={18} /> Your email is never shown to anyone</li>
            <li><Icon name="check" size={18} /> Chat with all matches for a one-time fee</li>
          </ul>
        </div>
        <p className="auth-aside-foot">18+ only</p>
      </aside>

      <section className="auth">
        <div className="auth-top">
          <Link to="/browse" className="back-link"><Icon name="arrowLeft" size={16} /> Keep browsing</Link>
          <span className="auth-mobile-logo"><Logo size={28} /></span>
        </div>
        <div className="auth-box">
          <h1>{isLogin ? 'Welcome back' : 'Create your account'}</h1>
          <p className="tagline">
            {likeName ? <>{isLogin ? 'Log in' : 'Sign up'} to like <b>{likeName}</b> 💖</> : isLogin ? 'Log in to see your matches and messages.' : 'It takes less than a minute. Free forever.'}
          </p>
          <div className="tabs">
            <Link replace state={location.state} to="/login" className={'tab' + (isLogin ? ' active' : '')}>Log in</Link>
            <Link replace state={location.state} to="/signup" className={'tab' + (!isLogin ? ' active' : '')}>Sign up</Link>
          </div>

      {isLogin ? (
        <form key="login" className="form" onSubmit={submit}>
          <label>Email<input name="email" type="email" placeholder="you@example.com" required autoComplete="email" /></label>
          <label>Password<PasswordInput name="password" placeholder="Your password" required autoComplete="current-password" /></label>
          <button className="btn primary block lg" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
          <p className="muted center">New here? <Link replace state={location.state} to="/signup"><b>Create an account</b></Link></p>
        </form>
      ) : (
        <form key="signup" className="form" onSubmit={submit}>
          <label>First name<input name="name" placeholder="e.g. Rahul" required maxLength={50} /></label>
          <label>Email<input name="email" type="email" placeholder="you@example.com" required autoComplete="email" /></label>
          <label>Password<PasswordInput name="password" placeholder="At least 8 characters" required minLength={8} autoComplete="new-password" /></label>
          <div className="row">
            <label>Age<input name="age" type="number" min={18} max={100} placeholder="18+" required /></label>
            <label>City<input name="city" placeholder="e.g. Mumbai" maxLength={60} /></label>
          </div>
          <div className="row">
          <label>I am
            <select name="gender" required defaultValue="man">
              <option value="man">a man</option><option value="woman">a woman</option><option value="other">other</option>
            </select>
          </label>
          <label>Show me
            <select name="interestedIn" required defaultValue={getShowPref()}>
              <option value="women">women</option><option value="men">men</option><option value="everyone">everyone</option>
            </select>
          </label>
          </div>
          <label><span>About you <span className="optional">(optional)</span></span><textarea name="bio" placeholder="A little about you…" maxLength={500} /></label>
          <label className="check"><input type="checkbox" required /> <span>I am 18 or older and agree to the <a href="#">Terms</a> and <a href="#">Privacy Policy</a></span></label>
          <button className="btn primary block lg" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
          <p className="muted center">Already have an account? <Link replace state={location.state} to="/login"><b>Log in</b></Link></p>
        </form>
      )}
          <p className="error">{error}</p>
        </div>
      </section>
    </div>
  );
}
