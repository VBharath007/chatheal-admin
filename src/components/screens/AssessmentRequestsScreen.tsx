"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CreditCard,
  Mail,
  Phone,
  RefreshCw,
  Send,
  Trash2,
} from "lucide-react";
import { api } from "@/lib/api";
import { usePortal } from "../portal-context";

type PublicAssessment = {
  id: string;
  name: string;
  email: string;
  phone: string;
  data: {
    age?: string;
    gender?: string;
    heightCm?: string;
    weightKg?: string;
    dietType?: string;
    healthConditions?: string[];
    otherCondition?: string;
    wellnessGoals?: string[];
    recommendedPlan?: string;
    recommendationReason?: string;
  };
  status: "submitted" | "reviewed" | "paid";
  owner_message: string;
  assigned_plan?: string;
  recommended_package: string;
  selected_package: string;
  amount: number;
  payment_ref: string;
  paid_at: string;
  created_at: string;
};

const DIET_TYPE_LABELS: Record<string, string> = {
  veg: "Vegetarian",
  non_veg: "Non-Vegetarian",
  eggetarian: "Eggetarian",
  vegan: "Vegan",
  jain: "Jain / Sattvic",
};

const CONDITION_LABELS: Record<string, string> = {
  pcod: "PCOD / PCOS",
  thyroid: "Thyroid Imbalance",
  diabetes: "Diabetes / Blood Sugar",
  cholesterol: "Cholesterol / Heart",
  fatty_liver: "Fatty Liver",
  weight: "Weight & Stubborn Fat",
  gut: "Gut Health & Bloating",
  fatigue: "Tiredness / Low Energy",
  hair_skin: "Hair Fall & Skin Concerns",
  hypertension: "High Blood Pressure (BP)",
  general: "None / Stay Healthy",
  other: "Other Health Concern",
};

const GOAL_LABELS: Record<string, string> = {
  fat_loss: "Weight & Fat Loss",
  muscle_tone: "Strength & Toning",
  hormone_balance: "Hormone Balance",
  gut_reset: "Better Digestion",
  restorative_sleep: "Deep Sleep & Less Stress",
  disease_reversal: "Improve Health Reports",
  glowing_skin: "Glowing Skin & Hair",
};

const formatDietType = (raw?: string) => {
  const key = String(raw || "").trim();
  return DIET_TYPE_LABELS[key] || DIET_TYPE_LABELS[key.toLowerCase()] || key || "—";
};

const formatConditions = (list?: string[], otherText?: string) => {
  if (!Array.isArray(list) || !list.length) return otherText?.trim() || "—";
  const mapped = list.map((c) => {
    const key = String(c || "").trim();
    if (key === "other" && otherText?.trim()) {
      return `Other: ${otherText.trim()}`;
    }
    return CONDITION_LABELS[key] || CONDITION_LABELS[key.toLowerCase()] || key;
  });
  return mapped.join(", ");
};

const formatGoals = (list?: string[]) => {
  if (!Array.isArray(list) || !list.length) return "—";
  return list
    .map((g) => {
      const key = String(g || "").trim();
      return GOAL_LABELS[key] || GOAL_LABELS[key.toLowerCase()] || key;
    })
    .join(", ");
};

const PACKAGES = [
  "1-Month Kickstart",
  "3-Month Metabolic Reset",
  "6-Month Transformation",
];

const PLAN_OPTIONS = [
  "Weight Loss Plan",
  "Hormone Balance Plan",
  "Gut Health Plan",
  "Therapeutic Nutrition Plan",
  "Muscle Gain Plan",
  "Weight Loss + Gut Health Plan",
  "PCOD / PCOS Recovery Plan",
  "Thyroid & Metabolic Plan",
  "Diabetes / Blood Sugar Plan",
  "Complete Wellness Plan",
];

