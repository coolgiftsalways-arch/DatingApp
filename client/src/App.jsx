import { useEffect } from "react";
import {
  Navigate,
  Route,
  Routes,
  useNavigate,
  useLocation,
} from "react-router";

import { useApp } from "./AppContext.jsx";
import { syncPush } from "./pwa.js";

import Landing from "./pages/Landing.jsx";
import AuthPage from "./pages/AuthPage.jsx";
import Discover from "./pages/Discover.jsx";
import Messages from "./pages/Matches.jsx";
import Profile from "./pages/Profile.jsx";
import VideoCall from "./pages/VideoCall.jsx";
import VideoCalls from "./pages/VideoCalls.jsx";
import Likes from "./pages/Likes.jsx";
import Premium from "./pages/Premium.jsx";
import AdminGate from "./pages/admin/AdminGate.jsx";

import AppLayout from "./components/AppLayout.jsx";
import SiteHeader from "./components/SiteHeader.jsx";
import Paywall from "./components/Paywall.jsx";
import MatchModal from "./components/MatchModal.jsx";

export default function App() {
  const { me, loading, toastMsg } = useApp();

  const navigate = useNavigate();
  const { pathname, hash } = useLocation();

  // Notification navigation
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    const onMsg = (e) => {
      if (e.data?.type === "navigate") {
        navigate(new URL(e.data.url, window.location.href).pathname);
      }
    };

    navigator.serviceWorker.addEventListener("message", onMsg);

    return () => {
      navigator.serviceWorker.removeEventListener("message", onMsg);
    };
  }, [navigate]);

  // Push notifications
  useEffect(() => {
    if (me?.id) {
      syncPush().catch(() => {});
    }
  }, [me?.id]);

  // Scroll restoration
  useEffect(() => {
    if (hash) {
      document
        .getElementById(hash.slice(1))
        ?.scrollIntoView({ behavior: "smooth" });
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash, loading]);

  if (loading) {
    return (
      <div className="splash">
        <img src="/icons/icon.svg" width="64" height="64" alt="" />
      </div>
    );
  }

  return (
    <>
      {!me ? (
        // Public routes
        <Routes>
          <Route path="/" element={<Landing />} />

          <Route
            path="/browse"
            element={
              <div className="browse-page">
                <SiteHeader />
                <main className="browse-main">
                  <Discover guest />
                </main>
              </div>
            }
          />

          <Route path="/login" element={<AuthPage mode="login" />} />

          <Route path="/signup" element={<AuthPage mode="signup" />} />

          <Route path="/admin" element={<AdminGate />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      ) : (
        // Authenticated routes
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<Discover />} />

            <Route path="/matches" element={<Messages />} />

            <Route path="/chat/:id" element={<Messages />} />

            <Route path="/likes" element={<Likes />} />

            <Route path="/premium" element={<Premium />} />

            <Route path="/profile" element={<Profile />} />

            {/* Video Calls Dashboard */}
            <Route path="/video-call" element={<VideoCalls />} />

            {/* Individual Video Call */}
            <Route path="/video-call/:id" element={<VideoCall />} />
          </Route>

          <Route path="/admin" element={<AdminGate />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}

      {/* Global Payment Popup */}
      {me && <Paywall />}

      {/* Match Popup */}
      <MatchModal />

      {/* Toast */}
      {toastMsg && <div className="toast">{toastMsg}</div>}
    </>
  );
}
