import { NavLink, useLocation } from "react-router";
import { useApp } from "../AppContext.jsx";

import Icon from "./Icon.jsx";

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
  const { likesCount } = useApp();

  const inChat = pathname.startsWith("/chat");
  const inVideoCall = pathname.startsWith("/video-call");

  return (
    <nav className="bottomnav">
      {/* DISCOVER */}
      <NavLink to="/" end>
        <Icon name="compass" size={22} />
        <span>Discover</span>
      </NavLink>

      {/* LIKES */}
      <NavLink to="/likes">
        <span className="tab-ic">
          <Icon name="heart" size={22} />

          {likesCount > 0 && (
            <span className="nav-dot">
              {likesCount > 9 ? "9+" : likesCount}
            </span>
          )}
        </span>
        <span>Likes</span>
      </NavLink>

      {/* MESSAGES */}
      <NavLink
        to="/matches"
        className={({ isActive }) => (isActive || inChat ? "active" : "")}
      >
        <Icon name="chat" size={22} />
        <span>Messages</span>
      </NavLink>

      {/* VIDEO CALLS */}
      <NavLink to="/video-call" className={() => (inVideoCall ? "active" : "")}>
        <VideoIcon />
        <span>Video Calls</span>
      </NavLink>

      {/* PREMIUM */}
      <NavLink to="/premium">
        <Icon name="crown" size={22} />
        <span>Premium</span>
      </NavLink>

      {/* PROFILE */}
      <NavLink to="/profile">
        <Icon name="user" size={22} />
        <span>Profile</span>
      </NavLink>
    </nav>
  );
}
