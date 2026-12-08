import { Link, NavLink } from 'react-router';
import Logo from './Logo.jsx';

// Top bar for visitors (not logged in).
export default function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container site-header-inner">
        <Logo />
        <nav className="site-nav">
          <NavLink to="/browse">Browse</NavLink>
          <a href="/#how">How it works</a>
          <a href="/#pricing">Pricing</a>
          <a href="/#faq">FAQ</a>
        </nav>
        <div className="site-actions">
          <Link className="btn ghost" to="/login">Log in</Link>
          <Link className="btn primary" to="/signup">Sign up</Link>
        </div>
      </div>
    </header>
  );
}
