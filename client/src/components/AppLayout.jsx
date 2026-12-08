import { NavLink, Outlet, useLocation } from "react-router";
import { useApp } from "../AppContext.jsx";

import Logo from "./Logo.jsx";
import Icon from "./Icon.jsx";
import Avatar from "./Avatar.jsx";
import BottomNav from "./BottomNav.jsx";

export default function AppLayout() {
  const { me, price, products, likesCount, openPaywall, openCheckout } =
    useApp();

  const { pathname } = useLocation();

  const inChat = pathname.startsWith("/chat");
  const inCall = pathname.startsWith("/video-call");
  const wide = pathname.startsWith("/admin");

  return (
    <div
      className={
        "app-shell" +
        (inChat ? " in-chat" : "") +
        (inCall ? " in-call" : "") +
        (wide ? " wide" : "")
      }
    >
      {/* DESKTOP SIDEBAR */}

      <aside className="sidebar">
        <Logo />

        <nav className="side-nav">
          <NavLink to="/" end>
            <Icon name="compass" />
            Discover
          </NavLink>

          <NavLink to="/likes">
            <Icon name="heart" />
            Likes
            {likesCount > 0 && <span className="nav-badge">{likesCount}</span>}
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

          <NavLink to="/premium">
            <Icon name="crown" />
            Premium
          </NavLink>

          <NavLink to="/profile">
            <Icon name="user" />
            Profile
          </NavLink>

          {me.isAdmin && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                "admin-link" + (isActive ? " active" : "")
              }
            >
              <Icon name="shield" />
              Admin
            </NavLink>
          )}
        </nav>

        {/* PREMIUM CARD */}

        {me.isPremium ? (
          <div className="side-card paid premium">
            <Icon name="crown" />

            <div>
              <b>Premium active</b>
              <small>
                Until{" "}
                {me.premiumUntil
                  ? new Date(me.premiumUntil).toLocaleDateString(undefined, {
                      day: "numeric",
                      month: "short",
                    })
                  : "Active"}
              </small>
            </div>
          </div>
        ) : me.isPaid ? (
          <div className="side-card">
            <div className="side-card-icon gold">
              <Icon name="crown" />
            </div>

            <b>Go Premium</b>

            <small>See who likes you, get Super Likes and a free Boost.</small>

            <button
              className="btn primary block"
              onClick={() => openCheckout("premium")}
            >
              ₹{products?.premium?.price ?? price} / 30 days
            </button>
          </div>
        ) : (
          <div className="side-card">
            <div className="side-card-icon">
              <Icon name="lock" />
            </div>

            <b>Unlock Premium</b>

            <small>Chat with matches and unlock video calling.</small>

            <button className="btn primary block" onClick={openPaywall}>
              Unlock for ₹{price}
            </button>
          </div>
        )}

        {/* USER PROFILE */}

        <NavLink to="/profile" className="side-user">
          <Avatar user={me} size={40} />

          <div>
            <b>{me.name}</b>
            <small>View profile</small>
          </div>
        </NavLink>
      </aside>

      {/* MAIN CONTENT */}

      <div className="app-main">
        <header className="mobile-topbar">
          <Logo size={28} />

          {me.isPremium ? (
            <span className="badge premium">
              <Icon name="crown" size={14} />
              Premium
            </span>
          ) : me.isPaid ? (
            <button
              className="btn primary small"
              onClick={() => openCheckout("premium")}
            >
              <Icon name="crown" size={14} />
              Premium
            </button>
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

      {/* MOBILE NAVIGATION */}

      <BottomNav />
    </div>
  );
}
