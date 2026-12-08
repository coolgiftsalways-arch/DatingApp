import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";

import { api } from "../api.js";
import { useApp } from "../AppContext.jsx";

import Icon from "../components/Icon.jsx";
import InstallBanner from "../components/InstallBanner.jsx";
import Modal from "../components/Modal.jsx";

import {
  getShowPref,
  setShowPref,
  getSeen,
  addSeen,
  clearSeen,
  savePendingLike,
} from "../guest.js";

// ==========================================
// SETTINGS
// ==========================================

const PROFILE_LIMIT = 9;

// ==========================================
// NINE UNIQUE PROFILE IMAGES
// ==========================================

const LOCAL_PROFILE_IMAGES = [
  "/image/Eight.png",
  "/image/Elel.png",
  "/image/Five.png",
  "/image/Four.png",
  "/image/Nine.png",
  "/image/One.png",
  "/image/Siven.png",
  "/image/Six.png",
  "/image/Ten.png",
];

export default function Discover({ guest = false }) {
  const { me, price, toast, setNewMatch, openPaywall } = useApp();

  const navigate = useNavigate();

  const [profiles, setProfiles] = useState(null);
  const [show, setShow] = useState(getShowPref);
  const [nudge, setNudge] = useState(false);
  const [compose, setCompose] = useState(null);
  const [note, setNote] = useState("");
  const [search, setSearch] = useState("");

  // ==========================================
  // LOAD NINE PROFILES
  // ==========================================

  const loadProfiles = useCallback(async () => {
    try {
      setProfiles(null);

      let result;

      if (guest) {
        result = await api(
          `/browse?show=${show}&exclude=${getSeen().join(",")}&limit=9`,
        );
      } else {
        result = await api("/discover?limit=9");
      }

      const fetchedProfiles = (result.profiles || []).slice(0, PROFILE_LIMIT);

      setProfiles(fetchedProfiles);
    } catch (error) {
      toast(error.message);
      setProfiles([]);
    }
  }, [guest, show, toast]);

  useEffect(() => {
    loadProfiles();
  }, [loadProfiles]);

  // ==========================================
  // CHANGE PREFERENCE
  // ==========================================

  function changeShow(value) {
    if (value === show) return;

    setShowPref(value);
    clearSeen();
    setShow(value);
  }

  // ==========================================
  // RESET PROFILES
  // ==========================================

  async function startOver() {
    try {
      if (guest) {
        clearSeen();
      } else {
        await api("/discover/reset", {
          method: "POST",
        });
      }

      await loadProfiles();
    } catch (error) {
      toast(error.message);
    }
  }

  // ==========================================
  // LIKE / PASS
  // ==========================================

  async function handleSwipe(liked, profile, message = "") {
    if (!profile) return;

    // Guest users must register to like.
    if (guest && liked) {
      savePendingLike(profile);

      navigate("/signup", {
        state: {
          likeName: profile.name,
        },
      });

      return;
    }

    // Remove selected card.
    setProfiles((current) =>
      (current || []).filter((item) => item.id !== profile.id),
    );

    if (guest) {
      addSeen(profile.id);
      return;
    }

    // Send action to backend.
    try {
      const result = await api("/swipe", {
        method: "POST",

        body: {
          targetId: profile.id,
          liked,
          note: message,
        },
      });

      if (result.match) {
        setNewMatch(result.match);
      } else if (result.messageSent) {
        toast(`Message sent to ${profile.name}!`);
      } else if (liked) {
        toast(`You liked ${profile.name} ❤️`);
      }
    } catch (error) {
      toast(error.message);
    }
  }

  // ==========================================
  // MESSAGE PROFILE
  // ==========================================

  function messageProfile(profile) {
    if (guest) {
      navigate("/signup", {
        state: {
          likeName: profile.name,
        },
      });

      return;
    }

    if (!me?.isPaid) {
      openPaywall(`Unlock premium to message ${profile.name}.`);

      return;
    }

    setNote("");
    setCompose(profile);
  }

  // ==========================================
  // SEND MESSAGE
  // ==========================================

  async function sendNote(event) {
    event.preventDefault();

    if (!note.trim() || !compose) return;

    const selectedProfile = compose;
    const message = note.trim();

    setCompose(null);
    setNote("");

    await handleSwipe(true, selectedProfile, message);
  }

  // ==========================================
  // SEARCH
  // ==========================================

  const filteredProfiles = (profiles || []).filter((profile) => {
    const value = search.toLowerCase();

    return (
      (profile.name || "").toLowerCase().includes(value) ||
      (profile.city || "").toLowerCase().includes(value) ||
      (profile.bio || "").toLowerCase().includes(value)
    );
  });

  // ==========================================
  // LOADING
  // ==========================================

  if (profiles === null) {
    return (
      <div className="discover-loading">
        <div className="spinner" />
        <p>Finding your connections...</p>
      </div>
    );
  }

  // ==========================================
  // MAIN DISCOVER PAGE
  // ==========================================

  return (
    <div className="discover-grid-page">
      {/* HEADER */}

      <header className="discover-grid-header">
        <div>
          <span className="discover-eyebrow">FIND YOUR CONNECTION</span>

          <h1>Discover People</h1>

          <p>Meet new people and find someone special.</p>
        </div>

        <div className="discover-count">
          <Icon name="users" size={20} />

          <span>{filteredProfiles.length} Profiles</span>
        </div>
      </header>

      {/* GUEST FILTER */}

      {guest ? (
        <div className="show-me discover-show-me">
          <span>Show me</span>

          {["women", "men", "everyone"].map((value) => (
            <button
              key={value}
              className={"chip" + (show === value ? " active" : "")}
              onClick={() => changeShow(value)}
            >
              {value}
            </button>
          ))}
        </div>
      ) : (
        <InstallBanner />
      )}

      {/* SEARCH */}

      <div className="discover-grid-toolbar">
        <label className="discover-search">
          <Icon name="eye" size={19} />

          <input
            type="search"
            placeholder="Search people..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          {search && (
            <button onClick={() => setSearch("")} aria-label="Clear search">
              <Icon name="x" size={17} />
            </button>
          )}
        </label>

        <span className="discover-total">
          {filteredProfiles.length} people available
        </span>
      </div>

      {/* NINE PROFILE CARDS */}

      {filteredProfiles.length > 0 ? (
        <section className="discover-profile-grid">
          {filteredProfiles.map((profile, index) => {
            // Each profile gets ONE unique local image.
            // No image is repeated.

            const cardPhoto = LOCAL_PROFILE_IMAGES[index];

            return (
              <article className="discover-profile-card" key={profile.id}>
                {/* PROFILE IMAGE */}

                <div className="discover-profile-photo">
                  <img
                    src={cardPhoto}
                    alt={`${profile.name} profile`}
                    className="discover-profile-image"
                    loading="lazy"
                  />

                  <div className="discover-photo-overlay" />

                  {/* MESSAGE BADGE */}

                  {profile.sentMessage && (
                    <span className="discover-message-tag">
                      <Icon name="chat" size={12} />
                      Message received
                    </span>
                  )}

                  {/* USER DETAILS */}

                  <div className="discover-profile-info">
                    <h3>
                      {profile.name}

                      {profile.age && <span>{profile.age}</span>}
                    </h3>

                    {profile.city && (
                      <p>
                        <Icon name="pin" size={14} />
                        {profile.city}
                      </p>
                    )}
                  </div>
                </div>

                {/* CARD BODY */}

                <div className="discover-profile-body">
                  <p className="discover-profile-bio">
                    {profile.bio || "Looking to meet someone special."}
                  </p>

                  {/* ACTION BUTTONS */}

                  <div className="discover-profile-actions">
                    {/* PASS */}

                    <button
                      className="discover-pass-btn"
                      title="Pass"
                      onClick={() => handleSwipe(false, profile)}
                    >
                      <Icon name="x" size={19} />
                    </button>

                    {/* MESSAGE */}

                    <button
                      className="discover-message-btn"
                      onClick={() => messageProfile(profile)}
                    >
                      <Icon name="send" size={17} />

                      <span>Message</span>
                    </button>

                    {/* LIKE */}

                    <button
                      className="discover-like-btn"
                      title="Like"
                      onClick={() => handleSwipe(true, profile)}
                    >
                      <Icon name="heart" size={19} fill="currentColor" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        /* EMPTY STATE */

        <div className="discover-grid-empty">
          <div className="discover-empty-icon">
            <Icon name="users" size={36} />
          </div>

          <h2>{search ? "No profiles found" : "No more profiles available"}</h2>

          <p>
            {search
              ? "Try another name or city."
              : "Come back later to discover new people."}
          </p>

          {search ? (
            <button className="btn primary" onClick={() => setSearch("")}>
              Clear Search
            </button>
          ) : (
            <button className="btn primary" onClick={startOver}>
              <Icon name="refresh" size={17} />
              See Profiles Again
            </button>
          )}
        </div>
      )}

      {/* PREMIUM BANNER */}

      {!guest && !me?.isPaid && (
        <div className="discover-premium-banner">
          <div className="discover-premium-icon">
            <Icon name="lock" size={24} />
          </div>

          <div>
            <b>Unlock Your Connections</b>

            <p>Message your matches and enjoy premium features.</p>
          </div>

          <button className="btn primary" onClick={() => openPaywall()}>
            Unlock ₹{price}
          </button>
        </div>
      )}

      {/* MESSAGE MODAL */}

      {compose && (
        <Modal open onClose={() => setCompose(null)}>
          <div className="modal-icon">
            <Icon name="send" size={26} />
          </div>

          <h2>Message {compose.name}</h2>

          <p className="muted">
            Send a message and let them know you're interested.
          </p>

          <form className="note-form" onSubmit={sendNote}>
            <textarea
              autoFocus
              maxLength={300}
              rows={3}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={`Say something nice to ${compose.name}...`}
            />

            <button className="btn primary block" disabled={!note.trim()}>
              <Icon name="send" size={16} />
              Send & Like
            </button>
          </form>

          <button className="link muted" onClick={() => setCompose(null)}>
            Cancel
          </button>
        </Modal>
      )}

      {/* GUEST SIGNUP POPUP */}

      {guest && (
        <Modal open={nudge} onClose={() => setNudge(false)}>
          <div className="modal-icon">
            <Icon name="heart" size={28} fill="currentColor" stroke={0} />
          </div>

          <h2>Like what you see?</h2>

          <p className="muted">
            Create your free account to like people and find matches.
          </p>

          <Link className="btn primary block" to="/signup">
            Sign Up Free
          </Link>

          <Link className="btn ghost block" to="/login">
            I Have an Account
          </Link>

          <button className="link muted" onClick={() => setNudge(false)}>
            Keep Browsing
          </button>
        </Modal>
      )}
    </div>
  );
}
