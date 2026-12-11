// SessionsScreen.tsx - Telehealth virtual consultations
// SessionsScreen.tsx - Telehealth virtual consultations
"use client";

import {
  CalendarDays,
  Camera,
  CheckCircle2,
  Clock,
  Mic,
  Plus,
  ShieldCheck,
  Video,
  Wifi,
  Zap,
  Activity,
  Layers,
  Copy,
  Check,
  ExternalLink,
  Users,
  X,
  HeartPulse,
} from "lucide-react";
import { useEffect, useState } from "react";

import { usePortal } from "../portal-context";
import { Empty, WhatsAppIcon } from "../ui";

const fmt = (s: string) =>
  new Date(s).toLocaleString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

export default function SessionsScreen() {
  const {
    admin,
    section,
    setError,
    setNotice,
    sessions,
    setModal,
    setJoinUrl,
    call,
    open,
  } = usePortal();
  const [copiedId, setCopiedId] = useState<string>("");
  const [joinNotice, setJoinNotice] = useState<{
    session: any;
    message: string;
  } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!joinNotice) return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setJoinNotice(null);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearInterval(id);
      window.removeEventListener("keydown", onKey);
    };
  }, [joinNotice]);

  return (
    <>
      {(section === "sessions" || !section) && (
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          {/* Executive Telehealth Hero Banner with Seamless 3D Consultation Artwork */}
          <div className="lux-sessions-hero">
            <div className="lux-sessions-hero-content">
              <span className="lux-sessions-badge">
                <span className="lux-sessions-live-pulse" />
                <HeartPulse size={12} />
                LIVE VIDEO ROOM &bull; 1-ON-1 CALLS
              </span>
              <h1 className="lux-sessions-title">
                <span className="lux-title-navy">1-on-1</span>{" "}
                <span className="lux-title-botanical">Video Sessions.</span>
              </h1>
              <p className="lux-sessions-desc">
                Schedule 1-on-1 video calls with your clients and review their daily meals together.
              </p>
              <div className="lux-sessions-hero-actions">
                {admin && (
                  <button
                    className="lux-hero-publish-btn"
                    onClick={() => open("live", { minutes: 30 })}
                  >
                    <Plus size={16} />
                    <span>Schedule Video Call</span>
                  </button>
                )}
              </div>
            </div>

            <div className="lux-sessions-hero-art-wrap">
              <img
                src="/sessions-banner-3d.jpg"
                alt="Clinical Telehealth 3D Artwork"
                className="lux-sessions-hero-art"
              />
            </div>
          </div>

          {/* Telehealth System Diagnostics Bar */}
          <div className="lux-telehealth-telemetry">
            <div className="lux-telemetry-items">
              <span className="lux-telemetry-badge active">
                <CheckCircle2 size={15} /> Video &amp; Audio Ready
              </span>
              <span className="lux-telemetry-badge">
                <Camera size={14} /> Clear HD Video
              </span>
              <span className="lux-telemetry-badge">
                <Mic size={14} /> Clear Mic Audio
              </span>
              <span className="lux-telemetry-badge">
                <ShieldCheck size={14} style={{ color: "var(--text-0284c7)" }} /> Private &amp; Secure
              </span>
            </div>
            <div className="lux-telemetry-latency">
              <span>Connection Status:</span>
              <strong>Fast</strong>
            </div>
          </div>

          {/* Sessions Grid */}
          <div className="content-grid lux-sessions-grid">
            {sessions.map((s) => {
              const clientOrigin =
                process.env.NEXT_PUBLIC_CLIENT_URL ||
                process.env.NEXT_PUBLIC_CLIENT_PORTAL_URL ||
                (typeof window !== "undefined" &&
                !window.location.hostname.includes("localhost")
                  ? window.location.origin
                  : "http://localhost:3000");
              const shareLink =
                s.meeting_url ||
                (s.room
                  ? `${clientOrigin}/meet?room=${s.room}`
                  : `${clientOrigin}/sessions?session=${s.id}`);
              return (
              <section className="panel live-card lux-session-card" key={s.id}>
                <div className="lux-session-card-header">
                  <span className="lux-session-badge">
                    <span className="lux-session-dot" />
                    {s.category_name ? s.category_name.toUpperCase() : "TELEHEALTH ROOM"}
                  </span>
                  <div className="lux-session-icon-wrap">
                    <Video size={17} />
                  </div>
                </div>

                <h3 className="lux-session-title">
                  {s.title}
                </h3>

                <div className="lux-session-time-row">
                  <CalendarDays size={16} />
                  <span>{fmt(s.starts_at)}</span>
                </div>

                <div className="lux-session-duration-box">
                  <Clock size={14} />
                  <span>
                    {s.minutes} minutes allocated &bull;{" "}
                    {s.category_name
                      ? `${s.recipient_count || "All"} clients in ${s.category_name}`
                      : "1-on-1 Clinical Video"}
                  </span>
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "8px",
                    padding: "8px 12px",
                    borderRadius: "10px",
                    background: "#f0fdf4",
                    border: "1px solid #bbf7d0",
                    marginBottom: "12px",
                    fontSize: "12px",
                    color: "#166534",
                  }}
                >
                  <span
                    style={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      fontWeight: 600,
                    }}
                    title={shareLink}
                  >
                    {shareLink}
                  </span>
                  <div style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
                    <button
                      type="button"
                      className="btn secondary"
                      title="Copy meeting link"
                      style={{ padding: "4px 8px", fontSize: "11px", minHeight: "28px" }}
                      onClick={() => {
                        navigator.clipboard.writeText(shareLink);
                        setCopiedId(s.id);
                        setNotice("Meeting link copied!");
                        setTimeout(() => setCopiedId(""), 2000);
                      }}
                    >
                      {copiedId === s.id ? <Check size={12} /> : <Copy size={12} />}
                    </button>
                    <button
                      type="button"
                      className="btn secondary"
                      style={{
                        padding: "4px 8px",
                        fontSize: "11px",
                        minHeight: "28px",
                        background: "#25d366",
                        color: "#ffffff",
                        borderColor: "transparent",
                      }}
                      title="Share meeting link on WhatsApp"
                      onClick={() => {
                        const msg = `Hi! Join our ChatHeal ${s.category_name || "Wellness"} Live Session: *${s.title}*\n🕒 ${fmt(s.starts_at)}\n🔗 Join here: ${shareLink}`;
                        window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank");
                      }}
                    >
                      <WhatsAppIcon size={13} fullColor={false} />
                    </button>
                  </div>
                </div>

                <button
                  className="btn primary wide lux-session-launch-btn"
                  onClick={async () => {
                    try {
                      const result = await call(
                        "/live-sessions/" + s.id + "/join",
                      );
                      if (result.external) {
                        window.open(result.url, "_blank", "noopener,noreferrer");
                      } else {
                        setJoinUrl(result.url);
                        open("join", s);
                      }
                    } catch (e) {
                      setError("");
                      setJoinNotice({
                        session: s,
                        message: (e as Error).message,
                      });
                    }
                  }}
                >
                  <Camera size={16} />
                  <span>Launch Live Video Room</span>
                </button>

                <small className="lux-session-footer-note">
                  All clients in this category can join directly via the ChatHeal meeting link
                </small>
              </section>
              );
            })}
          </div>

          {!sessions.length && (
            <Empty
              title="No upcoming live consultations"
              text="Schedule a dedicated telehealth room to meet with clients for wellness check-ins."
              icon={<Video size={28} />}
            />
          )}

          {joinNotice && (() => {
            const s = joinNotice.session;
            const startsMs = s?.starts_at ? Date.parse(s.starts_at) : 0;
            const opensAtMs = startsMs ? startsMs - 10 * 60000 : 0;
            const remainingMs = opensAtMs ? opensAtMs - nowMs : 0;
            const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
            const hrs = Math.floor(totalSec / 3600);
            const mins = Math.floor((totalSec % 3600) / 60);
            const secs = totalSec % 60;
            const countdown = hrs > 0 ? `${hrs}h ${mins}m ${secs}s` : `${mins}m ${secs}s`;

            return (
              <div
                onClick={() => setJoinNotice(null)}
                style={{
                  position: "fixed",
                  inset: 0,
                  zIndex: 1200,
                  background: "rgba(11, 29, 23, 0.58)",
                  backdropFilter: "blur(8px)",
                  display: "grid",
                  placeItems: "center",
                  padding: "16px",
                }}
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  onClick={(ev) => ev.stopPropagation()}
                  style={{
                    width: "100%",
                    maxWidth: "430px",
                    borderRadius: "24px",
                    background: "#ffffff",
                    border: "1px solid #d5e6dc",
                    boxShadow: "0 28px 60px -12px rgba(6, 46, 34, 0.35)",
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      background: "linear-gradient(135deg, #0b3b2c 0%, #0d7261 100%)",
                      padding: "18px 20px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      color: "#ffffff",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <Clock size={18} />
                      <div>
                        <div style={{ fontSize: "10px", fontWeight: 800, letterSpacing: "0.08em", color: "#a7f3d0" }}>
                          LIVE ROOM ACCESS
                        </div>
                        <div style={{ fontSize: "16px", fontWeight: 800 }}>{s?.title || "Live Session"}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label="Close popup"
                      onClick={() => setJoinNotice(null)}
                      style={{
                        width: "34px",
                        height: "34px",
                        borderRadius: "999px",
                        border: "1px solid rgba(255,255,255,0.3)",
                        background: "rgba(255,255,255,0.14)",
                        color: "#ffffff",
                        display: "grid",
                        placeItems: "center",
                        cursor: "pointer",
                      }}
                    >
                      <X size={16} />
                    </button>
                  </div>
                  <div style={{ padding: "20px 22px 22px" }}>
                    <div
                      style={{
                        background: "#fffbeb",
                        border: "1px solid #fde68a",
                        color: "#92400e",
                        borderRadius: "14px",
                        padding: "12px 14px",
                        fontSize: "13.5px",
                        fontWeight: 700,
                        marginBottom: "14px",
                      }}
                    >
                      {joinNotice.message}
                    </div>
                    {s?.starts_at && (
                      <div
                        style={{
                          background: "#f4faf6",
                          border: "1px solid #dcece2",
                          borderRadius: "14px",
                          padding: "12px 14px",
                          display: "grid",
                          gap: "7px",
                          fontSize: "12.5px",
                          marginBottom: "16px",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between" }}>
                          <span style={{ color: "#5c746e" }}>Scheduled</span>
                          <strong>{fmt(s.starts_at)}</strong>
                        </div>
                        {opensAtMs > 0 && (
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <span style={{ color: "#5c746e" }}>Room Opens</span>
                            <strong style={{ color: "#0d7261" }}>{fmt(new Date(opensAtMs).toISOString())}</strong>
                          </div>
                        )}
                        {remainingMs > 0 && (
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <span style={{ color: "#5c746e" }}>Opens In</span>
                            <strong style={{ color: "#065f46" }}>{countdown}</strong>
                          </div>
                        )}
                      </div>
                    )}
                    <button
                      type="button"
                      className="btn primary wide"
                      onClick={() => setJoinNotice(null)}
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </>
  );
}
