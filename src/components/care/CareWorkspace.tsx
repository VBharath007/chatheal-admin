"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  CalendarDays,
  ClipboardList,
  FileText,
  Droplets,
  Moon,
  Plus,
  Download,
  Save,
  Send,
  ShieldCheck,
  Activity,
  Pencil,
  Trash2,
  CheckCircle2,
  X,
  Check,
  Utensils,
} from "lucide-react";
import { request, download, today } from "../diet/shared";
import "./care.css";

const nutrients = ["calories", "protein", "fat", "carbs", "fiber"] as const;
type Nutrient = (typeof nutrients)[number];
type Targets = Record<Nutrient | "calories_min" | "water", number | null>;
type Food = Record<Nutrient, number | null> & {
  id: string;
  food: string;
  portion: string;
  servings: number;
  image?: string | null;
};
type ClientPlanItem = {
  id: string;
  day: number;
  meal: string;
  food: string;
  planned: string;
  source: string;
};
type ClientPlan = {
  id: string;
  title: string;
  category_id: string;
  category_name: string;
  week: string;
  program_week: number | null;
  status: string;
  published_at: string | null;
  recipient_names: string[];
  items: ClientPlanItem[];
};
type Profile = {
  version: number;
  joined: string | null;
  report_due_date?: string | null;
  private_notes?: string;
  targets: Targets;
  fields: { id: string; label: string }[];
  tests: { id: string; category: string; tests: string; done: boolean }[];
};
type Chart = {
  version: number;
  rows: Food[];
  targets: Targets;
  note: string;
  published: boolean;
};
type Wellness = {
  version: number;
  water: number | null;
  sleep: string;
  wake: string;
  awakenings: number | null;
  fitness: string;
  minutes: number | null;
  custom: Record<string, string>;
};
type CareFile = {
  id: string;
  name: string;
  kind: string;
  shared: boolean;
  week: number | null;
  title: string;
  created_at: string;
};
type Workspace = {
  profile: Profile;
  chart: Chart | null;
  wellness: Wellness;
  files: CareFile[];
  history: { date: string; published: boolean }[];
  plans: { id: string; title: string; week: string }[];
  week_number: number | null;
};
const labels: Record<string, string> = {
  calories: "Energy (kcal)",
  calories_min: "Energy minimum (kcal)",
  protein: "Protein (g)",
  fat: "Fat (g)",
  carbs: "Carbs (g)",
  fiber: "Fibre (g)",
  water: "Water (L)",
};
const numberValue = (s: string) => (s === "" ? null : Number(s));
const format = (n: number | null | undefined) =>
  n == null ? "—" : Number(n.toFixed(2)).toLocaleString();
function weekAt(joined: string | null, date: string) {
  return !joined || date < joined
    ? null
    : Math.floor((Date.parse(date) - Date.parse(joined)) / 604800000) + 1;
}
function NumberField({
  label,
  value,
  onChange,
  max = 100000,
}: {
  label: string;
  value: number | null;
  onChange: (n: number | null) => void;
  max?: number;
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        min="0"
        max={max}
        step="any"
        value={value ?? ""}
        placeholder="Not recorded"
        onChange={(e) => onChange(numberValue(e.target.value))}
      />
    </label>
  );
}
function Summary({ chart }: { chart: Chart }) {
  return (
    <div className="care-summary" aria-label="Daily nutrition summary">
      {nutrients.map((k) => {
        const actual =
          chart.rows.length && chart.rows.some((r) => r[k] != null)
            ? chart.rows.reduce((sum, r) => sum + (r[k] ?? 0) * r.servings, 0)
            : null;
        const target = chart.targets[k];
        const balance =
          actual == null || target == null ? null : target - actual;
        return (
          <article key={k}>
            <span>{labels[k]}</span>
            <strong>{format(actual)}</strong>
            <small>
              Target{" "}
              {k === "calories" && chart.targets.calories_min != null
                ? `${format(chart.targets.calories_min)}–`
                : ""}
              {format(target)}
            </small>
            <b className={balance != null && balance < 0 ? "care-over" : ""}>
              {balance == null
                ? "Balance not available"
                : `${format(Math.abs(balance))} ${balance < 0 ? "over target" : "remaining"}`}
            </b>
          </article>
        );
      })}
    </div>
  );
}

