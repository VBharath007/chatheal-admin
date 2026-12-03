"use client";

import {
  useState } from "react";
import {
  BadgeCheck,
  Check,
  Copy,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  User,
  RefreshCw,
} from "lucide-react";

import { usePortal } from "../portal-context";
import { Field } from "../ui";
import {
  evaluatePasswordStrength,
  generateStrongPassword,
} from "@/lib/passwordStrength";

export default function SettingsScreen() {
  const {
    admin,
    section,
    user,
    setUser,
    busy,
    setBusy,
    setError,
    setNotice,
    form,
    call,
    update,
  } = usePortal();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [pwStatus, setPwStatus] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [copiedPw, setCopiedPw] = useState(false);
  const strength = evaluatePasswordStrength(newPassword);

  const handleGenerateStrong = () => {
    const generated = generateStrongPassword(16);
    setNewPassword(generated);
    setConfirmPassword(generated);
    setShowPasswords(true);
    setPwStatus(null);
  };

  const handleCopyStrong = async () => {
    if (!newPassword) return;
    try {
      await navigator.clipboard.writeText(newPassword);
      setCopiedPw(true);
      setTimeout(() => setCopiedPw(false), 2000);
    } catch {}
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwStatus(null);
    if (!strength.isStrong) {
      setPwStatus({
        type: "err",
        text: "Please use a strong password (10+ characters with uppercase, lowercase, number, and symbol).",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwStatus({ type: "err", text: "New password and confirmation do not match." });
      return;
    }
    setPwBusy(true);
    try {
      await call("/auth/change-password", "POST", { currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwStatus({
        type: "ok",
        text: "Strong password saved! Save it in Chrome Password Manager and delete any old 'admin123' or breached saved entries.",
      });
    } catch (err) {
      setPwStatus({ type: "err", text: (err as Error)?.message || "Could not update password." });
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <>
      {section === "settings" && (
        <div className="settings-grid">
          {/* Practitioner Profile Section */}
          <section className="panel">
            <div className="section-heading" style={{ marginBottom: "20px" }}>
              <div>
                <span className="eyebrow">PRACTITIONER PROFILE</span>
                <h2>Practitioner Credentials & Workspace Settings</h2>
              </div>
            </div>

            {/* Profile Avatar Card */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "16px",
                padding: "16px 20px",
                background: "linear-gradient(135deg, var(--surface-f0f8f4) 0%, var(--surface-e6f5ec) 100%)",
                border: "1px solid rgba(13, 114, 97, 0.15)",
                borderRadius: "var(--radius-md)",
                marginBottom: "24px",
              }}
            >
              <span
                className="avatar large"
                style={{ width: "52px", height: "52px", fontSize: "20px" }}
              >
                {user.name.slice(0, 1)}
              </span>
              <div>
                <div
                  style={{ display: "flex", alignItems: "center", gap: "6px" }}
                >
                  <b style={{ fontSize: "16px", color: "var(--ink)" }}>
                    {user.name}
                  </b>
                  <BadgeCheck size={18} style={{ color: "var(--primary)" }} />
                </div>
                <small style={{ color: "var(--primary)", fontWeight: 600 }}>
                  {admin
                    ? "Certified Clinical Wellness Coach & Practice Lead"
                    : "Verified Wellness Journey"}
                </small>
                <div
                  style={{
                    fontSize: "11px",
                    color: "var(--muted)",
                    marginTop: "2px",
                  }}
                >
                  Organization: ChatHeal Precision Clinical Health
                </div>
              </div>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                try {
                  const u = await call("/profile", "PATCH", {
                    name: form.name || user.name,
                  });
                  setUser(u);
                  setNotice("Practitioner profile updated successfully");
                } catch (e) {
                  setError((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Field
                label="Full Legal Name"
                hint="Shown on client appointment invitations"
              >
                <input
                  defaultValue={user.name}
                  required
                  minLength={2}
                  placeholder="Enter full practitioner name"
                  onChange={(e) => update("name", e.target.value)}
                />
              </Field>

              <Field
                label="Practitioner Email"
                hint="Primary sign-in & notification address"
              >
                <div style={{ position: "relative" }}>
                  <input
                    value={user.email}
                    disabled
                    style={{
                      width: "100%",
                    }}
                  />
                </div>
              </Field>

              <Field label="Security & Privilege Level">
                <input
                  value={
                    admin
                      ? "Master Coach & Clinical Administrator (Full Access)"
                      : "Client Portal Member"
                  }
                  disabled
                />
              </Field>

              <button
                className="btn primary"
                disabled={busy}
                style={{ marginTop: "12px" }}
              >
                {busy ? "Saving Changes…" : "Save Profile Details"}
                <Check size={16} />
              </button>
            </form>

            {/* Change Password & Breach Protection Card */}
            <div
              style={{
                marginTop: "28px",
                paddingTop: "22px",
                borderTop: "1px solid rgba(13, 114, 97, 0.16)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
                <div>
                  <span className="eyebrow">SECURITY &amp; BREACH PROTECTION</span>
                  <h3 style={{ margin: "4px 0 0", fontSize: 17 }}>Change Password to a Strong Password</h3>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    className="btn secondary"
                    onClick={handleGenerateStrong}
                    style={{ padding: "7px 12px", fontSize: 12 }}
                  >
                    <RefreshCw size={13} /> Generate Strong
                  </button>
                  {newPassword && (
                    <button
                      type="button"
                      className="btn secondary"
                      onClick={() => void handleCopyStrong()}
                      style={{ padding: "7px 12px", fontSize: 12 }}
                    >
                      {copiedPw ? <Check size={13} /> : <Copy size={13} />} {copiedPw ? "Copied" : "Copy"}
                    </button>
                  )}
                </div>
              </div>

              <form onSubmit={handlePasswordSubmit}>
                <Field label="Current Password">
                  <div style={{ position: "relative" }}>
                    <input
                      type={showPasswords ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Enter current password"
                    />
                  </div>
                </Field>

                <Field label="New Strong Password" hint="10+ characters with uppercase, lowercase, number, and symbol">
                  <div style={{ position: "relative" }}>
                    <input
                      type={showPasswords ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Create or generate a strong password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasswords(!showPasswords)}
                      aria-label={showPasswords ? "Hide passwords" : "Show passwords"}
                      style={{
                        position: "absolute",
                        right: 10,
                        top: "50%",
                        transform: "translateY(-50%)",
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        color: "var(--muted)",
                      }}
                    >
                      {showPasswords ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </Field>

                {newPassword && (
                  <div style={{ margin: "-4px 0 12px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
                      <span>Password Strength</span>
                      <span style={{ color: strength.color }}>
                        {strength.isBlockedWeak ? "Breached / Too Common" : strength.label}
                      </span>
                    </div>
                    <div style={{ height: 6, borderRadius: 999, background: "#e2e8f0", overflow: "hidden" }}>
                      <div
                        style={{
                          width: `${(strength.score / 5) * 100}%`,
                          height: "100%",
                          background: strength.color,
                          transition: "width 0.2s ease",
                        }}
                      />
                    </div>
                  </div>
                )}

                <Field label="Confirm New Password">
                  <input
                    type={showPasswords ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new strong password"
                  />
                </Field>

                {pwStatus && (
                  <p
                    role="status"
                    style={{
                      padding: "10px 12px",
                      borderRadius: 10,
                      fontSize: 12.5,
                      fontWeight: 600,
                      marginBottom: 12,
                      background: pwStatus.type === "ok" ? "#ecfdf5" : "#fef2f2",
                      border: `1px solid ${pwStatus.type === "ok" ? "#a7f3d0" : "#fecaca"}`,
                      color: pwStatus.type === "ok" ? "#065f46" : "#991b1b",
                    }}
                  >
                    {pwStatus.text}
                  </p>
                )}

                <button
                  type="submit"
                  className="btn primary"
                  disabled={pwBusy}
                >
                  <KeyRound size={15} />
                  {pwBusy ? "Updating Password…" : "Update to Strong Password"}
                </button>
              </form>
            </div>
          </section>

          {/* Privacy, Compliance & Clinical Integrity Note */}
          <section className="panel settings-note">
            <div
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "12px",
                background: "rgba(13, 114, 97, 0.12)",
                color: "var(--primary)",
                display: "grid",
                placeItems: "center",
                marginBottom: "16px",
              }}
            >
              <ShieldCheck size={28} />
            </div>

            <span className="eyebrow">GOVERNANCE & PRIVACY</span>
            <h2>Clinical Security & Client Protection Standards</h2>

            <p>
              <strong>Confidential Client Records:</strong> All nutritional
              logs, medical goals, consultation notes, and video rooms are
              segregated and protected with role-based access rules.
            </p>

            <p>
              <strong>Prescribed Caloric Targets:</strong> Nutritional
              recommendations and macro distributions are locked to licensed
              coach approval, preventing automated or unverified dietary
              extremes.
            </p>

            <p>
              <strong>Telehealth Security:</strong> Video consultation streams
              use encrypted peer-to-peer WebRTC channels with zero intermediate
              server media recording.
            </p>

            <div
              style={{
                marginTop: "24px",
                paddingTop: "18px",
                borderTop: "1px solid rgba(13, 114, 97, 0.15)",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                fontSize: "12px",
                color: "var(--muted)",
              }}
            >
              <div
                style={{ display: "flex", alignItems: "center", gap: "8px" }}
              >
                <Lock size={14} style={{ color: "var(--primary)" }} />
                <span>256-Bit SSL/TLS Data Encryption</span>
              </div>
              <div
                style={{ display: "flex", alignItems: "center", gap: "8px" }}
              >
                <Globe size={14} style={{ color: "var(--primary)" }} />
                <span>Standard Global Timezone Sync Enabled</span>
              </div>
            </div>

            <p className="fine-print">
              Need to reassign credentials, export client records, or request
              administrative audit logs? Contact your ChatHeal administrator.
            </p>
          </section>
        </div>
      )}
    </>
  );
}
