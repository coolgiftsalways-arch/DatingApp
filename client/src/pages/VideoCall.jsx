import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { useApp } from "../AppContext.jsx";
import Icon from "../components/Icon.jsx";
import "./VideoCall.css";

export default function VideoCall() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const { me, openPaywall, toast } = useApp();

  const matchUser = location.state?.matchUser || {
    name: "Your Match",
    age: "",
    photo: "",
  };

  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [cameraOn, setCameraOn] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [cameraError, setCameraError] = useState("");

  useEffect(() => {
    if (!me?.isPaid) {
      openPaywall(
        "Unlock your one-time payment to chat and video call your matches.",
      );
      navigate("/matches", { replace: true });
    }
  }, [me?.isPaid]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const enableCamera = async () => {
    setCameraError("");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      setCameraOn(true);
      setMicOn(true);
    } catch (error) {
      console.error(error);

      setCameraError(
        "Unable to access camera or microphone. Please allow permissions.",
      );
    }
  };

  const toggleCamera = () => {
    const track = streamRef.current?.getVideoTracks()[0];

    if (!track) {
      enableCamera();
      return;
    }

    track.enabled = !track.enabled;
    setCameraOn(track.enabled);
  };

  const toggleMic = () => {
    const track = streamRef.current?.getAudioTracks()[0];

    if (!track) return;

    track.enabled = !track.enabled;
    setMicOn(track.enabled);
  };

  const endCall = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());

    streamRef.current = null;

    setCameraOn(false);

    toast("Video call ended");

    navigate("/matches");
  };

  if (!me?.isPaid) return null;

  return (
    <main className="video-call-page">
      <header className="video-call-header">
        <Link to="/matches" className="video-back">
          <Icon name="arrowLeft" size={19} />
          Back to matches
        </Link>

        <span className="video-secure">
          <Icon name="shield" size={16} />
          Private connection
        </span>
      </header>

      <section className="video-call-layout">
        <div className="video-stage-wrap">
          <div className="video-stage">
            {/* Remote user video placeholder */}
            <div className="remote-video-placeholder">
              {matchUser.photo ? (
                <img src={matchUser.photo} alt={matchUser.name} />
              ) : (
                <div className="video-person-avatar">
                  {matchUser.name.charAt(0).toUpperCase()}
                </div>
              )}

              <div className="remote-video-overlay">
                <span className="video-live-dot" />

                <div>
                  <b>
                    {matchUser.name}
                    {matchUser.age ? `, ${matchUser.age}` : ""}
                  </b>

                  <small>Waiting for connection...</small>
                </div>
              </div>

              <div className="video-stage-message">
                <div className="video-stage-icon">
                  <Icon name="camera" size={28} />
                </div>

                <h2>Your next great connection starts here.</h2>

                <p>
                  When the other person joins, their video will appear here.
                </p>
              </div>
            </div>

            {/* Local camera */}
            <div className="local-video-box">
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className={cameraOn ? "is-visible" : ""}
              />

              {!cameraOn && (
                <div className="local-video-off">
                  <Icon name="user" size={25} />
                  <span>Your camera</span>
                </div>
              )}

              <span className="local-video-label">You</span>
            </div>
          </div>

          {/* Video controls */}
          <div className="video-controls">
            <button
              className={`video-control ${!micOn ? "is-off" : ""}`}
              onClick={toggleMic}
            >
              <Icon name={micOn ? "mic" : "micOff"} size={22} />

              <span>{micOn ? "Mute" : "Unmute"}</span>
            </button>

            <button
              className={`video-control ${!cameraOn ? "is-off" : ""}`}
              onClick={toggleCamera}
            >
              <Icon name="camera" size={22} />

              <span>{cameraOn ? "Camera on" : "Camera off"}</span>
            </button>

            <button className="video-control video-end" onClick={endCall}>
              <Icon name="phoneEnd" size={22} />

              <span>End</span>
            </button>
          </div>
        </div>

        {/* Right information panel */}
        <aside className="video-side-panel">
          <div className="video-side-icon">
            <Icon name="sparkles" size={26} />
          </div>

          <span className="video-eyebrow">SPARKMATCH VIDEO</span>

          <h1>Make it a face-to-face moment.</h1>

          <p className="video-side-copy">
            A little hello can turn a match into something meaningful.
          </p>

          <div className="video-check-list">
            <div>
              <Icon name="check" size={18} />
              Find a quiet, well-lit place
            </div>

            <div>
              <Icon name="check" size={18} />
              Check your camera and microphone
            </div>

            <div>
              <Icon name="check" size={18} />
              Continue only when both people agree
            </div>
          </div>

          <button
            className="btn primary block video-start-btn"
            onClick={enableCamera}
            disabled={cameraOn}
          >
            <Icon name="camera" size={19} />

            {cameraOn ? "Camera is ready" : "Check my camera"}
          </button>

          {cameraError && <p className="video-error">{cameraError}</p>}

          <p className="video-demo-note">
            Camera preview is available. Connecting two users requires the
            WebRTC video-call server.
          </p>
        </aside>
      </section>
    </main>
  );
}
