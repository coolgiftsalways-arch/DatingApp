import { NavLink, Outlet, useLocation } from 'react-router';
import { useApp } from '../AppContext.jsx';
import Logo from './Logo.jsx';
import Icon from './Icon.jsx';
import Avatar from './Avatar.jsx';
import BottomNav from './BottomNav.jsx';

// Logged-in shell: sidebar on desktop, top bar + bottom tabs on phones.
export default function AppLayout() {
  const { me, price, products, likesCount, openPaywall, openCheckout } = useApp();
  const { pathname } = useLocation();
  const inChat = pathname.startsWith('/chat');
  const wide = pathname.startsWith('/admin');

  return (
    <div className={'app-shell' + (inChat ? ' in-chat' : '') + (wide ? ' wide' : '')}>
      <aside className="sidebar">
        <Logo />
        <nav className="side-nav">
          <NavLink to="/" end><Icon name="compass" /> Discover</NavLink>
          <NavLink to="/likes"><Icon name="heart" /> Likes {likesCount > 0 && <span className="nav-badge">{likesCount}</span>}</NavLink>
          <NavLink to="/matches" className={({ isActive }) => (isActive || inChat ? 'active' : '')}><Icon name="chat" /> Messages</NavLink>
          <NavLink to="/premium"><Icon name="crown" /> Premium</NavLink>
          <NavLink to="/profile"><Icon name="user" /> Profile</NavLink>
          {me.isAdmin && <NavLink to="/admin" className={({ isActive }) => 'admin-link' + (isActive ? ' active' : '')}><Icon name="shield" /> Admin</NavLink>}
        </nav>

        {me.isPremium ? (
          <div className="side-card paid premium"><Icon name="crown" /> <div><b>Premium active</b><small>Until {new Date(me.premiumUntil).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</small></div></div>
        ) : me.isPaid ? (
          <div className="side-card">
            <div className="side-card-icon gold"><Icon name="crown" /></div>
            <b>Go Premium</b>
            <small>See who likes you, 5 Super Likes a day and a free Boost.</small>
            <button className="btn primary block" onClick={() => openCheckout('premium')}>₹{products?.premium.price} / 30 days</button>
          </div>
        ) : (
          <div className="side-card">
            <div className="side-card-icon"><Icon name="lock" /></div>
            <b>Unlock chat</b>
            <small>Message all your matches. One-time payment.</small>
            <button className="btn primary block" onClick={openPaywall}>Unlock for ₹{price}</button>
          </div>
        )}

        <NavLink to="/profile" className="side-user">
          <Avatar user={me} size={40} />
          <div><b>{me.name}</b><small>View profile</small></div>
        </NavLink>
      </aside>

      <div className="app-main">
        <header className="mobile-topbar">
          <Logo size={28} />
          {me.isPremium
            ? <span className="badge premium"><Icon name="crown" size={14} /> Premium</span>
            : me.isPaid
              ? <button className="btn primary small" onClick={() => openCheckout('premium')}><Icon name="crown" size={14} /> Premium</button>
              : <button className="btn primary small" onClick={openPaywall}><Icon name="lock" size={14} /> Unlock ₹{price}</button>}
        </header>
        <main className="app-content">
          <Outlet />
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