export default function CareWorkspace({
  admin = false,
  members = [],
  selectedDate,
}: {
  admin?: boolean;
  members?: { id: string; name: string }[];
  selectedDate?: string;
}) {
  const [client, setClient] = useState("");
  const [date, setDate] = useState(selectedDate || today());
  const [data, setData] = useState<Workspace | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [chart, setChart] = useState<Chart | null>(null);
  const [wellness, setWellness] = useState<Wellness | null>(null);
  const [section, setSection] = useState("daily");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [dirtyParts, setDirtyParts] = useState({
    profile: false,
    chart: false,
    wellness: false,
  });
  const dirty = Object.values(dirtyParts).some(Boolean);
  const clearDirty = () =>
    setDirtyParts({ profile: false, chart: false, wellness: false });
  const [kind, setKind] = useState("reference");
  const [fileTitle, setFileTitle] = useState("");
  const [fileWeek, setFileWeek] = useState(1);
  const [share, setShare] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [uploadKey, setUploadKey] = useState(0);
  const [showAddTest, setShowAddTest] = useState(false);
  const [newTestCat, setNewTestCat] = useState("");
  const [newTestDetails, setNewTestDetails] = useState("");
  const [editingTestId, setEditingTestId] = useState<string | null>(null);
  const [editTestCat, setEditTestCat] = useState("");
  const [editTestDetails, setEditTestDetails] = useState("");
  const [savePopup, setSavePopup] = useState<{
    clientName: string;
    dueDate: string | null;
    doneCount: number;
    totalCount: number;
  } | null>(null);
  const [clientPlans, setClientPlans] = useState<ClientPlan[]>([]);
  const [clientPlansLoading, setClientPlansLoading] = useState(false);
  const [selectedWeekFilter, setSelectedWeekFilter] = useState<number | "all">("all");
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [editingPlanTitle, setEditingPlanTitle] = useState("");
  const [editingPlanItems, setEditingPlanItems] = useState<ClientPlanItem[]>([]);
  const [previewFoodImage, setPreviewFoodImage] = useState<{
    src: string;
    food: string;
  } | null>(null);
  const [editingPlanDay, setEditingPlanDay] = useState<number | "all">("all");
  const query = `?date=${encodeURIComponent(date)}${admin ? `&user_id=${encodeURIComponent(client)}` : ""}`;

  useEffect(() => {
    if (selectedDate) setDate(selectedDate);
  }, [selectedDate]);
  useEffect(() => {
    const leave = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", leave);
    return () => window.removeEventListener("beforeunload", leave);
  }, [dirty]);
  function hydrate(d: Workspace) {
    setData(d);
    setProfile(d.profile);
    setWellness(d.wellness);
    setChart(
      d.chart || {
        version: 0,
        rows: [],
        targets: { ...d.profile.targets },
        note: "",
        published: false,
      },
    );
    setFileWeek(d.week_number || 1);
    clearDirty();
  }
  useEffect(() => {
    if (admin && !client) return;
    let active = true;
    setBusy(true);
    setData(null);
    setError("");
    setMessage("");
    request("/care/workspace" + query)
      .then((d) => {
        if (active) hydrate(d);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [query, admin, client]);

  useEffect(() => {
    if (!admin || !client) return;
    const timer = setInterval(() => {
      if (dirty || busy) return;
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        return;
      }
      request("/care/workspace" + query)
        .then((d) => {
          hydrate(d);
        })
        .catch(() => {});
    }, 15000);
    return () => clearInterval(timer);
  }, [query, admin, client, dirty, busy]);

  async function loadClientPlans(targetClientId = client) {
    if (!admin || !targetClientId) return;
    setClientPlansLoading(true);
    try {
      const res = await request(
        `/care/client-plans?user_id=${encodeURIComponent(targetClientId)}`,
      );
      setClientPlans(Array.isArray(res?.plans) ? res.plans : []);
    } catch (e: any) {
      setError(e?.message || "Could not load client weekly plans.");
    } finally {
      setClientPlansLoading(false);
    }
  }

  useEffect(() => {
    setEditingPlanId(null);
    setSelectedWeekFilter("all");
    if (admin && client && section === "weekly-plans") {
      void loadClientPlans(client);
    }
  }, [admin, client, section]);
  async function run(action: () => Promise<void>, text: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
      setMessage(text);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const reload = async () => hydrate(await request("/care/workspace" + query));
  const changeContext = (fn: () => void) => {
    if (
      !dirty ||
      window.confirm("You have unsaved changes. Leave without saving?")
    ) {
      clearDirty();
      fn();
    }
  };
  const updateProfile = (patch: Partial<Profile>) => {
    if (profile) {
      setProfile({ ...profile, ...patch });
      setDirtyParts((p) => ({ ...p, profile: true }));
    }
  };
  const updateChart = (patch: Partial<Chart>) => {
    if (chart) {
      setChart({ ...chart, ...patch });
      setDirtyParts((p) => ({ ...p, chart: true }));
    }
  };
  const updateWellness = (patch: Partial<Wellness>) => {
    if (wellness) {
      setWellness({ ...wellness, ...patch });
      setDirtyParts((p) => ({ ...p, wellness: true }));
    }
  };
  async function saveChart(publish: boolean) {
    // A single action saves coach setup, check-in and chart so work in another panel is not lost.
    if (!profile || !chart || !wellness) return;
    if (dirtyParts.wellness && date > today())
      throw new Error(
        "Future check-ins cannot be saved. Reload or choose today’s date.",
      );
    if (dirtyParts.profile) await saveProfile();
    if (dirtyParts.wellness) {
      await request("/care/wellness" + query, "PUT", {
        ...wellness,
        custom: Object.fromEntries(
          Object.entries(wellness.custom).filter(([k]) =>
            profile.fields.some((f) => f.id === k),
          ),
        ),
      });
      setWellness((w) => (w ? { ...w, version: w.version + 1 } : w));
      setDirtyParts((p) => ({ ...p, wellness: false }));
    }
    await request("/care/chart" + query, "PUT", { ...chart, publish });
    await reload();
  }
  async function saveProfile() {
    await request("/care/profile" + query, "PUT", {
      ...profile,
      private_notes: profile?.private_notes || "",
    });
    setProfile((p) => (p ? { ...p, version: p.version + 1 } : p));
    setDirtyParts((p) => ({ ...p, profile: false }));
  }
  async function upload() {
    if (!file) throw new Error("Choose a document first.");
    if (file.size > 4 * 1024 * 1024)
      throw new Error("Choose a file of 4 MB or less.");
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1]);
      reader.onerror = () => reject(new Error("Could not read document"));
      reader.readAsDataURL(file);
    });
    await request("/care/files" + query, "POST", {
      name: file.name,
      base64,
      title: fileTitle.trim() || file.name,
      kind: admin ? kind : "lab",
      shared: admin && kind === "weekly" && share,
      week: kind === "weekly" && admin ? fileWeek : null,
    });
    // Refresh only the file list: keep unsaved chart and profile work intact.
    const next: Workspace = await request("/care/workspace" + query);
    setData((d) => (d ? { ...d, files: next.files } : d));
    setFile(null);
    setFileTitle("");
    setShare(false);
    setUploadKey((k) => k + 1);
  }
  return (
    <section
      className="care-workspace"
      aria-label={admin ? "Client care workspace" : "My daily care"}
    >
      <header className="care-heading">
        <div>
          <span className="care-eyebrow">
            <ShieldCheck size={14} />{" "}
            {admin ? "PERSONAL CARE WORKSPACE" : "YOUR CARE COMPANION"}
          </span>
          <h3>
            {admin
              ? "One client. Everything together."
              : "Small habits. Meaningful progress."}
          </h3>
          <p>
            {admin
              ? "Daily charts, check-ins and reference documents in one place."
              : "Your coach’s daily chart, personal check-in and weekly documents."}
          </p>
        </div>
        {data?.week_number && (
          <span className="care-week">
            W{data.week_number}
            <small>since joining</small>
          </span>
        )}
      </header>
      <div className="care-toolbar">
        {admin && (
          <label>
            Client
            <select
              value={client}
              disabled={busy}
              onChange={(e) =>
                changeContext(() => {
                  setClient(e.target.value);
                  setFile(null);
                  setFileTitle("");
                  setShare(false);
                  setUploadKey((k) => k + 1);
                })
              }
            >
              <option value="">Choose a client</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {!selectedDate && (
          <label>
            Record date · India time
            <input
              type="date"
              value={date}
              disabled={busy}
              onChange={(e) => {
                if (e.target.value)
                  changeContext(() => setDate(e.target.value));
              }}
            />
          </label>
        )}
        <span className="care-muted">
          {selectedDate || date}
          {dirty ? " · Unsaved changes" : ""}
        </span>
        {data && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              changeContext(() => {
                void run(reload, "Saved data reloaded.");
              })
            }
          >
            Reload saved data
          </button>
        )}
      </div>
      {error && (
        <div className="care-alert" role="alert">
          {error}
        </div>
      )}
      {message && (
        <div className="care-success" role="status">
          {message}
        </div>
      )}
      {busy && <p role="status">Working…</p>}
      {admin && !client ? (
        <div className="care-empty">
          <ClipboardList size={28} />
          <h4>Choose a client to begin</h4>
          <p>
            Prepare their chart, review daily habits or organise their
            documents.
          </p>
        </div>
      ) : (
        data &&
        profile &&
        chart &&
        wellness && (
          <>
            <nav className="care-tabs" aria-label="Care sections">
              {[
                ["daily", "Daily chart", CalendarDays],
                ["wellness", "Daily check-in", Droplets],
                ["documents", "Documents & weeks", FileText],
                [
                  "setup",
                  admin ? "Client test results" : "Test checklist",
                  ShieldCheck,
                ],
                ...(admin
                  ? [["weekly-plans", "Weekly food charts", Utensils]]
                  : []),
              ].map(([key, title, Icon]) => {
                const I = Icon as typeof CalendarDays;
                return (
                  <button
                    key={String(key)}
                    disabled={busy}
                    type="button"
                    aria-pressed={section === key}
                    onClick={() => setSection(String(key))}
                  >
                    <I size={16} />
                    {String(title)}
                  </button>
                );
              })}
            </nav>
            <fieldset disabled={busy} className="care-body">
              {section === "daily" && (
                <>
                  <div className="care-section-head">
                    <div>
                      <h4>
                        {admin ? "Daily nutrition chart" : "From your coach"}
                      </h4>
                      <p>
                        {admin
                          ? "Enter nutrition for one listed portion; servings multiply those values."
                          : "Totals reflect the foods and servings entered by your coach."}
                      </p>
                    </div>
                    <span className="care-badge">
                      {data.chart?.published
                        ? "Published"
                        : admin
                          ? "Coach draft"
                          : "Not published yet"}
                    </span>
                  </div>
                  {admin || data.chart ? (
                    <>
                      <Summary chart={chart} />
                      <p className="care-muted">
                        Missing values stay blank. Balance uses the calorie
                        range’s upper value. This chart is separate from your
                        meal checklist.
                      </p>
                      {admin ? (
                        <>
                          <div className="care-table-wrap">
                            <table>
                              <thead>
                                <tr>
                                  <th>Food (Client Updated)</th>
                                  <th>Photo</th>
                                  <th>Portion</th>
                                  <th>Servings</th>
                                  {nutrients.map((k) => (
                                    <th key={k}>{labels[k]}</th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {(chart.rows || []).map((r) => (
                                  <tr key={r.id}>
                                    <td>{r.food}</td>
                                    <td>
                                      {r.image ? (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setPreviewFoodImage({
                                              src: r.image!,
                                              food: r.food,
                                            })
                                          }
                                          title="Click to view full food photo"
                                          style={{
                                            padding: 0,
                                            border: "1px solid #cbd5e1",
                                            borderRadius: "8px",
                                            overflow: "hidden",
                                            background: "#f8fafc",
                                            cursor: "pointer",
                                            display: "inline-flex",
                                          }}
                                        >
                                          <img
                                            src={r.image}
                                            alt={r.food}
                                            style={{
                                              width: "44px",
                                              height: "44px",
                                              objectFit: "cover",
                                              display: "block",
                                            }}
                                          />
                                        </button>
                                      ) : (
                                        "—"
                                      )}
                                    </td>
                                    <td>{r.portion || "—"}</td>
                                    <td>{r.servings}</td>
                                    {nutrients.map((k) => (
                                      <td key={k}>
                                        {r[k] == null ? "—" : r[k]}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          {!chart.rows.length && (
                            <div className="care-empty">
                              No meals updated by this client for this date yet.
                              Foods logged or updated by the client will appear
                              here automatically.
                            </div>
                          )}
                          <label>
                            Note for the client
                            <textarea
                              value={chart.note}
                              maxLength={4000}
                              onChange={(e) =>
                                updateChart({ note: e.target.value })
                              }
                              placeholder="e.g. Dinner skipped; discussed with client."
                            />
                          </label>
                          <div className="care-actions">
                            <button
                              type="button"
                              onClick={() => {
                                if (
                                  data.chart?.published &&
                                  !window.confirm(
                                    "Move this published chart to a private draft? It will be hidden from the client until you publish again.",
                                  )
                                )
                                  return;
                                void run(
                                  () => saveChart(false),
                                  "Draft saved. Only the coach can see it.",
                                );
                              }}
                            >
                              <Save size={16} />{" "}
                              {data.chart?.published
                                ? "Move to draft"
                                : "Save draft"}
                            </button>
                            <button
                              className="care-primary"
                              type="button"
                              onClick={() =>
                                void run(
                                  () => saveChart(true),
                                  "Chart published to this client’s portal.",
                                )
                              }
                            >
                              <Send size={16} />
                              {data.chart?.published
                                ? "Update published chart"
                                : "Publish to client"}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (
                                  !window.confirm(
                                    `Clear all logged meals, food photos, charts, and wellness check-ins for Week ${data.week_number} of this client? This cannot be undone.`,
                                  )
                                )
                                  return;
                                void run(async () => {
                                  const res = await request(
                                    `/care/clear-week${query}`,
                                    "POST",
                                    { date },
                                  );
                                  const fresh = await request("/care/workspace" + query);
                                  hydrate(fresh);
                                  setMessage(
                                    `Cleared Week ${res.week_number} data (${res.week_start} to ${res.week_end}).`,
                                  );
                                }, "");
                              }}
                              style={{
                                marginLeft: "auto",
                                color: "#b91c1c",
                                borderColor: "#fecaca",
                                background: "#fef2f2",
                              }}
                            >
                              <Trash2 size={16} />
                              Clear Week {data.week_number} Data
                            </button>
                          </div>
                        </>
                      ) : (
                        <>
                          <div
                            className="care-table-scroll"
                            tabIndex={0}
                            aria-label="Daily chart table"
                          >
                            <table>
                              <thead>
                                <tr>
                                  <th>Food / portion</th>
                                  <th>Servings</th>
                                  {nutrients.map((k) => (
                                    <th key={k}>{labels[k]}</th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {chart.rows.map((r) => (
                                  <tr key={r.id}>
                                    <td>
                                      <strong>{r.food}</strong>
                                      <small>{r.portion}</small>
                                    </td>
                                    <td>{r.servings}</td>
                                    {nutrients.map((k) => (
                                      <td key={k}>
                                        {format(
                                          r[k] == null
                                            ? null
                                            : r[k]! * r.servings,
                                        )}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          {chart.note && (
                            <div className="care-note">
                              <strong>Coach’s note</strong>
                              <p>{chart.note}</p>
                            </div>
                          )}
                        </>
                      )}
                      {data.chart && (
                        <button
                          type="button"
                          disabled={dirty}
                          onClick={() =>
                            void run(
                              () =>
                                download(
                                  "/care/chart.xlsx" + query,
                                  `ChatHeal-chart-${date}.xlsx`,
                                ),
                              "Daily chart downloaded.",
                            )
                          }
                        >
                          <Download size={16} /> Download saved chart
                        </button>
                      )}
                    </>
                  ) : (
                    <div className="care-empty">
                      <CalendarDays size={28} />
                      <p>
                        Your coach has not published a chart for this date. You
                        can still record your daily check-in.
                      </p>
                    </div>
                  )}
                  {!!data.history.length && (
                    <details className="care-details">
                      <summary>Recent charts</summary>
                      <div className="care-history">
                        {Array.from(
                          new Map(data.history.map((h) => [h.date, h])).values(),
                        ).map((h) => (
                          <button
                            type="button"
                            key={h.date}
                            onClick={() => changeContext(() => setDate(h.date))}
                          >
                            {h.date} {admin && !h.published ? "· Draft" : ""}
                          </button>
                        ))}
                      </div>
                    </details>
                  )}
                </>
              )}
              {section === "wellness" && (
                <>
                  <div className="care-section-head">
                    <div>
                      <h4>
                        <Moon size={18} /> Daily wellbeing check-in
                      </h4>
                      <p>
                        {admin
                          ? "Wellbeing check-in submitted by the client for this date."
                          : "A quick check-in for your coach. No Google account needed."}
                      </p>
                    </div>
                    <Activity size={24} />
                  </div>
                  {admin ? (
                    <div className="care-summary" aria-label="Client wellbeing check-in">
                      <article>
                        <span>Daily hydration</span>
                        <strong>{wellness.water != null ? `${wellness.water} L` : "—"}</strong>
                      </article>
                      <article>
                        <span>Sleep time</span>
                        <strong>{wellness.sleep || "—"}</strong>
                      </article>
                      <article>
                        <span>Wake-up time</span>
                        <strong>{wellness.wake || "—"}</strong>
                      </article>
                      <article>
                        <span>Night awakenings</span>
                        <strong>{wellness.awakenings != null ? wellness.awakenings : "—"}</strong>
                      </article>
                      <article>
                        <span>Fitness focus</span>
                        <strong>{wellness.fitness || "—"}</strong>
                      </article>
                      <article>
                        <span>Fitness duration</span>
                        <strong>{wellness.minutes != null ? `${wellness.minutes} min` : "—"}</strong>
                      </article>
                    </div>
                  ) : (
                    <>
                      <div className="care-grid">
                        <NumberField
                          label="Daily hydration (L)"
                          max={30}
                          value={wellness.water}
                          onChange={(n) => updateWellness({ water: n })}
                        />
                        <label>
                          Sleep time
                          <input
                            type="time"
                            value={wellness.sleep}
                            onChange={(e) =>
                              updateWellness({ sleep: e.target.value })
                            }
                          />
                        </label>
                        <label>
                          Wake-up time
                          <input
                            type="time"
                            value={wellness.wake}
                            onChange={(e) =>
                              updateWellness({ wake: e.target.value })
                            }
                          />
                        </label>
                        <NumberField
                          label="Night awakenings (count)"
                          max={100}
                          value={wellness.awakenings}
                          onChange={(n) => updateWellness({ awakenings: n })}
                        />
                        <label>
                          Fitness focus
                          <input
                            maxLength={300}
                            value={wellness.fitness}
                            placeholder="e.g. Walking, strength, yoga"
                            onChange={(e) =>
                              updateWellness({ fitness: e.target.value })
                            }
                          />
                        </label>
                        <NumberField
                          label="Fitness duration (minutes)"
                          max={1440}
                          value={wellness.minutes}
                          onChange={(n) => updateWellness({ minutes: n })}
                        />
                        {profile.fields.map((f) => (
                          <label key={f.id}>
                            {f.label}
                            <input
                              maxLength={1000}
                              value={wellness.custom[f.id] || ""}
                              onChange={(e) =>
                                updateWellness({
                                  custom: {
                                    ...wellness.custom,
                                    [f.id]: e.target.value,
                                  },
                                })
                              }
                            />
                          </label>
                        ))}
                      </div>
                      <p className="care-muted">
                        Water target: {format(chart.targets.water)} L. Leave
                        unrecorded fields empty.
                      </p>
                      <button
                        type="button"
                        className="care-primary"
                        disabled={date > today()}
                        onClick={() =>
                          void run(async () => {
                            if (admin && dirtyParts.profile) await saveProfile();
                            await request("/care/wellness" + query, "PUT", {
                              ...wellness,
                              custom: Object.fromEntries(
                                Object.entries(wellness.custom).filter(([k]) =>
                                  profile.fields.some((f) => f.id === k),
                                ),
                              ),
                            });
                            setWellness((w) =>
                              w ? { ...w, version: w.version + 1 } : w,
                            );
                            setDirtyParts((p) => ({ ...p, wellness: false }));
                          }, "Daily check-in saved.")
                        }
                      >
                        <Save size={16} />
                        Save check-in
                      </button>
                      {date > today() && (
                        <p className="care-muted">
                          Check-ins open on the selected date.
                        </p>
                      )}
                    </>
                  )}
                </>
              )}
              {section === "documents" && (
                <>
                  <div className="care-section-head">
                    <div>
                      <h4>Documents &amp; weekly history</h4>
                      <p>
                        {admin
                          ? "Client-uploaded lab reports, submitted documents, and weekly history."
                          : "Download weekly documents and upload lab reports for your coach."}
                      </p>
                    </div>
                    <FileText size={24} />
                  </div>
                  {!admin && (
                    <>
                      <div className="care-grid">
                        <label>
                          Document title
                          <input
                            value={fileTitle}
                            maxLength={300}
                            onChange={(e) => setFileTitle(e.target.value)}
                            placeholder="e.g. Week 2 nourishment plan"
                          />
                        </label>
                        <label>
                          Choose document · up to 4 MB
                          <input
                            key={uploadKey}
                            type="file"
                            accept=".pdf,.docx,.xlsx,.jpg,.jpeg,.png"
                            onChange={(e) => setFile(e.target.files?.[0] || null)}
                          />
                        </label>
                      </div>
                      <div className="care-actions">
                        <button
                          type="button"
                          className="care-primary"
                          disabled={!file}
                          onClick={() => void run(upload, "Document uploaded.")}
                        >
                          <Plus size={16} />
                          Upload document
                        </button>
                        <span className="care-muted">
                          PDF, Word, Excel, JPG or PNG
                        </span>
                      </div>
                    </>
                  )}
                  <div className="care-documents">
                    {data.files.map((f) => (
                      <article key={f.id}>
                        <FileText size={22} />
                        <div>
                          <strong>
                            {f.week ? `W${f.week} · ` : ""}
                            {f.title}
                          </strong>
                          <small>
                            {f.name} · {f.created_at.slice(0, 10)} ·{" "}
                            {f.shared
                              ? "Shared with client"
                              : admin
                                ? "Private reference"
                                : "Shared with your coach"}
                          </small>
                        </div>
                        <button
                          type="button"
                          aria-label={`Download ${f.name}`}
                          onClick={() =>
                            void run(
                              () => download("/care/files/" + f.id, f.name),
                              "Document downloaded.",
                            )
                          }
                        >
                          <Download size={16} />
                        </button>
                      </article>
                    ))}
                  </div>
                  {!data.files.length && (
                    <p className="care-muted">No documents yet.</p>
                  )}
                </>
              )}
              {section === "setup" && (
                <>
                  {admin && (
                    <>
                      <h4>Client setup</h4>
                      <div className="care-grid">
                        <label>
                          Joining date
                          <input
                            type="date"
                            value={profile.joined || ""}
                            onChange={(e) =>
                              updateProfile({ joined: e.target.value || null })
                            }
                          />
                        </label>
                        <div>
                          <label>
                            Report submission deadline
                            <input
                              type="date"
                              value={profile.report_due_date || ""}
                              onChange={(e) =>
                                updateProfile({
                                  report_due_date: e.target.value || null,
                                })
                              }
                            />
                          </label>
                          <div
                            style={{
                              display: "flex",
                              gap: "6px",
                              flexWrap: "wrap",
                              marginTop: "6px",
                            }}
                          >
                            <button
                              type="button"
                              style={{
                                fontSize: "11px",
                                padding: "3px 9px",
                                minHeight: "26px",
                              }}
                              onClick={() => {
                                const d = new Date();
                                d.setDate(d.getDate() + 7);
                                updateProfile({
                                  report_due_date: d.toISOString().slice(0, 10),
                                });
                              }}
                            >
                              This week (+7d)
                            </button>
                            <button
                              type="button"
                              style={{
                                fontSize: "11px",
                                padding: "3px 9px",
                                minHeight: "26px",
                              }}
                              onClick={() => {
                                const now = new Date();
                                const end = new Date(
                                  now.getFullYear(),
                                  now.getMonth() + 1,
                                  0,
                                );
                                const yyyy = end.getFullYear();
                                const mm = String(end.getMonth() + 1).padStart(2, "0");
                                const dd = String(end.getDate()).padStart(2, "0");
                                updateProfile({
                                  report_due_date: `${yyyy}-${mm}-${dd}`,
                                });
                              }}
                            >
                              This month
                            </button>
                            {profile.report_due_date && (
                              <button
                                type="button"
                                style={{
                                  fontSize: "11px",
                                  padding: "3px 9px",
                                  minHeight: "26px",
                                }}
                                onClick={() =>
                                  updateProfile({ report_due_date: null })
                                }
                              >
                                Clear
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                      <label>
                        Private coach notes
                        <textarea
                          value={profile.private_notes || ""}
                          maxLength={20000}
                          onChange={(e) =>
                            updateProfile({ private_notes: e.target.value })
                          }
                          placeholder="Reference observations for planning. Never included in client charts or downloads."
                        />
                      </label>
                    </>
                  )}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "12px",
                      flexWrap: "wrap",
                    }}
                  >
                    <div>
                      <h4 style={{ marginBottom: "2px" }}>
                        Lab &amp; diagnostic test checklist
                      </h4>
                      <p className="care-muted" style={{ margin: 0 }}>
                        Your supplied ChatHeal checklist, tracked per client.
                        Completion is marked by the coach.
                      </p>
                    </div>
                    {admin && (
                      <button
                        type="button"
                        onClick={() => setShowAddTest((v) => !v)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "7px 12px",
                          fontSize: "12.5px",
                          fontWeight: 600,
                        }}
                      >
                        <Plus size={14} />
                        Add new test
                      </button>
                    )}
                  </div>

                  {admin && showAddTest && (
                    <div
                      style={{
                        border: "1px solid var(--care-line)",
                        borderRadius: "12px",
                        padding: "12px",
                        background: "var(--care-soft)",
                        display: "grid",
                        gap: "8px",
                      }}
                    >
                      <div className="care-grid">
                        <label>
                          Test name / category
                          <input
                            type="text"
                            value={newTestCat}
                            maxLength={120}
                            placeholder="e.g. Thyroid Profile, Kidney Panel"
                            onChange={(e) => setNewTestCat(e.target.value)}
                          />
                        </label>
                        <label>
                          Test parameters / details
                          <input
                            type="text"
                            value={newTestDetails}
                            maxLength={1000}
                            placeholder="e.g. TSH, Free T3, Free T4"
                            onChange={(e) => setNewTestDetails(e.target.value)}
                          />
                        </label>
                      </div>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <button
                          type="button"
                          className="care-primary"
                          disabled={!newTestCat.trim()}
                          onClick={() => {
                            if (!newTestCat.trim()) return;
                            updateProfile({
                              tests: [
                                ...profile.tests,
                                {
                                  id: crypto.randomUUID(),
                                  category: newTestCat.trim(),
                                  tests: newTestDetails.trim(),
                                  done: false,
                                },
                              ],
                            });
                            setNewTestCat("");
                            setNewTestDetails("");
                            setShowAddTest(false);
                          }}
                        >
                          <Plus size={14} />
                          Add to checklist
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowAddTest(false);
                            setNewTestCat("");
                            setNewTestDetails("");
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="care-checklist">
                    {profile.tests.map((t) => {
                      const isEditing = admin && editingTestId === t.id;
                      return (
                        <div className="care-check" key={t.id}>
                          <input
                            type="checkbox"
                            disabled={!admin}
                            checked={t.done}
                            onChange={(e) =>
                              updateProfile({
                                tests: profile.tests.map((x) =>
                                  x.id === t.id
                                    ? { ...x, done: e.target.checked }
                                    : x,
                                ),
                              })
                            }
                          />
                          {isEditing ? (
                            <div
                              style={{
                                flex: 1,
                                display: "grid",
                                gap: "6px",
                              }}
                            >
                              <input
                                type="text"
                                value={editTestCat}
                                maxLength={120}
                                placeholder="Test name"
                                style={{ width: "100%", flex: "1 1 auto" }}
                                onChange={(e) => setEditTestCat(e.target.value)}
                              />
                              <input
                                type="text"
                                value={editTestDetails}
                                maxLength={1000}
                                placeholder="Test parameters / details"
                                style={{ width: "100%", flex: "1 1 auto" }}
                                onChange={(e) =>
                                  setEditTestDetails(e.target.value)
                                }
                              />
                              <div style={{ display: "flex", gap: "6px" }}>
                                <button
                                  type="button"
                                  disabled={!editTestCat.trim()}
                                  style={{
                                    padding: "4px 10px",
                                    minHeight: "28px",
                                    fontSize: "12px",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "4px",
                                  }}
                                  onClick={() => {
                                    if (!editTestCat.trim()) return;
                                    updateProfile({
                                      tests: profile.tests.map((x) =>
                                        x.id === t.id
                                          ? {
                                              ...x,
                                              category: editTestCat.trim(),
                                              tests: editTestDetails.trim(),
                                            }
                                          : x,
                                      ),
                                    });
                                    setEditingTestId(null);
                                  }}
                                >
                                  <Check size={12} />
                                  Apply
                                </button>
                                <button
                                  type="button"
                                  style={{
                                    padding: "4px 10px",
                                    minHeight: "28px",
                                    fontSize: "12px",
                                  }}
                                  onClick={() => setEditingTestId(null)}
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <span style={{ flex: 1 }}>
                                <strong>{t.category}</strong>
                                <small>{t.tests}</small>
                              </span>
                              {admin && (
                                <div
                                  style={{
                                    display: "inline-flex",
                                    gap: "4px",
                                    flexShrink: 0,
                                  }}
                                >
                                  <button
                                    type="button"
                                    title="Edit test"
                                    aria-label={`Edit ${t.category}`}
                                    style={{
                                      padding: "4px 6px",
                                      minHeight: "28px",
                                    }}
                                    onClick={() => {
                                      setEditingTestId(t.id);
                                      setEditTestCat(t.category);
                                      setEditTestDetails(t.tests);
                                    }}
                                  >
                                    <Pencil size={13} />
                                  </button>
                                  <button
                                    type="button"
                                    title="Delete test"
                                    aria-label={`Delete ${t.category}`}
                                    style={{
                                      padding: "4px 6px",
                                      minHeight: "28px",
                                      color: "#b91c1c",
                                    }}
                                    onClick={() => {
                                      updateProfile({
                                        tests: profile.tests.filter(
                                          (x) => x.id !== t.id,
                                        ),
                                      });
                                    }}
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {admin && (
                    <button
                      type="button"
                      className="care-primary"
                      onClick={() =>
                        void run(async () => {
                          await saveProfile();
                          setSavePopup({
                            clientName:
                              members.find((m) => m.id === client)?.name ||
                              "Client",
                            dueDate: profile.report_due_date || null,
                            doneCount: profile.tests.filter((x) => x.done)
                              .length,
                            totalCount: profile.tests.length,
                          });
                        }, "Client setup & test checklist saved.")
                      }
                    >
                      <Save size={16} />
                      Save client setup
                    </button>
                  )}
                </>
              )}

              {section === "weekly-plans" && admin && (
                <>
                  <div className="care-section-head">
                    <div>
                      <h4>
                        Shared weekly food charts
                        {members.find((m) => m.id === client)?.name
                          ? ` · ${members.find((m) => m.id === client)?.name}`
                          : ""}
                      </h4>
                      <p>
                        Check which weeks already have a food chart for this
                        client, spot any missed weeks, and edit food items
                        directly.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void loadClientPlans(client)}
                    >
                      Refresh
                    </button>
                  </div>

                  {clientPlansLoading ? (
                    <p className="care-muted">Loading weekly food charts…</p>
                  ) : (
                    <>
                      {/* Week Coverage Strip */}
                      {(() => {
                        const maxWeek = Math.max(
                          8,
                          ...clientPlans.map((p) => p.program_week || 1),
                        );
                        const weekNums = Array.from(
                          { length: maxWeek },
                          (_, i) => i + 1,
                        );
                        const coveredWeeks = new Set(
                          clientPlans.map((p) => p.program_week || 1),
                        );
                        return (
                          <div
                            style={{
                              display: "flex",
                              flexWrap: "wrap",
                              gap: "8px",
                              marginBottom: "14px",
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedWeekFilter("all")}
                              style={{
                                padding: "6px 12px",
                                borderRadius: "999px",
                                fontSize: "12px",
                                fontWeight: 700,
                                border:
                                  selectedWeekFilter === "all"
                                    ? "1.5px solid #0d7261"
                                    : "1px solid var(--care-line)",
                                background:
                                  selectedWeekFilter === "all"
                                    ? "#0d7261"
                                    : "#ffffff",
                                color:
                                  selectedWeekFilter === "all"
                                    ? "#ffffff"
                                    : "#334155",
                              }}
                            >
                              All weeks ({clientPlans.length})
                            </button>
                            {weekNums.map((wNum) => {
                              const hasPlan = coveredWeeks.has(wNum);
                              const active = selectedWeekFilter === wNum;
                              return (
                                <button
                                  key={wNum}
                                  type="button"
                                  onClick={() =>
                                    setSelectedWeekFilter(active ? "all" : wNum)
                                  }
                                  style={{
                                    padding: "6px 11px",
                                    borderRadius: "999px",
                                    fontSize: "12px",
                                    fontWeight: 600,
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                    border: active
                                      ? "1.5px solid #0d7261"
                                      : hasPlan
                                        ? "1px solid #a7f3d0"
                                        : "1px dashed #cbd5e1",
                                    background: active
                                      ? "#0d7261"
                                      : hasPlan
                                        ? "#ecfdf5"
                                        : "#f8fafc",
                                    color: active
                                      ? "#ffffff"
                                      : hasPlan
                                        ? "#065f46"
                                        : "#64748b",
                                  }}
                                >
                                  {hasPlan && <Check size={12} strokeWidth={3} />}
                                  <span>Week {wNum}</span>
                                  {!hasPlan && (
                                    <small style={{ opacity: 0.75 }}>
                                      · Missing
                                    </small>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        );
                      })()}

                      {(() => {
                        const visiblePlans = clientPlans.filter(
                          (p) =>
                            selectedWeekFilter === "all" ||
                            (p.program_week || 1) === selectedWeekFilter,
                        );
                        if (!visiblePlans.length) {
                          return (
                            <p className="care-muted">
                              {selectedWeekFilter === "all"
                                ? "No weekly food charts have been shared with this client yet. Publish one from Weekly plans."
                                : `No food chart shared for Week ${selectedWeekFilter} yet.`}
                            </p>
                          );
                        }
                        const dayNames = [
                          "Mon",
                          "Tue",
                          "Wed",
                          "Thu",
                          "Fri",
                          "Sat",
                          "Sun",
                        ];
                        return (
                          <div style={{ display: "grid", gap: "12px" }}>
                            {visiblePlans.map((p) => {
                              const isEditingThis = editingPlanId === p.id;
                              return (
                                <div
                                  key={p.id}
                                  style={{
                                    border: "1px solid var(--care-line)",
                                    borderRadius: "14px",
                                    padding: "14px",
                                    background: "#ffffff",
                                    display: "grid",
                                    gap: "10px",
                                  }}
                                >
                                  <div
                                    style={{
                                      display: "flex",
                                      alignItems: "center",
                                      justifyContent: "space-between",
                                      gap: "12px",
                                      flexWrap: "wrap",
                                    }}
                                  >
                                    <div>
                                      <div
                                        style={{
                                          display: "flex",
                                          alignItems: "center",
                                          gap: "8px",
                                          flexWrap: "wrap",
                                          marginBottom: "4px",
                                        }}
                                      >
                                        <span
                                          style={{
                                            padding: "2px 9px",
                                            borderRadius: "999px",
                                            fontSize: "11.5px",
                                            fontWeight: 700,
                                            background: "#ecfdf5",
                                            color: "#065f46",
                                          }}
                                        >
                                          Week {p.program_week || 1}
                                        </span>
                                        <span className="care-badge">
                                          {p.status === "published"
                                            ? "Published"
                                            : "Draft"}
                                        </span>
                                        <small style={{ color: "#64748b" }}>
                                          Monday · {p.week}
                                        </small>
                                      </div>
                                      <strong
                                        style={{
                                          fontSize: "15px",
                                          color: "#0f2b25",
                                        }}
                                      >
                                        {p.title}
                                      </strong>
                                      <div
                                        style={{
                                          fontSize: "12px",
                                          color: "#64748b",
                                          marginTop: "2px",
                                        }}
                                      >
                                        {p.items.length} food items
                                        {p.recipient_names.length > 1
                                          ? ` · Also shared with: ${p.recipient_names.join(", ")}`
                                          : ""}
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (isEditingThis) {
                                          setEditingPlanId(null);
                                        } else {
                                          setEditingPlanId(p.id);
                                          setEditingPlanTitle(p.title);
                                          setEditingPlanItems(
                                            p.items.map((it) => ({ ...it })),
                                          );
                                          setEditingPlanDay("all");
                                        }
                                      }}
                                    >
                                      <Pencil size={14} />
                                      {isEditingThis
                                        ? "Close editor"
                                        : "Edit food chart"}
                                    </button>
                                  </div>

                                  {isEditingThis && (
                                    <div
                                      style={{
                                        borderTop: "1px dashed var(--care-line)",
                                        paddingTop: "12px",
                                        display: "grid",
                                        gap: "10px",
                                      }}
                                    >
                                      <label>
                                        Plan title
                                        <input
                                          type="text"
                                          maxLength={150}
                                          value={editingPlanTitle}
                                          onChange={(e) =>
                                            setEditingPlanTitle(e.target.value)
                                          }
                                        />
                                      </label>

                                      <div
                                        style={{
                                          display: "flex",
                                          gap: "6px",
                                          flexWrap: "wrap",
                                        }}
                                      >
                                        <button
                                          type="button"
                                          style={{
                                            fontSize: "12px",
                                            padding: "4px 10px",
                                            minHeight: "28px",
                                            fontWeight:
                                              editingPlanDay === "all"
                                                ? 700
                                                : 500,
                                            background:
                                              editingPlanDay === "all"
                                                ? "#ecfdf5"
                                                : undefined,
                                            borderColor:
                                              editingPlanDay === "all"
                                                ? "#0d7261"
                                                : undefined,
                                          }}
                                          onClick={() => setEditingPlanDay("all")}
                                        >
                                          All days ({editingPlanItems.length})
                                        </button>
                                        {dayNames.map((dn, idx) => (
                                          <button
                                            key={dn}
                                            type="button"
                                            style={{
                                              fontSize: "12px",
                                              padding: "4px 10px",
                                              minHeight: "28px",
                                              fontWeight:
                                                editingPlanDay === idx
                                                  ? 700
                                                  : 500,
                                              background:
                                                editingPlanDay === idx
                                                  ? "#ecfdf5"
                                                  : undefined,
                                              borderColor:
                                                editingPlanDay === idx
                                                  ? "#0d7261"
                                                  : undefined,
                                            }}
                                            onClick={() =>
                                              setEditingPlanDay(idx)
                                            }
                                          >
                                            {dn} (
                                            {
                                              editingPlanItems.filter(
                                                (x) => x.day === idx,
                                              ).length
                                            }
                                            )
                                          </button>
                                        ))}
                                      </div>

                                      <div className="care-table-wrap">
                                        <table>
                                          <thead>
                                            <tr>
                                              <th>Day</th>
                                              <th>Meal</th>
                                              <th>Food</th>
                                              <th>Instructions</th>
                                              <th></th>
                                            </tr>
                                          </thead>
                                          <tbody>
                                            {editingPlanItems
                                              .filter(
                                                (it) =>
                                                  editingPlanDay === "all" ||
                                                  it.day === editingPlanDay,
                                              )
                                              .map((it) => (
                                                <tr key={it.id}>
                                                  <td>
                                                    <select
                                                      value={it.day}
                                                      onChange={(e) =>
                                                        setEditingPlanItems(
                                                          (prev) =>
                                                            prev.map((x) =>
                                                              x.id === it.id
                                                                ? {
                                                                    ...x,
                                                                    day: Number(
                                                                      e.target
                                                                        .value,
                                                                    ),
                                                                  }
                                                                : x,
                                                            ),
                                                        )
                                                      }
                                                    >
                                                      {dayNames.map(
                                                        (dn, dIdx) => (
                                                          <option
                                                            key={dn}
                                                            value={dIdx}
                                                          >
                                                            {dn}
                                                          </option>
                                                        ),
                                                      )}
                                                    </select>
                                                  </td>
                                                  <td>
                                                    <input
                                                      type="text"
                                                      value={it.meal}
                                                      onChange={(e) =>
                                                        setEditingPlanItems(
                                                          (prev) =>
                                                            prev.map((x) =>
                                                              x.id === it.id
                                                                ? {
                                                                    ...x,
                                                                    meal: e
                                                                      .target
                                                                      .value,
                                                                  }
                                                                : x,
                                                            ),
                                                        )
                                                      }
                                                    />
                                                  </td>
                                                  <td>
                                                    <input
                                                      type="text"
                                                      value={it.food}
                                                      onChange={(e) =>
                                                        setEditingPlanItems(
                                                          (prev) =>
                                                            prev.map((x) =>
                                                              x.id === it.id
                                                                ? {
                                                                    ...x,
                                                                    food: e
                                                                      .target
                                                                      .value,
                                                                  }
                                                                : x,
                                                            ),
                                                        )
                                                      }
                                                    />
                                                  </td>
                                                  <td>
                                                    <input
                                                      type="text"
                                                      value={it.planned}
                                                      onChange={(e) =>
                                                        setEditingPlanItems(
                                                          (prev) =>
                                                            prev.map((x) =>
                                                              x.id === it.id
                                                                ? {
                                                                    ...x,
                                                                    planned:
                                                                      e.target
                                                                        .value,
                                                                  }
                                                                : x,
                                                            ),
                                                        )
                                                      }
                                                    />
                                                  </td>
                                                  <td>
                                                    <button
                                                      type="button"
                                                      title="Delete food item"
                                                      style={{
                                                        color: "#b91c1c",
                                                      }}
                                                      onClick={() =>
                                                        setEditingPlanItems(
                                                          (prev) =>
                                                            prev.filter(
                                                              (x) =>
                                                                x.id !== it.id,
                                                            ),
                                                        )
                                                      }
                                                    >
                                                      <Trash2 size={13} />
                                                    </button>
                                                  </td>
                                                </tr>
                                              ))}
                                          </tbody>
                                        </table>
                                      </div>

                                      <div
                                        style={{
                                          display: "flex",
                                          gap: "8px",
                                          flexWrap: "wrap",
                                        }}
                                      >
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setEditingPlanItems((prev) => [
                                              ...prev,
                                              {
                                                id: crypto.randomUUID(),
                                                day:
                                                  editingPlanDay === "all"
                                                    ? 0
                                                    : editingPlanDay,
                                                meal: "Breakfast",
                                                food: "",
                                                planned: "",
                                                source: "manual",
                                              },
                                            ])
                                          }
                                        >
                                          <Plus size={14} />
                                          Add food item
                                        </button>
                                        <button
                                          type="button"
                                          className="care-primary"
                                          disabled={
                                            !editingPlanTitle.trim() ||
                                            !editingPlanItems.length ||
                                            editingPlanItems.some(
                                              (x) =>
                                                !x.meal.trim() ||
                                                !x.food.trim(),
                                            )
                                          }
                                          onClick={() =>
                                            void run(async () => {
                                              await request(
                                                "/plans/" + p.id,
                                                "PUT",
                                                {
                                                  title:
                                                    editingPlanTitle.trim(),
                                                  items: editingPlanItems.map(
                                                    (x) => ({
                                                      ...x,
                                                      meal: x.meal.trim(),
                                                      food: x.food.trim(),
                                                      planned:
                                                        x.planned.trim(),
                                                    }),
                                                  ),
                                                },
                                              );
                                              setEditingPlanId(null);
                                              await loadClientPlans(client);
                                            }, `Updated Week ${p.program_week || 1} food chart!`)
                                          }
                                        >
                                          <Save size={14} />
                                          Save updated food chart
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setEditingPlanId(null)}
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </>
                  )}
                </>
              )}
            </fieldset>
          </>
        )
      )}

      {savePopup && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="care-save-popup-title"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 90,
            background: "rgba(15, 23, 42, 0.48)",
            backdropFilter: "blur(4px)",
            display: "grid",
            placeItems: "center",
            padding: "16px",
          }}
          onClick={() => setSavePopup(null)}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "420px",
              background: "#ffffff",
              borderRadius: "20px",
              padding: "24px",
              boxShadow: "0 20px 50px rgba(15, 23, 42, 0.22)",
              border: "1px solid #d1fae5",
              display: "grid",
              gap: "12px",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  color: "#059669",
                  fontWeight: 700,
                  fontSize: "13px",
                }}
              >
                <CheckCircle2 size={20} />
                Saved Successfully
              </span>
              <button
                type="button"
                aria-label="Close popup"
                onClick={() => setSavePopup(null)}
                style={{ padding: "4px", minHeight: "28px" }}
              >
                <X size={16} />
              </button>
            </div>
            <h4
              id="care-save-popup-title"
              style={{ margin: 0, fontSize: "18px", color: "#0f2b25" }}
            >
              Test checklist updated for {savePopup.clientName}
            </h4>
            <p
              style={{
                margin: 0,
                fontSize: "13.5px",
                color: "#475569",
                lineHeight: 1.5,
              }}
            >
              {savePopup.doneCount} of {savePopup.totalCount} tests marked
              completed.
              {savePopup.dueDate
                ? ` Report submission deadline set to ${new Date(
                    savePopup.dueDate + "T00:00:00",
                  ).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}.`
                : ""}
            </p>
            <button
              type="button"
              className="care-primary"
              style={{ justifySelf: "end", marginTop: "4px" }}
              onClick={() => setSavePopup(null)}
            >
              OK
            </button>
          </div>
        </div>
      )}
      {previewFoodImage &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={previewFoodImage.food}
            onClick={() => setPreviewFoodImage(null)}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(15, 23, 42, 0.72)",
              backdropFilter: "blur(6px)",
              zIndex: 9999,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "20px",
              boxSizing: "border-box",
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                background: "#ffffff",
                borderRadius: "18px",
                padding: "16px",
                maxWidth: "min(560px, 92vw)",
                width: "100%",
                boxShadow: "0 24px 60px rgba(15, 23, 42, 0.35)",
                display: "grid",
                gap: "12px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                }}
              >
                <strong style={{ fontSize: "15px", color: "#0f2a24" }}>
                  {previewFoodImage.food}
                </strong>
                <button
                  type="button"
                  aria-label="Close photo preview"
                  onClick={() => setPreviewFoodImage(null)}
                  style={{
                    border: "1px solid #e2e8f0",
                    background: "#f8fafc",
                    borderRadius: "999px",
                    width: "32px",
                    height: "32px",
                    display: "grid",
                    placeItems: "center",
                    cursor: "pointer",
                  }}
                >
                  <X size={16} />
                </button>
              </div>
              <img
                src={previewFoodImage.src}
                alt={previewFoodImage.food}
                style={{
                  width: "100%",
                  maxHeight: "70vh",
                  objectFit: "contain",
                  borderRadius: "12px",
                  background: "#0f172a",
                }}
              />
            </div>
          </div>,
          document.body,
        )}
    </section>
  );
}
