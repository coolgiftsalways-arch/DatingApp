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
  const {
    me,
    setMe,
    price,
    toast,
    setNewMatch,
    openPaywall,
    openCheckout,
    refreshLikes,
  } = useApp();

  const navigate = useNavigate();

  const [profiles, setProfiles] = useState(null);
  const [show, setShow] = useState(getShowPref);
  const [compose, setCompose] = useState(null);
  const [note, setNote] = useState("");
  const [search, setSearch] = useState("");

  // ==========================================
  // LOAD PROFILES
  // ==========================================

  const loadProfiles = useCallback(async () => {
    try {
      setProfiles(null);

      let result;

      if (guest) {
        result = await api(
          `/browse?show=${show}&exclude=${getSeen().join(",")}&limit=9`
        );
      } else {
        result = await api("/discover?limit=9");
      }

      setProfiles((result.profiles || []).slice(0, PROFILE_LIMIT));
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
  // LIKE / PASS / SUPER LIKE
  // ==========================================

  async function handleSwipe(liked, profile, message = "", superLike = false) {
    if (!profile) return;

    if (guest && liked) {
      savePendingLike(profile);

      navigate("/signup", {
        state: {
          likeName: profile.name,
        },
      });

      return;
    }

    if (superLike && !guest && me.superLikesLeft <= 0) {
      openCheckout(
        "superlikes",
        `You're out of Super Likes for today. Get 5 more to stand out to ${profile.name}.`
      );
      return;
    }

    setProfiles((current) =>
      (current || []).filter((item) => item.id !== profile.id)
    );

    if (guest) {
      addSeen(profile.id);
      return;
    }

    try {
      const result = await api("/swipe", {
        method: "POST",
        body: {
          targetId: profile.id,
          liked,
          note: message,
          superLike,
        },
      });

      if (result.me) {
        setMe(result.me);
      }

      if (result.match) {
        setNewMatch(result.match);
      } else if (result.messageSent) {
        toast(`Message sent to ${profile.name}!`);
      } else if (superLike) {
        toast(`⭐ You Super Liked ${profile.name}!`);
      } else if (liked) {
        toast(`You liked ${profile.name} ❤️`);
      }

      if (profile.superLiked || result.match) {
        refreshLikes();
      }
    } catch (error) {
      toast(error.message);
      await loadProfiles();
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
      openPaywall(
        `Unlock premium to message ${profile.name}.`
      );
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
  // BOOST
  // ==========================================

  const [, tick] = useState(0);

  useEffect(() => {
    if (!me?.boostUntil) return;

    const timer = setInterval(() => {
      tick((value) => value + 1);
    }, 30000);

    return () => clearInterval(timer);
  }, [me?.boostUntil]);

  const boostLeft = me?.boostUntil
    ? Math.max(
        0,
        Math.ceil(
          (new Date(me.boostUntil) - Date.now()) / 60000
        )
      )
    : 0;

  async function boost() {
    if (guest) {
      navigate("/signup");
      return;
    }

    if (boostLeft) {
      toast(`⚡ You're boosted for ${boostLeft} more min`);
      return;
    }

    if (!me?.boosts) {
      openCheckout(
        "boost",
        "Be one of the first profiles people see for the next 30 minutes."
      );
      return;
    }

    try {
      const result = await api("/boost", {
        method: "POST",
      });

      if (result.user) {
        setMe(result.user);
      }

      toast("⚡ Boosted! You are at the front for 30 minutes.");
    } catch (error) {
      toast(error.message);
    }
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
          <span className="discover-eyebrow">
            FIND YOUR CONNECTION
          </span>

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
            <button
              onClick={() => setSearch("")}
              aria-label="Clear search"
            >
              <Icon name="x" size={17} />
            </button>
          )}
        </label>

        <span className="discover-total">
          {filteredProfiles.length} people available
        </span>
      </div>

      {/* PROFILE GRID */}

      {filteredProfiles.length > 0 ? (
        <section className="discover-profile-grid">
          {filteredProfiles.map((profile, index) => {
            const cardPhoto = LOCAL_PROFILE_IMAGES[index];

            return (
              <article
                className="discover-profile-card"
                key={profile.id}
              >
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

                  {/* PROFILE DETAILS */}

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
                    {profile.bio ||
                      "Looking to meet someone special."}
                  </p>

                  {/* ACTION BUTTONS */}

                  <div className="discover-profile-actions">

                    {/* PASS */}

                    <button
                      className="discover-pass-btn"
                      title="Pass"
                      onClick={() =>
                        handleSwipe(false, profile)
                      }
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

                    {/* SUPER LIKE */}

                    {!guest && (
                      <button
                        className="discover-super-btn"
                        title="Super Like"
                        onClick={() =>
                          handleSwipe(true, profile, "", true)
                        }
                      >
                        <Icon name="star" size={18} />
                      </button>
                    )}

                    {/* LIKE */}

                    <button
                      className="discover-like-btn"
                      title="Like"
                      onClick={() =>
                        handleSwipe(true, profile)
                      }
                    >
                      <Icon
                        name="heart"
                        size={19}
                        fill="currentColor"
                      />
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

          <h2>
            {search
              ? "No profiles found"
              : "No more profiles available"}
          </h2>

          <p>
            {search
              ? "Try another name or city."
              : "Come back later to discover new people."}
          </p>

          {search ? (
            <button
              className="btn primary"
              onClick={() => setSearch("")}
            >
              Clear Search
            </button>
          ) : (
            <button
              className="btn primary"
              onClick={startOver}
            >
              <Icon name="refresh" size={17} />
              See Profiles Again
            </button>
          )}
        </div>
      )}

      {/* BOOST BUTTON */}

      {!guest && (
        <div className="discover-boost-banner">
          <div>
            <b>Get More Visibility ⚡</b>
            <p>
              {boostLeft
                ? `Your boost is active for ${boostLeft} more minutes.`
                : "Move your profile to the front."}
            </p>
          </div>

          <button className="btn primary" onClick={boost}>
            {boostLeft ? "Boost Active" : "Boost Profile"}
          </button>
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
            <p>
              Message your matches and enjoy premium features.
            </p>
          </div>

          <button
            className="btn primary"
            onClick={() => openPaywall()}
          >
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

            <button
              className="btn primary block"
              disabled={!note.trim()}
            >
              <Icon name="send" size={16} />
              Send & Like
            </button>
          </form>

          <button
            className="link muted"
            onClick={() => setCompose(null)}
          >
            Cancel
          </button>
        </Modal>
      )}

      {/* GUEST SIGNUP POPUP */}

      {guest && (
        <Modal open={false} onClose={() => {}}>
          <h2>Like what you see?</h2>
          <p>Create your free account to find matches.</Link>
        </Modal>
      )}

    </div>
  );
}