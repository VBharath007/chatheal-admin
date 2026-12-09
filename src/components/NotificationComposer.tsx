"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Bell, Send, Users, User, X, CheckCircle2 } from "lucide-react";
import { api } from "@/lib/api";

type ClientItem = { id?: string; name?: string; email?: string; [k: string]: unknown };
type SentItem = {
  id: string;
  scope: "all" | "client";
  type: string;
  title: string;
  message: string;
  created_at: string;
  target_name: string;
};

export default function NotificationComposer({
  clients = [],
  demo = false,
}: {
  clients?: ClientItem[];
  demo?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<"all" | "client">("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [sent, setSent] = useState<SentItem[]>([]);

  async function loadSent() {
    if (demo) return;
    try {
      const list = await api("/notifications/sent", "GET", undefined, demo, true);
      if (Array.isArray(list)) setSent(list);
    } catch {}
  }

  useEffect(() => {
    if (open) void loadSent();
  }, [open]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    setStatusMsg("");
    if (!title.trim() || !message.trim()) {
      setErrorMsg("Enter a title and message.");
      return;
    }
    if (scope === "client" && !selectedIds.length) {
      setErrorMsg("Select at least one client.");
      return;
    }
    setBusy(true);
    try {
      if (!demo) {
        await api(
          "/notifications",
          "POST",
          {
            scope,
            target_user_ids: scope === "client" ? selectedIds : undefined,
            title: title.trim(),
            message: message.trim(),
            type: "coach_message",
          },
          demo,
          true,
        );
        await loadSent();
      }
      setStatusMsg(
        scope === "all"
          ? "Notification sent to all clients!"
          : `Notification sent to ${selectedIds.length} selected client${selectedIds.length === 1 ? "" : "s"}!`,
      );
      setTitle("");
      setMessage("");
      setSelectedIds([]);
    } catch (err) {
      setErrorMsg((err as Error)?.message || "Could not send notification.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setStatusMsg("");
          setErrorMsg("");
        }}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "6px",
          padding: "7px 12px",
          borderRadius: "999px",
          border: "1px solid #a7f3d0",
          background: "#ecfdf5",
          color: "#065f46",
          fontSize: "12.5px",
          fontWeight: 700,
          cursor: "pointer",
        }}
        title="Send notification to all clients or a specific client"
      >
        <Bell size={14} />
        <span>Notify Clients</span>
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
          aria-modal="true"
          aria-label="Send Client Notification"
          onClick={() => setOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(15, 23, 42, 0.45)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "560px",
              maxHeight: "90vh",
              overflowY: "auto",
              background: "#ffffff",
              borderRadius: "20px",
              padding: "24px",
              boxShadow: "0 24px 60px rgba(15, 23, 42, 0.25)",
              border: "1px solid #d1fae5",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
              <div>
                <h3 style={{ margin: 0, fontSize: "18px", color: "#0f2a24" }}>
                  Send Client Notification
                </h3>
                <p style={{ margin: "3px 0 0", fontSize: "12.5px", color: "#64748b" }}>
                  Send an announcement to all clients or a private message to selected client(s).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                style={{
                  width: "32px",
                  height: "32px",
                  borderRadius: "999px",
                  border: "1px solid #e2e8f0",
                  background: "#ffffff",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSend} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                <button
                  type="button"
                  onClick={() => setScope("all")}
                  style={{
                    padding: "10px 12px",
                    borderRadius: "12px",
                    border: scope === "all" ? "1.5px solid #0d7261" : "1px solid #cbd5e1",
                    background: scope === "all" ? "#f0fdfa" : "#ffffff",
                    color: scope === "all" ? "#0f766e" : "#334155",
                    fontWeight: 700,
                    fontSize: "13px",
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                  }}
                >
                  <Users size={15} /> All Clients
                </button>
                <button
                  type="button"
                  onClick={() => setScope("client")}
                  style={{
                    padding: "10px 12px",
                    borderRadius: "12px",
                    border: scope === "client" ? "1.5px solid #0d7261" : "1px solid #cbd5e1",
                    background: scope === "client" ? "#f0fdfa" : "#ffffff",
                    color: scope === "client" ? "#0f766e" : "#334155",
                    fontWeight: 700,
                    fontSize: "13px",
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                  }}
                >
                  <User size={15} /> Specific Client(s)
                </button>
              </div>

              {scope === "client" && (
                <div
                  style={{
                    maxHeight: "140px",
                    overflowY: "auto",
                    border: "1px solid #e2e8f0",
                    borderRadius: "12px",
                    padding: "8px",
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "6px",
                    background: "#f8fafc",
                  }}
                >
                  {!clients.length ? (
                    <span style={{ fontSize: "12.5px", color: "#64748b", padding: "6px" }}>
                      No active clients found.
                    </span>
                  ) : (
                    clients.map((c) => {
                      const cid = String(c.id || "");
                      if (!cid) return null;
                      const active = selectedIds.includes(cid);
                      return (
                        <button
                          key={cid}
                          type="button"
                          onClick={() =>
                            setSelectedIds((prev) =>
                              active ? prev.filter((id) => id !== cid) : [...prev, cid],
                            )
                          }
                          style={{
                            padding: "5px 11px",
                            borderRadius: "999px",
                            border: active ? "1.5px solid #0d7261" : "1px solid #cbd5e1",
                            background: active ? "#0d7261" : "#ffffff",
                            color: active ? "#ffffff" : "#1e293b",
                            fontSize: "12px",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          {String(c.name || c.email || cid)}
                        </button>
                      );
                    })
                  )}
                </div>
              )}

              <input
                type="text"
                maxLength={140}
                placeholder="Notification title (e.g. Hydration Reminder / Plan Update)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
              <textarea
                rows={3}
                maxLength={1200}
                placeholder="Write your message..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
              />

              {errorMsg && (
                <p style={{ margin: 0, color: "#dc2626", fontSize: "12.5px", fontWeight: 600 }}>
                  {errorMsg}
                </p>
              )}
              {statusMsg && (
                <p
                  style={{
                    margin: 0,
                    color: "#059669",
                    fontSize: "12.5px",
                    fontWeight: 700,
                    display: "flex",
                    alignItems: "center",
                    gap: "5px",
                  }}
                >
                  <CheckCircle2 size={15} /> {statusMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="btn primary"
                style={{ width: "100%" }}
              >
                <Send size={15} />
                <span>{busy ? "Sending..." : "Send Notification"}</span>
              </button>
            </form>

            {sent.length > 0 && (
              <div style={{ marginTop: "18px", borderTop: "1px solid #e2e8f0", paddingTop: "14px" }}>
                <strong style={{ fontSize: "13px", color: "#334155" }}>
                  Recent Sent Notifications
                </strong>
                <div style={{ marginTop: "8px", display: "flex", flexDirection: "column", gap: "8px", maxHeight: "170px", overflowY: "auto" }}>
                  {sent.slice(0, 10).map((s) => (
                    <div
                      key={s.id}
                      style={{
                        padding: "9px 11px",
                        borderRadius: "10px",
                        border: "1px solid #e2e8f0",
                        background: "#f8fafc",
                        fontSize: "12px",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", gap: "8px", marginBottom: "2px" }}>
                        <strong style={{ color: "#0f2a24" }}>{s.title}</strong>
                        <span
                          style={{
                            padding: "1px 8px",
                            borderRadius: "999px",
                            background: s.scope === "all" ? "#fef3c7" : "#ccfbf1",
                            color: s.scope === "all" ? "#92400e" : "#0f766e",
                            fontWeight: 700,
                            fontSize: "11px",
                          }}
                        >
                          {s.target_name}
                        </span>
                      </div>
                      <p style={{ margin: 0, color: "#475569" }}>{s.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
