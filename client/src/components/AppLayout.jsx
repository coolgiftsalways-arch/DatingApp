import { NavLink, Outlet, useLocation } from "react-router";
import { useApp } from "../AppContext.jsx";

import Logo from "./Logo.jsx";
import Icon from "./Icon.jsx";
import Avatar from "./Avatar.jsx";
import BottomNav from "./BottomNav.jsx";

export default function AppLayout() {
  const { me, price, openPaywall } = useApp();

  const { pathname } = useLocation();

  const inChat = pathname.startsWith("/chat");
  const inCall = pathname.startsWith("/video-call");

  return (
    <div
      className={
        "app-shell" + (inChat ? " in-chat" : "") + (inCall ? " in-call" : "")
      }
    >
      {/* Desktop Sidebar */}
      <aside className="sidebar">
        <Logo />

        <nav className="side-nav">
          <NavLink to="/" end>
            <Icon name="compass" />
            Discover
          </NavLink>

          <NavLink
            to="/matches"
            className={({ isActive }) => (isActive || inChat ? "active" : "")}
          >
            <Icon name="chat" />
            Messages
          </NavLink>

          <NavLink to="/video-call" className={() => (inCall ? "active" : "")}>
            <Icon name="camera" />
            Video Calls
          </NavLink>

          <NavLink to="/profile">
            <Icon name="user" />
            Profile
          </NavLink>
        </nav>

        {/* Premium Card */}
        {me.isPaid ? (
          <div className="side-card paid">
            <Icon name="unlock" />

            <div>
              <b>Premium Unlocked</b>
              <small>Chat & Video Calls enabled</small>
            </div>
          </div>
        ) : (
          <div className="side-card">
            <div className="side-card-icon">
              <Icon name="lock" />
            </div>

            <b>Unlock Premium</b>

            <small>
              Chat with matches and unlock video calling. One-time payment.
            </small>

            <button className="btn primary block" onClick={openPaywall}>
              Unlock for ₹{price}
            </button>
          </div>
        )}

        {/* User Profile */}
        <NavLink to="/profile" className="side-user">
          <Avatar user={me} size={40} />

          <div>
            <b>{me.name}</b>
            <small>View profile</small>
          </div>
        </NavLink>
      </aside>

      {/* Main Content */}
      <div className="app-main">
        <header className="mobile-topbar">
          <Logo size={28} />

          {me.isPaid ? (
            <span className="badge">
              <Icon name="unlock" size={14} />
              Premium
            </span>
          ) : (
            <button className="btn primary small" onClick={openPaywall}>
              <Icon name="lock" size={14} />
              Unlock ₹{price}
            </button>
          )}
        </header>

        <main className="app-content">
          <Outlet />
        </main>
      </div>

      {/* Mobile Navigation */}
      <BottomNav />
    </div>
  );
}
