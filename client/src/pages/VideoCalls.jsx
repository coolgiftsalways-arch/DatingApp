import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";

import { api } from "../api.js";
import { useApp } from "../AppContext.jsx";
import { gradientFor } from "../colors.js";

import Avatar from "../components/Avatar.jsx";
import Icon from "../components/Icon.jsx";

export default function VideoCalls() {
  const { me, socket, newMatch, price, openPaywall } = useApp();

  const navigate = useNavigate();

  const [matches, setMatches] = useState(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState("");

  // Fetch actual matches
  useEffect(() => {
    let mounted = true;

    const loadMatches = () => {
      api("/matches")
        .then((data) => {
          if (mounted) {
            setMatches(data.matches || []);
            setError("");
          }
        })
        .catch((err) => {
          if (mounted) {
            setMatches([]);
            setError(err.message || "Unable to load matches.");
          }
        });
    };

    loadMatches();

    socket?.on("match", loadMatches);
    socket?.on("message", loadMatches);

    return () => {
      mounted = false;
      socket?.off("match", loadMatches);
      socket?.off("message", loadMatches);
    };
  }, [socket, newMatch]);

  // Search and filters
  const filteredMatches = useMemo(() => {
    if (!matches) return [];

    return matches.filter((match) => {
      const user = match.user || {};

      const searchValue = search.toLowerCase();

      const matchesSearch =
        (user.name || "").toLowerCase().includes(searchValue) ||
        (user.city || "").toLowerCase().includes(searchValue);

      return matchesSearch;
    });
  }, [matches, search, filter]);

  // Start video call
  const handleVideoCall = (match) => {
    if (!me?.isPaid) {
      openPaywall(
        "Unlock your one-time payment to chat and video call all your matches.",
      );
      return;
    }

    navigate(`/video-call/${match.id}`, {
      state: {
        matchUser: match.user,
      },
    });
  };

  // Loading
  if (!matches) {
    return (
      <div className="vc-loading">
        <div className="spinner" />
        <p>Finding your matches...</p>
      </div>
    );
  }

  return (
    <div className="vc-page">
      {/* Page Header */}
      <header className="vc-header">
        <div>
          <span className="vc-eyebrow">SPARKMATCH CONNECTIONS</span>

          <h1>Video Calls</h1>

          <p>Have real, face-to-face conversations with your matches.</p>
        </div>

        <div className="vc-header-actions">
          <button
            className="vc-premium"
            onClick={() => !me?.isPaid && openPaywall()}
          >
            <Icon name="heart" size={17} />
            {me?.isPaid ? "Premium" : `Unlock ₹${price}`}
          </button>
        </div>
      </header>

      {/* Hero Banner */}
      <section className="vc-hero">
        <div className="vc-hero-content">
          <span>YOUR NEXT CONNECTION STARTS HERE</span>

          <h2>
            Turn Your Match into a
            <br />
            Real Connection
          </h2>

          <p>Start a video call and get to know each other better.</p>
        </div>

        <div className="vc-hero-graphic">
          <div className="vc-hero-heart">
            <Icon name="heart" size={42} />
          </div>

          <div className="vc-hero-camera">
            <Icon name="camera" size={58} />
          </div>

          <div className="vc-hero-small">
            <Icon name="sparkles" size={24} />
          </div>
        </div>
      </section>

      {/* Filters and Search */}
      <section className="vc-toolbar">
        <div className="vc-filters">
          <button
            className={filter === "all" ? "active" : ""}
            onClick={() => setFilter("all")}
          >
            All Matches ({matches.length})
          </button>

          <button
            className={filter === "calls" ? "active" : ""}
            onClick={() => setFilter("calls")}
            title="Call history will be available after call history is connected."
          >
            <Icon name="phoneEnd" size={15} />
            My Calls
          </button>
        </div>

        <label className="vc-search">
          <Icon name="eye" size={19} />

          <input
            type="search"
            placeholder="Search matches..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {search && (
            <button onClick={() => setSearch("")} aria-label="Clear search">
              <Icon name="x" size={17} />
            </button>
          )}
        </label>
      </section>

      {/* Error */}
      {error && (
        <div className="vc-error">
          {error}
          <button onClick={() => window.location.reload()}>Retry</button>
        </div>
      )}

      {/* Match Cards */}
      {filteredMatches.length > 0 ? (
        <section className="vc-grid">
          {filteredMatches.map((match) => {
            const user = match.user || {};
            const isOnline = user.isOnline === true;

            return (
              <article className="vc-card" key={match.id}>
                {/* Profile Photo */}
                <div
                  className="vc-photo"
                  style={
                    user.photo
                      ? { backgroundImage: `url("${user.photo}")` }
                      : { background: gradientFor(user.id) }
                  }
                >
                  {!user.photo && (
                    <span className="vc-initial">
                      {(user.name || "?").charAt(0).toUpperCase()}
                    </span>
                  )}

                  <span className="vc-matched">
                    <Icon name="heart" size={12} fill="currentColor" />
                    Matched
                  </span>

                  <span className={`vc-status ${isOnline ? "online" : ""}`}>
                    {isOnline ? "Online" : "Matched"}
                  </span>

                  <div className="vc-photo-info">
                    <h3>
                      {user.name}
                      {user.age ? `, ${user.age}` : ""}
                    </h3>

                    {user.city && (
                      <span>
                        <Icon name="pin" size={14} />
                        {user.city}
                      </span>
                    )}
                  </div>
                </div>

                {/* Card Buttons */}
                <div className="vc-card-body">
                  <Link to={`/chat/${match.id}`} className="vc-message-btn">
                    <Icon name="chat" size={18} />
                    Message
                  </Link>

                  <button
                    className="vc-call-btn"
                    onClick={() => handleVideoCall(match)}
                  >
                    <Icon name="camera" size={19} />
                    Video Call
                    {!me?.isPaid && (
                      <>
                        <Icon name="lock" size={13} />
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <div className="vc-empty">
          <div className="vc-empty-icon">
            <Icon name="heart" size={35} />
          </div>

          <h2>
            {search ? "No matches found" : "Your matches will appear here"}
          </h2>

          <p>
            {search
              ? "Try searching with another name or city."
              : "Start discovering people and find someone special."}
          </p>

          {search ? (
            <button className="btn primary" onClick={() => setSearch("")}>
              Clear Search
            </button>
          ) : (
            <Link to="/" className="btn primary">
              Discover People
            </Link>
          )}
        </div>
      )}

      {/* Payment Information */}
      {!me?.isPaid && matches.length > 0 && (
        <div className="vc-unlock-banner">
          <div className="vc-unlock-icon">
            <Icon name="lock" size={23} />
          </div>

          <div>
            <b>Unlock your connections</b>
            <p>
              Pay once to enjoy messaging and video calling with all your
              matches.
            </p>
          </div>

          <button className="vc-unlock-btn" onClick={() => openPaywall()}>
            Unlock ₹{price}
          </button>
        </div>
      )}
    </div>
  );
}
