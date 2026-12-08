import { NavLink, useLocation } from 'react-router';
import Icon from './Icon.jsx';
import { useApp } from '../AppContext.jsx';

// Phone-only tab bar (hidden on desktop, where the sidebar is used).
export default function BottomNav() {
  const { pathname } = useLocation();
  const { likesCount } = useApp();
  const inChat = pathname.startsWith('/chat');
  return (
    <nav className="bottomnav">
      <NavLink to="/" end><Icon name="compass" size={22} /><span>Discover</span></NavLink>
      <NavLink to="/likes"><span className="tab-ic"><Icon name="heart" size={22} />{likesCount > 0 && <span className="nav-dot">{likesCount > 9 ? '9+' : likesCount}</span>}</span><span>Likes</span></NavLink>
      <NavLink to="/matches" className={({ isActive }) => (isActive || inChat ? 'active' : '')}><Icon name="chat" size={22} /><span>Messages</span></NavLink>
      <NavLink to="/premium"><Icon name="crown" size={22} /><span>Premium</span></NavLink>
      <NavLink to="/profile"><Icon name="user" size={22} /><span>Profile</span></NavLink>
    </nav>
  );
}
