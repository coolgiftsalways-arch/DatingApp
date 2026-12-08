
import { NavLink, useLocation } from 'react-router';

const VideoIcon = () => (
  <svg
    viewBox="0 0 24 24"
    width="22"
    height="22"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect x="3" y="6" width="13" height="12" rx="3" />
    <path d="m16 10 5-3v10l-5-3" />
  </svg>
);

export default function BottomNav() {
  const { pathname } = useLocation();

  const inChat = pathname.startsWith('/chat');
  const inVideoCall = pathname.startsWith('/video-call');

  return (
    <nav className="bottomnav">

      <NavLink to="/" end>
        <span className="bottomnav-icon">
          <svg viewBox="0 0 24 24" width="22" height="22"
            fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="12" cy="12" r="9" />
            <path d="m15.5 8.5-3 7-4 1 1-4 6-4Z" />
          </svg>
        </span>
        <span>Discover</span>
      </NavLink>

      <NavLink
        to="/matches"
        className={({ isActive }) =>
          isActive || inChat ? 'active' : ''
        }
      >
        <span className="bottomnav-icon">
          <svg viewBox="0 0 24 24" width="22" height="22"
            fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M20 11.5a8 8 0 0 1-8 8 8.5 8.5 0 0 1-3.5-.8L4 20l1.3-3.5A8 8 0 1 1 20 11.5Z" />
          </svg>
        </span>
        <span>Messages</span>
      </NavLink>

      <NavLink
        to="/video-call"
        className={() =>
          inVideoCall ? 'active' : ''
        }
      >
        <span className="bottomnav-icon">
          <VideoIcon />
        </span>
        <span>Video Calls</span>
      </NavLink>

      <NavLink to="/profile">
        <span className="bottomnav-icon">
          <svg viewBox="0 0 24 24" width="22" height="22"
            fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21a8 8 0 0 1 16 0" />
          </svg>
        </span>
        <span>Profile</span>
      </NavLink>

    </nav>
  );
}
