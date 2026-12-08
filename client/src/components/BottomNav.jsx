import { NavLink, useLocation } from 'react-router';
import Icon from './Icon.jsx';

// Phone-only tab bar (hidden on desktop, where the sidebar is used).
export default function BottomNav() {
  const { pathname } = useLocation();
  const inChat = pathname.startsWith('/chat');
  return (
    <nav className="bottomnav">
      <NavLink to="/" end><Icon name="compass" size={22} /><span>Discover</span></NavLink>
      <NavLink to="/matches" className={({ isActive }) => (isActive || inChat ? 'active' : '')}><Icon name="chat" size={22} /><span>Messages</span></NavLink>
      <NavLink to="/profile"><Icon name="user" size={22} /><span>Profile</span></NavLink>
    </nav>
  );
}
