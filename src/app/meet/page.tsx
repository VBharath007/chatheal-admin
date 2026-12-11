"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CalendarDays,
  Check,
  Clock,
  Copy,
  Lock,
  LogIn,
  Mic,
  MicOff,
  ShieldCheck,
  Video,
  VideoOff,
} from "lucide-react";
import { api } from "@/lib/api";
import LiveMeetingRoom from "@/components/LiveMeetingRoom";

type MeetUser = {
  id: string;
  name: string;
  email: string;
  role: string;
};

type MeetSession = {
  id: string;
  title: string;
  starts_at: string;
  minutes: number;
  room: string;
  category_id?: string;
  category_name?: string;
  meeting_url?: string;
};

function fmtTime(iso?: string) {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  return new Date(ms).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function AdminMeetContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const roomParam =
    searchParams.get("room") ||
    searchParams.get("code") ||
    searchParams.get("session") ||
    "";

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [user, setUser] = useState<MeetUser | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState("");

  const [roomCodeInput, setRoomCodeInput] = useState(roomParam);
  const [loadingSession, setLoadingSession] = useState(false);
  const [session, setSession] = useState<MeetSession | null>(null);
  const [sessionError, setSessionError] = useState("");

  const previewVideoRef = useRef<HTMLVideoElement>(null);
  const previewStreamRef = useRef<MediaStream | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [previewError, setPreviewError] = useState("");

  const [joined, setJoined] = useState(false);
  const [joinBusy, setJoinBusy] = useState(false);
  const [joinError, setJoinError] = useState("");
  const [copied, setCopied] = useState(false);

  function stopPreviewStream() {
    if (previewStreamRef.current) {
      previewStreamRef.current.getTracks().forEach((t) => t.stop());
      previewStreamRef.current = null;
    }
  }

  async function startPreview() {
    setPreviewError("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setPreviewError("Camera/mic preview requires HTTPS or localhost.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true,
      });
      previewStreamRef.current = stream;
      if (previewVideoRef.current) {
        previewVideoRef.current.srcObject = stream;
      }
    } catch {
      setPreviewError("Allow camera & microphone to preview before joining.");
      setCamOn(false);
      setMicOn(false);
    }
  }

  async function loadSessionByRoom(code: string) {
    const clean = code.trim();
    if (!clean) return;
    setLoadingSession(true);
    setSessionError("");
    try {
      const data = await api(`/live-sessions/room/${encodeURIComponent(clean)}`);
      setSession(data);
    } catch (e) {
      setSession(null);
      setSessionError(
        (e as Error).message || "Unable to find this live session.",
      );
    } finally {
      setLoadingSession(false);
    }
  }

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const me = await api("/auth/me");
        if (!active) return;
        setUser(me);
        if (roomParam) {
          await loadSessionByRoom(roomParam);
        }
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setCheckingAuth(false);
      }
    })();
    return () => {
      active = false;
      stopPreviewStream();
    };
  }, [roomParam]);

  useEffect(() => {
    if (user && session && !joined) {
      void startPreview();
    }
    return () => {
      if (joined) stopPreviewStream();
    };
  }, [user, session, joined]);

  function togglePreviewMic() {
    const next = !micOn;
    setMicOn(next);
    previewStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
  }

  function togglePreviewCam() {
    const next = !camOn;
    setCamOn(next);
    previewStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginBusy(true);
    setLoginError("");
    try {
      const res = await api("/auth/login", "POST", { email, password });
      setUser(res.user || res);
      if (roomParam) {
        await loadSessionByRoom(roomParam);
      }
    } catch (err) {
      setLoginError((err as Error).message || "Invalid email or password.");
    } finally {
      setLoginBusy(false);
    }
  }

  async function handleJoinNow() {
    if (!session) return;
    setJoinBusy(true);
    setJoinError("");
    try {
      const res = await api(`/live-sessions/${encodeURIComponent(session.id)}/join`);
      if (res.external && res.url) {
        stopPreviewStream();
        window.location.href = res.url;
        return;
      }
      stopPreviewStream();
      setJoined(true);
    } catch (err) {
      setJoinError((err as Error).message || "Unable to join live session yet.");
    } finally {
      setJoinBusy(false);
    }
  }

  if (joined && session && user) {
    return (
      <LiveMeetingRoom
        session={session}
        userName={user.name}
        isAdmin={user.role === "admin"}
        initialMicOn={micOn}
        initialCamOn={camOn}
        onLeave={() => {
          setJoined(false);
          router.push("/sessions");
        }}
      />
    );
  }

  const shareUrl =
    typeof window !== "undefined" && session?.room
      ? `${window.location.origin}/meet?room=${session.room}`
      : "";

  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          "radial-gradient(circle at 15% 15%, #ecfdf5 0%, #f8fafc 45%, #eef2ff 100%)",
        color: "#0f172a",
        display: "flex",
        flexDirection: "column",
        fontFamily: "var(--font-sans, system-ui, sans-serif)",
      }}
    >
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "16px 28px",
          borderBottom: "1px solid rgba(15, 23, 42, 0.08)",
          background: "rgba(255, 255, 255, 0.8)",
          backdropFilter: "blur(12px)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div
            style={{
              width: "36px",
              height: "36px",
              borderRadius: "10px",
              background: "linear-gradient(135deg, #0d7261 0%, #10b981 100%)",
              color: "#fff",
              display: "grid",
              placeItems: "center",
            }}
          >
            <Video size={18} />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: "16px", letterSpacing: "-0.02em" }}>
              ChatHeal Meet
            </div>
            <div style={{ fontSize: "11.5px", color: "#64748b" }}>
              Secure Live Wellness Consultation
            </div>
          </div>
        </div>

        {user ? (
          <div style={{ display: "flex", alignItems: "center", gap: "12px", fontSize: "13px" }}>
            <span style={{ color: "#475569" }}>
              Signed in as <strong>{user.name}</strong>
            </span>
            <button
              type="button"
              onClick={() => router.push("/sessions")}
              style={{
                padding: "7px 14px",
                borderRadius: "999px",
                border: "1px solid #cbd5e1",
                background: "#fff",
                color: "#0f172a",
                fontWeight: 600,
                fontSize: "12.5px",
                cursor: "pointer",
              }}
            >
              Portal
            </button>
          </div>
        ) : (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "12px",
              fontWeight: 600,
              color: "#0d7261",
            }}
          >
            <ShieldCheck size={15} /> Encrypted Room
          </span>
        )}
      </header>

      <main
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "32px 20px",
        }}
      >
        {checkingAuth ? (
          <div style={{ fontSize: "14px", color: "#475569", fontWeight: 600 }}>
            Loading ChatHeal Meet...
          </div>
        ) : !user ? (
          <div
            style={{
              width: "100%",
              maxWidth: "430px",
              background: "#ffffff",
              borderRadius: "24px",
              padding: "32px",
              boxShadow: "0 24px 60px rgba(15, 23, 42, 0.1)",
              border: "1px solid rgba(15, 23, 42, 0.08)",
            }}
          >
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "4px 10px",
                borderRadius: "999px",
                background: "#ecfdf5",
                color: "#047857",
                fontSize: "11px",
                fontWeight: 800,
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                marginBottom: "14px",
              }}
            >
              <Lock size={12} /> ChatHeal Live Session Login
            </div>

            <h1 style={{ margin: "0 0 6px", fontSize: "22px", fontWeight: 800 }}>
              Sign in to join your session
            </h1>
            <p style={{ margin: "0 0 20px", fontSize: "13.5px", color: "#64748b", lineHeight: 1.5 }}>
              {roomParam
                ? `Log in with your ChatHeal account to enter room ${roomParam}.`
                : "Log in with your ChatHeal account to join your live video consultation."}
            </p>

            {loginError && (
              <div
                style={{
                  padding: "10px 12px",
                  borderRadius: "10px",
                  background: "#fef2f2",
                  border: "1px solid #fecaca",
                  color: "#b91c1c",
                  fontSize: "12.5px",
                  fontWeight: 600,
                  marginBottom: "14px",
                }}
              >
                {loginError}
              </div>
            )}

            <form onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12.5px", fontWeight: 700, marginBottom: "6px" }}>
                  Email address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  style={{
                    width: "100%",
                    padding: "11px 14px",
                    borderRadius: "12px",
                    border: "1px solid #cbd5e1",
                    fontSize: "14px",
                    boxSizing: "border-box",
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12.5px", fontWeight: 700, marginBottom: "6px" }}>
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  style={{
                    width: "100%",
                    padding: "11px 14px",
                    borderRadius: "12px",
                    border: "1px solid #cbd5e1",
                    fontSize: "14px",
                    boxSizing: "border-box",
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={loginBusy}
                style={{
                  marginTop: "4px",
                  padding: "12px 18px",
                  borderRadius: "12px",
                  border: "none",
                  background: "linear-gradient(135deg, #0d7261 0%, #059669 100%)",
                  color: "#ffffff",
                  fontSize: "14px",
                  fontWeight: 700,
                  cursor: loginBusy ? "wait" : "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                }}
              >
                <LogIn size={16} />
                {loginBusy ? "Signing in..." : "Sign in & Continue to Meet"}
              </button>
            </form>
          </div>
        ) : !session ? (
          <div
            style={{
              width: "100%",
              maxWidth: "460px",
              background: "#ffffff",
              borderRadius: "24px",
              padding: "32px",
              boxShadow: "0 24px 60px rgba(15, 23, 42, 0.1)",
              border: "1px solid rgba(15, 23, 42, 0.08)",
            }}
          >
            <h1 style={{ margin: "0 0 8px", fontSize: "22px", fontWeight: 800 }}>
              Join a ChatHeal Meet
            </h1>
            <p style={{ margin: "0 0 18px", fontSize: "13.5px", color: "#64748b" }}>
              Enter your session room code (e.g. <code>chatheal-abc-defg-hij</code>) to enter the live room.
            </p>

            {sessionError && (
              <div
                style={{
                  padding: "10px 12px",
                  borderRadius: "10px",
                  background: "#fef2f2",
                  border: "1px solid #fecaca",
                  color: "#b91c1c",
                  fontSize: "12.5px",
                  fontWeight: 600,
                  marginBottom: "14px",
                }}
              >
                {sessionError}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (roomCodeInput.trim()) {
                  router.replace(`/meet?room=${encodeURIComponent(roomCodeInput.trim())}`);
                  void loadSessionByRoom(roomCodeInput.trim());
                }
              }}
              style={{ display: "flex", gap: "10px" }}
            >
              <input
                value={roomCodeInput}
                onChange={(e) => setRoomCodeInput(e.target.value)}
                placeholder="chatheal-xxx-xxxx-xxx"
                required
                style={{
                  flex: 1,
                  padding: "11px 14px",
                  borderRadius: "12px",
                  border: "1px solid #cbd5e1",
                  fontSize: "14px",
                }}
              />
              <button
                type="submit"
                disabled={loadingSession}
                style={{
                  padding: "11px 18px",
                  borderRadius: "12px",
                  border: "none",
                  background: "#0d7261",
                  color: "#fff",
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                {loadingSession ? "Checking..." : "Continue"}
                <ArrowRight size={15} />
              </button>
            </form>
          </div>
        ) : (
          <div
            style={{
              width: "100%",
              maxWidth: "980px",
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
              gap: "32px",
              alignItems: "center",
            }}
          >
            <div
              style={{
                position: "relative",
                aspectRatio: "16 / 10",
                borderRadius: "22px",
                overflow: "hidden",
                background: "#0f172a",
                boxShadow: "0 24px 60px rgba(15, 23, 42, 0.22)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {camOn && !previewError ? (
                <video
                  ref={previewVideoRef}
                  autoPlay
                  playsInline
                  muted
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    transform: "scaleX(-1)",
                  }}
                />
              ) : (
                <div style={{ textAlign: "center", color: "#cbd5e1", padding: "20px" }}>
                  <div
                    style={{
                      width: "72px",
                      height: "72px",
                      borderRadius: "999px",
                      background: "#0d7261",
                      color: "#fff",
                      fontSize: "24px",
                      fontWeight: 800,
                      display: "grid",
                      placeItems: "center",
                      margin: "0 auto 12px",
                    }}
                  >
                    {user.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div style={{ fontSize: "13px" }}>
                    {previewError || "Camera is turned off"}
                  </div>
                </div>
              )}

              <div
                style={{
                  position: "absolute",
                  top: "14px",
                  left: "14px",
                  padding: "5px 12px",
                  borderRadius: "999px",
                  background: "rgba(15, 23, 42, 0.65)",
                  color: "#f8fafc",
                  fontSize: "12px",
                  fontWeight: 600,
                }}
              >
                {user.name}
              </div>

              <div
                style={{
                  position: "absolute",
                  bottom: "16px",
                  left: "50%",
                  transform: "translateX(-50%)",
                  display: "flex",
                  gap: "12px",
                }}
              >
                <button
                  type="button"
                  onClick={togglePreviewMic}
                  title={micOn ? "Mute microphone" : "Unmute microphone"}
                  style={{
                    width: "46px",
                    height: "46px",
                    borderRadius: "999px",
                    border: "1px solid rgba(255,255,255,0.22)",
                    background: micOn ? "rgba(15, 23, 42, 0.72)" : "#dc2626",
                    color: "#fff",
                    display: "grid",
                    placeItems: "center",
                    cursor: "pointer",
                  }}
                >
                  {micOn ? <Mic size={18} /> : <MicOff size={18} />}
                </button>
                <button
                  type="button"
                  onClick={togglePreviewCam}
                  title={camOn ? "Turn off camera" : "Turn on camera"}
                  style={{
                    width: "46px",
                    height: "46px",
                    borderRadius: "999px",
                    border: "1px solid rgba(255,255,255,0.22)",
                    background: camOn ? "rgba(15, 23, 42, 0.72)" : "#dc2626",
                    color: "#fff",
                    display: "grid",
                    placeItems: "center",
                    cursor: "pointer",
                  }}
                >
                  {camOn ? <Video size={18} /> : <VideoOff size={18} />}
                </button>
              </div>
            </div>

            <div
              style={{
                background: "#ffffff",
                borderRadius: "24px",
                padding: "28px",
                boxShadow: "0 20px 50px rgba(15, 23, 42, 0.08)",
                border: "1px solid rgba(15, 23, 42, 0.07)",
              }}
            >
              <span
                style={{
                  display: "inline-block",
                  padding: "4px 10px",
                  borderRadius: "999px",
                  background: "#ecfdf5",
                  color: "#047857",
                  fontSize: "11px",
                  fontWeight: 800,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  marginBottom: "10px",
                }}
              >
                {session.category_name || "1-on-1 Live Consultation"}
              </span>

              <h1 style={{ margin: "0 0 10px", fontSize: "24px", fontWeight: 800 }}>
                Ready to join?
              </h1>
              <div style={{ fontSize: "16px", fontWeight: 700, color: "#0f2a24", marginBottom: "12px" }}>
                {session.title}
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                  fontSize: "13px",
                  color: "#475569",
                  marginBottom: "18px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <CalendarDays size={15} style={{ color: "#0d7261" }} />
                  <span>{fmtTime(session.starts_at)}</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <Clock size={15} style={{ color: "#0d7261" }} />
                  <span>{session.minutes} minutes</span>
                </div>
              </div>

              {shareUrl && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "8px",
                    padding: "8px 12px",
                    borderRadius: "10px",
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    marginBottom: "16px",
                    fontSize: "12px",
                  }}
                >
                  <span
                    style={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      color: "#334155",
                      fontWeight: 600,
                    }}
                  >
                    {session.room}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(shareUrl);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    style={{
                      border: "none",
                      background: "transparent",
                      color: "#0d7261",
                      fontWeight: 700,
                      fontSize: "12px",
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      flexShrink: 0,
                    }}
                  >
                    {copied ? <Check size={13} /> : <Copy size={13} />}
                    {copied ? "Copied" : "Copy link"}
                  </button>
                </div>
              )}

              {joinError && (
                <div
                  style={{
                    padding: "10px 12px",
                    borderRadius: "10px",
                    background: "#fef3c7",
                    border: "1px solid #fde68a",
                    color: "#92400e",
                    fontSize: "12.5px",
                    fontWeight: 600,
                    marginBottom: "14px",
                  }}
                >
                  {joinError}
                </div>
              )}

              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  disabled={joinBusy}
                  onClick={() => void handleJoinNow()}
                  style={{
                    flex: 1,
                    minWidth: "160px",
                    padding: "13px 22px",
                    borderRadius: "999px",
                    border: "none",
                    background: "linear-gradient(135deg, #0d7261 0%, #059669 100%)",
                    color: "#ffffff",
                    fontSize: "15px",
                    fontWeight: 700,
                    cursor: joinBusy ? "wait" : "pointer",
                  }}
                >
                  {joinBusy ? "Joining..." : "Join now"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopPreviewStream();
                    router.push("/sessions");
                  }}
                  style={{
                    padding: "13px 18px",
                    borderRadius: "999px",
                    border: "1px solid #cbd5e1",
                    background: "#ffffff",
                    color: "#334155",
                    fontSize: "13.5px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Back to Sessions
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function AdminMeetPage() {
  return (
    <Suspense
      fallback={
        <div style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
          Loading ChatHeal Meet...
        </div>
      }
    >
      <AdminMeetContent />
    </Suspense>
  );
}