export default function AssessmentRequestsScreen() {
  const { demo, user } = usePortal();
  const [items, setItems] = useState<PublicAssessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "submitted" | "reviewed" | "paid">("all");
  const [replies, setReplies] = useState<Record<string, { msg: string; pkg: string; plan: string }>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function load() {
    if (demo || !user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const list = await api("/public-assessments");
      const arr = Array.isArray(list) ? list : [];
      setItems(arr);
      setReplies((prev) => {
        const next = { ...prev };
        for (const r of arr) {
          if (!next[r.id]) {
            next[r.id] = {
              msg: r.owner_message || "",
              pkg: r.recommended_package || PACKAGES[1],
              plan: r.assigned_plan || r.data?.recommendedPlan || PLAN_OPTIONS[0],
            };
          }
        }
        return next;
      });
    } catch (e) {
      setError((e as Error)?.message || "Could not load assessment requests.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [demo, user?.id]);

  async function sendReply(id: string) {
    const draft = replies[id];
    if (!draft?.msg.trim()) {
      setError("Please enter a return message for the client.");
      return;
    }
    setBusyId(id);
    setError("");
    setNotice("");
    try {
      const updated = await api(`/public-assessments/${id}/reply`, "POST", {
        owner_message: draft.msg.trim(),
        recommended_package: draft.pkg || "",
        assigned_plan: draft.plan || "",
      });
      setItems((old) => old.map((x) => (x.id === id ? updated : x)));
      setNotice("Assigned plan & coach message sent to client!");
    } catch (e) {
      setError((e as Error)?.message || "Failed to send reply.");
    } finally {
      setBusyId(null);
    }
  }

  async function removeItem(id: string) {
    if (!window.confirm("Delete this assessment request?")) return;
    setBusyId(id);
    try {
      await api(`/public-assessments/${id}`, "DELETE");
      setItems((old) => old.filter((x) => x.id !== id));
    } catch (e) {
      setError((e as Error)?.message || "Failed to delete.");
    } finally {
      setBusyId(null);
    }
  }

  const filtered =
    filter === "all" ? items : items.filter((x) => x.status === filter);

  return (
    <section className="panel" style={{ padding: "24px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
          marginBottom: "20px",
        }}
      >
        <div>
          <span className="pill">
            <ClipboardCheck size={14} /> Website Intake
          </span>
          <h2 style={{ margin: "8px 0 4px" }}>
            Personalized Nutrition &amp; Wellness Assessments
          </h2>
          <p className="hint" style={{ margin: 0 }}>
            Review client assessments, send your return message + package payment option, and track paid clients.
          </p>
        </div>
        <button type="button" className="btn secondary" onClick={() => void load()}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "18px" }}>
        {(
          [
            ["all", `All (${items.length})`],
            ["submitted", `Pending Review (${items.filter((x) => x.status === "submitted").length})`],
            ["reviewed", `Awaiting Payment (${items.filter((x) => x.status === "reviewed").length})`],
            ["paid", `Paid Clients (${items.filter((x) => x.status === "paid").length})`],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            className={filter === k ? "btn primary" : "btn secondary"}
            onClick={() => setFilter(k)}
          >
            {label}
          </button>
        ))}
      </div>

      {notice && (
        <div
          className="message"
          style={{
            background: "#ecfdf5",
            borderColor: "#a7f3d0",
            color: "#065f46",
            marginBottom: "14px",
          }}
        >
          {notice}
        </div>
      )}
      {error && (
        <div
          className="message"
          style={{
            background: "#fef2f2",
            borderColor: "#fecaca",
            color: "#991b1b",
            marginBottom: "14px",
          }}
        >
          {error}
        </div>
      )}

      {loading ? (
        <p className="hint">Loading assessments...</p>
      ) : !filtered.length ? (
        <p className="hint">No assessment requests in this view yet.</p>
      ) : (
        <div style={{ display: "grid", gap: "16px" }}>
          {filtered.map((item) => {
            const draft = replies[item.id] || {
              msg: item.owner_message || "",
              pkg: item.recommended_package || PACKAGES[1],
            };
            const isPaid = item.status === "paid";
            const isReviewed = item.status === "reviewed";
            return (
              <article
                key={item.id}
                style={{
                  border: "1px solid #d1e7dd",
                  borderRadius: "14px",
                  padding: "18px",
                  background: "#ffffff",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    flexWrap: "wrap",
                    gap: "12px",
                  }}
                >
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                      <strong style={{ fontSize: "17px" }}>{item.name}</strong>
                      <span
                        className="pill"
                        style={{
                          background: isPaid
                            ? "#dcfce7"
                            : isReviewed
                              ? "#fef3c7"
                              : "#e0f2fe",
                          color: isPaid
                            ? "#166534"
                            : isReviewed
                              ? "#92400e"
                              : "#075985",
                        }}
                      >
                        {isPaid ? (
                          <>
                            <CheckCircle2 size={13} /> PAID
                          </>
                        ) : isReviewed ? (
                          <>
                            <CreditCard size={13} /> Awaiting Payment
                          </>
                        ) : (
                          <>
                            <Clock size={13} /> Pending Review
                          </>
                        )}
                      </span>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        gap: "16px",
                        flexWrap: "wrap",
                        marginTop: "6px",
                        fontSize: "13px",
                        color: "#475569",
                      }}
                    >
                      <span>
                        <Mail size={13} style={{ display: "inline", marginRight: "4px" }} />
                        {item.email}
                      </span>
                      <span>
                        <Phone size={13} style={{ display: "inline", marginRight: "4px" }} />
                        {item.phone}
                      </span>
                      <span>Submitted: {item.created_at.slice(0, 10)}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn secondary"
                    style={{ color: "#dc2626", padding: "6px 10px" }}
                    disabled={busyId === item.id}
                    onClick={() => void removeItem(item.id)}
                    aria-label={`Delete ${item.name}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                    gap: "10px",
                    marginTop: "14px",
                    padding: "12px",
                    borderRadius: "10px",
                    background: "#f8fafc",
                    fontSize: "13px",
                  }}
                >
                  <div>
                    <strong>Age / Gender:</strong> {item.data?.age || "—"} / {item.data?.gender || "—"}
                  </div>
                  <div>
                    <strong>Height / Weight:</strong> {item.data?.heightCm || "—"} cm / {item.data?.weightKg || "—"} kg
                  </div>
                  <div>
                    <strong>Diet Type:</strong> {formatDietType(item.data?.dietType)}
                  </div>
                  <div>
                    <strong>Conditions:</strong>{" "}
                    {formatConditions(item.data?.healthConditions, item.data?.otherCondition)}
                  </div>
                  <div>
                    <strong>Goals:</strong>{" "}
                    {formatGoals(item.data?.wellnessGoals)}
                  </div>
                  {item.assigned_plan && (
                    <div style={{ gridColumn: "1 / -1", color: "#065f46" }}>
                      <strong>Coach Assigned Plan:</strong> {item.assigned_plan}
                    </div>
                  )}
                </div>

                {isPaid && (
                  <div
                    style={{
                      marginTop: "12px",
                      padding: "10px 14px",
                      borderRadius: "10px",
                      background: "#ecfdf5",
                      border: "1px solid #a7f3d0",
                      color: "#065f46",
                      fontSize: "13px",
                    }}
                  >
                    <strong>Payment Received:</strong> {item.selected_package} — ₹
                    {item.amount.toLocaleString("en-IN")} · Ref: {item.payment_ref} · Paid on{" "}
                    {item.paid_at.slice(0, 10)}
                  </div>
                )}

                <div
                  style={{
                    marginTop: "14px",
                    display: "grid",
                    gap: "12px",
                    borderTop: "1px solid #e2e8f0",
                    paddingTop: "14px",
                  }}
                >
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                      gap: "10px",
                    }}
                  >
                    <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", fontWeight: 700, color: "#0f2a24" }}>
                      Assign Client Plan
                      <select
                        value={draft.plan}
                        onChange={(e) =>
                          setReplies((old) => ({
                            ...old,
                            [item.id]: { ...draft, plan: e.target.value },
                          }))
                        }
                      >
                        {PLAN_OPTIONS.map((pl) => (
                          <option key={pl} value={pl}>
                            {pl}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", fontWeight: 700, color: "#0f2a24" }}>
                      Package Option
                      <select
                        value={draft.pkg}
                        onChange={(e) =>
                          setReplies((old) => ({
                            ...old,
                            [item.id]: { ...draft, pkg: e.target.value },
                          }))
                        }
                      >
                        {PACKAGES.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", fontWeight: 700, color: "#0f2a24" }}>
                    Coach Message for Client
                    <textarea
                      rows={2}
                      placeholder="Write your personalized plan guidance and payment instruction for this client..."
                      value={draft.msg}
                      onChange={(e) =>
                        setReplies((old) => ({
                          ...old,
                          [item.id]: { ...draft, msg: e.target.value },
                        }))
                      }
                    />
                  </label>
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button
                      type="button"
                      className="btn primary"
                      disabled={busyId === item.id}
                      onClick={() => void sendReply(item.id)}
                    >
                      <Send size={15} />{" "}
                      {busyId === item.id
                        ? "Sending..."
                        : isReviewed || isPaid
                          ? "Update Assigned Plan & Message"
                          : "Assign Plan & Send to Client"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
