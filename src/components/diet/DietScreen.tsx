"use client";
import {
  useEffect,
  useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileSpreadsheet,
  Pencil,
  Plus,
  Save,
  Send,
  Trash2,
  Users,
  Leaf,
  X,
} from "lucide-react";
import { usePortal } from "../portal-context";
import { request, download, days, today, monday, Item } from "./shared";
import "./diet.css";
import CareWorkspace from "../care/CareWorkspace";

type Category = { id: string; name: string; member_count: number };
type Member = {
  id: string;
  name: string;
  email: string;
  category_id: string | null;
  active: number;
  joined?: string | null;
  current_week?: number;
  assigned_plans?: {
    plan_id: string;
    week: string;
    program_week: number | null;
    title: string;
  }[];
};
type Plan = {
  id: string;
  category_id: string;
  category_name: string;
  week: string;
  program_week?: number | null;
  target_user_ids?: string[];
  title: string;
  items: Item[];
  status: string;
  recipient_count: number;
  recipient_names?: string[];
};
type Report = {
  user_id: string;
  name: string;
  category_name: string;
  date: string;
  submitted_at: string | null;
  items: Item[];
  entries: {
    id: string;
    status: string;
    quantity: number;
    unit: string;
    note: string;
    replacement_food?: string;
    calories?: number | null;
    protein?: number | null;
    carbs?: number | null;
    fat?: number | null;
    fiber?: number | null;
    image?: string;
  }[];
  extras: {
    food: string;
    quantity: number;
    unit: string;
    calories?: number | null;
    protein?: number | null;
    carbs?: number | null;
    fat?: number | null;
    fiber?: number | null;
    note?: string;
    image?: string;
  }[];
};

export default function DietScreen() {
  const { demo, user } = usePortal();
  const [tab, setTab] = useState("plans");
  const [cats, setCats] = useState<Category[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [category, setCategory] = useState("");
  const [name, setName] = useState("");
  const [week, setWeek] = useState(monday());
  const [programWeek, setProgramWeek] = useState(1);
  const [selectedClients, setSelectedClients] = useState<string[]>([]);
  const [title, setTitle] = useState("Week 1 Diet Plan");
  const [titleEdited, setTitleEdited] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [day, setDay] = useState(0);
  const [saved, setSaved] = useState("");
  const [editingPublishedId, setEditingPublishedId] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [sourceFile, setSourceFile] = useState<{ name: string; base64: string } | null>(null);
  const [excelPreview, setExcelPreview] = useState<{
    filename: string;
    sheetName: string;
    rows: string[][];
    planId?: string;
    base64?: string;
  } | null>(null);
  const [excelEditing, setExcelEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [publishPopup, setPublishPopup] = useState<{
    week: number;
    monday: string;
    names: string[];
  } | null>(null);
  const [error, setError] = useState("");
  const [reportDate, setReportDate] = useState(today());
  const [filter, setFilter] = useState("");
  const [memberCategoryFilter, setMemberCategoryFilter] = useState("all");
  const [historyCategory, setHistoryCategory] = useState("all");
  const [historyView, setHistoryView] = useState<"history" | "weekwise">("history");
  const [expandedWeekKey, setExpandedWeekKey] = useState<string | null>(null);
  const [reports, setReports] = useState<Report[]>([]);

  async function refresh() {
    const [c, m, p] = await Promise.all([
      request("/categories"),
      request("/members"),
      request("/plans"),
    ]);
    setCats(c);
    setMembers(m);
    setPlans(p);
    setCategory((prev) => prev || c[0]?.id || "");
  }

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!demo && !user) return;
    void run(refresh);
  }, [demo, user?.id]);

  const categoryClients = members.filter(
    (m) => m.category_id === category && m.active,
  );

  function formatHistoryTitle(p: Plan) {
    return /^(?:Week \d+|Weekly) nourishment plan$/i.test(String(p.title || "").trim())
      ? `${p.category_name} · ${p.program_week ? `Week ${p.program_week} ` : ""}Diet Plan`
      : p.title;
  }

  function autoSelectClientsForWeek(
    targetCategory: string,
    targetProgramWeek: number,
    targetMonday: string,
    memberList: Member[] = members,
  ) {
    const eligible = memberList.filter(
      (m) =>
        m.category_id === targetCategory &&
        m.active &&
        !(m.assigned_plans || []).some((ap) => ap.week === targetMonday),
    );
    const matchingWeek = eligible.filter(
      (m) => (m.current_week || 1) === targetProgramWeek,
    );
    setSelectedClients(
      (matchingWeek.length ? matchingWeek : eligible).map((m) => m.id),
    );
  }

  useEffect(() => {
    if (!category || saved) return;
    autoSelectClientsForWeek(category, programWeek, week, members);
    if (!titleEdited) {
      const catName = cats.find((c) => c.id === category)?.name;
      setTitle(catName ? `${catName} · Week ${programWeek} Diet Plan` : `Week ${programWeek} Diet Plan`);
    }
  }, [category, programWeek, week, members.length, cats.length]);

  function dirty(next: Item[]) {
    setItems(next);
    setSaved("");
    setReviewed(false);
  }

  function openLocalExcelPreview(name: string, base64: string, planItems: Item[]) {
    const meals = Array.from(new Set(planItems.map((i) => i.meal)));
    const rows: string[][] = [["Day", ...meals]];
    for (let dIdx = 0; dIdx < 7; dIdx++) {
      const dayItems = planItems.filter((i) => i.day === dIdx);
      if (!dayItems.length) continue;
      rows.push([
        days[dIdx],
        ...meals.map((m) =>
          dayItems
            .filter((i) => i.meal === m)
            .map((i) => (i.planned ? `${i.food} (${i.planned})` : i.food))
            .join(" + "),
        ),
      ]);
    }
    setExcelPreview({ filename: name, sheetName: "Uploaded Sheet", rows, base64 });
  }

  function edit(id: string, key: keyof Item, value: string) {
    dirty(items.map((i) => (i.id === id ? { ...i, [key]: value } : i)));
  }

  async function upload(file: File) {
    if (!file.name.toLowerCase().endsWith(".xlsx") || file.size > 4 * 1024 * 1024)
      throw new Error("Choose an .xlsx workbook smaller than 4 MB.");
    const base64 = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(",")[1]);
      r.onerror = () => reject(new Error("Cannot read file"));
      r.readAsDataURL(file);
    });
    const result = await request("/import", "POST", { base64 });
    const imported = Array.isArray(result?.items) ? result.items : [];
    setSourceFile({ name: file.name, base64 });
    dirty(imported);
    setWarnings(Array.isArray(result?.warnings) ? result.warnings : []);
    setDay(imported[0]?.day || 0);
  }

  return (
    <section className="diet">
      {/* Executive Header Card */}
      <div className="diet-card diet-hero-card">
        <span className="pill">
          <Leaf size={12} />
          <span>WEEKLY CARE · DAILY CONNECTION</span>
        </span>
        <h2 className="spaced">Diet studio</h2>
        <p className="hint">
          Prepare on Saturday, review once, publish to your category. Each
          client sees their own daily checklist.
        </p>
        <div className="tabs">
          {[
            ["plans", "Weekly plans", CalendarDays],
            ["members", "Categories & clients", Users],
            ["reports", "Daily reports", FileSpreadsheet],
            ["care", "Client workspace", Users],
          ].map(([v, l, Icon]: any) => (
            <button
              key={v}
              type="button"
              aria-pressed={tab === v}
              onClick={() => setTab(v)}
            >
              <Icon size={15} />
              <span>{l}</span>
            </button>
          ))}
        </div>
      </div>

      {message && (
        <div className="message" role="status">
          <CheckCircle2 size={18} />
          <span>{message}</span>
        </div>
      )}
      {busy && (
        <p className="hint" role="status" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <Clock size={14} /> Working…
        </p>
      )}

      {tab === "care" && <CareWorkspace admin members={members} />}
      <fieldset disabled={busy}>
        {tab === "members" && (
          <div className="diet-card">
            <h3>Categories &amp; clients</h3>
            <form
              className="diet-inline-form"
              onSubmit={(e) => {
                e.preventDefault();
                void run(async () => {
                  await request("/categories", "POST", { name });
                  setName("");
                  await refresh();
                });
              }}
            >
              <label>
                New category
                <input
                  required
                  maxLength={80}
                  value={name}
                  placeholder="e.g. Metabolic Reset"
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <button type="submit" className="primary">
                <Plus size={15} />
                <span>Create category</span>
              </button>
            </form>

            <p className="hint spaced">
              Membership changes apply to the next publication. Previously
              published weeks keep their original recipients.
            </p>

            {cats.length > 0 && (
              <div className="diet-pills-wrap">
                <button
                  type="button"
                  className={`diet-history-tab ${memberCategoryFilter === "all" ? "active" : ""}`}
                  onClick={() => setMemberCategoryFilter("all")}
                >
                  All clients ({members.length})
                </button>
                {cats.map((c) => {
                  const isActive = memberCategoryFilter === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={`diet-history-tab ${isActive ? "active" : ""}`}
                      onClick={() =>
                        setMemberCategoryFilter(isActive ? "all" : c.id)
                      }
                    >
                      {c.name} · {c.member_count} {c.member_count === 1 ? "member" : "members"}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="spaced">
              {members
                .filter(
                  (m) =>
                    memberCategoryFilter === "all" ||
                    m.category_id === memberCategoryFilter,
                )
                .map((m) => (
                <div className="member" key={m.id}>
                  <span>
                    <b>{m.name}</b>
                    <br />
                    <small>
                      {m.email}
                      {!m.active ? " · Inactive" : ""}
                    </small>
                  </span>
                  <label>
                    Diet category
                    <select
                      value={m.category_id || ""}
                      onChange={(e) =>
                        void run(async () => {
                          await request("/members/" + m.id, "PUT", {
                            category_id: e.target.value || null,
                          });
                          await refresh();
                        })
                      }
                    >
                      <option value="">Not assigned</option>
                      {cats.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              ))}
              {members.length > 0 &&
                !members.some(
                  (m) =>
                    memberCategoryFilter === "all" ||
                    m.category_id === memberCategoryFilter,
                ) && (
                  <p className="hint spaced">
                    No clients assigned to{" "}
                    <strong>
                      {cats.find((c) => c.id === memberCategoryFilter)?.name || "this category"}
                    </strong>{" "}
                    yet.
                  </p>
                )}
              {!members.length && (
                <p className="hint spaced">
                  Create clients in the Clients page first.
                </p>
              )}
            </div>
          </div>
        )}

        {tab === "plans" && (
          <div className="diet">
            <div className="diet-card">
              <h3>1. Choose category, client &amp; week</h3>
              <div className="diet-grid-4">
                <label>
                  Category
                  <select
                    value={category}
                    onChange={(e) => {
                      const nextCat = e.target.value;
                      setCategory(nextCat);
                      setSaved("");
                      setReviewed(false);
                      autoSelectClientsForWeek(nextCat, programWeek, week);
                      if (!titleEdited) {
                        const catName = cats.find((c) => c.id === nextCat)?.name;
                        setTitle(catName ? `${catName} · Week ${programWeek} Diet Plan` : `Week ${programWeek} Diet Plan`);
                      }
                    }}
                  >
                    <option value="">Choose category</option>
                    {cats.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.member_count})
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Client program week
                  <select
                    value={programWeek}
                    onChange={(e) => {
                      const nextW = Number(e.target.value) || 1;
                      setProgramWeek(nextW);
                      if (!titleEdited) {
                        const catName = cats.find((c) => c.id === category)?.name;
                        setTitle(catName ? `${catName} · Week ${nextW} Diet Plan` : `Week ${nextW} Diet Plan`);
                      }
                      setSaved("");
                      setReviewed(false);
                      autoSelectClientsForWeek(category, nextW, week);
                    }}
                  >
                    {Array.from({ length: 24 }, (_, idx) => idx + 1).map((wNum) => (
                      <option key={wNum} value={wNum}>
                        Week {wNum}{wNum === 1 ? " (Joining week)" : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Week starting Monday
                  <input
                    type="date"
                    value={week}
                    onChange={(e) => {
                      setWeek(e.target.value);
                      setSaved("");
                      setReviewed(false);
                    }}
                  />
                </label>
                <label>
                  Plan title
                  <input
                    maxLength={150}
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      setTitleEdited(true);
                      setSaved("");
                      setReviewed(false);
                    }}
                  />
                </label>
              </div>

              {category && (
                <div className="diet-client-picker">
                  <div className="diet-client-picker-head">
                    <strong>
                      Select clients in this category ({selectedClients.length} selected)
                    </strong>
                    {categoryClients.length > 0 && (
                      <div className="diet-client-actions">
                        <button
                          type="button"
                          onClick={() => autoSelectClientsForWeek(category, programWeek, week)}
                        >
                          Select Week {programWeek} clients
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedClients(
                              categoryClients
                                .filter((m) => !(m.assigned_plans || []).some((ap) => ap.week === week))
                                .map((m) => m.id),
                            )
                          }
                        >
                          Select all available
                        </button>
                        <button type="button" onClick={() => setSelectedClients([])}>
                          Clear
                        </button>
                      </div>
                    )}
                  </div>

                  {!categoryClients.length ? (
                    <p className="hint" style={{ margin: 0 }}>
                      No active clients in this category yet.{" "}
                      <button
                        type="button"
                        onClick={() => setTab("members")}
                        style={{ padding: "4px 10px", minHeight: "28px", fontSize: "12px", marginLeft: "6px" }}
                      >
                        Assign clients →
                      </button>
                    </p>
                  ) : (
                    <div className="diet-client-grid">
                      {categoryClients.map((m) => {
                        const alreadyForWeek = (m.assigned_plans || []).find(
                          (ap) => ap.week === week,
                        );
                        const isSelected = selectedClients.includes(m.id);
                        const clientWeek = m.current_week || 1;
                        const matchesWeek = clientWeek === programWeek;
                        const initials = String(m.name || "C")
                          .trim()
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((p) => p[0]?.toUpperCase() || "")
                          .join("") || "C";
                        return (
                          <button
                            key={m.id}
                            type="button"
                            disabled={Boolean(alreadyForWeek)}
                            aria-pressed={isSelected}
                            className={`diet-client-chip ${isSelected ? "selected" : ""} ${alreadyForWeek ? "disabled" : ""}`}
                            onClick={() => {
                              setSaved("");
                              setReviewed(false);
                              if (isSelected) {
                                setSelectedClients((prev) => prev.filter((id) => id !== m.id));
                              } else {
                                setSelectedClients((prev) => [...new Set([...prev, m.id])]);
                              }
                            }}
                          >
                            <span className="diet-client-left">
                              <span className="diet-client-avatar">{initials}</span>
                              <span className="diet-client-meta">
                                <b>{m.name}</b>
                                <small>{m.email}</small>
                                <span
                                  className={`diet-week-badge ${
                                    alreadyForWeek
                                      ? "assigned"
                                      : matchesWeek
                                        ? "match"
                                        : ""
                                  }`}
                                >
                                  {alreadyForWeek
                                    ? `Already sent ${alreadyForWeek.program_week ? `Week ${alreadyForWeek.program_week}` : "plan"} for ${week}`
                                    : `Week ${clientWeek}${m.joined ? ` · Joined ${m.joined}` : ""}`}
                                </span>
                              </span>
                            </span>
                            <span className="diet-client-check" aria-hidden="true">
                              {isSelected ? (
                                <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                                  <path d="M2.5 6.2L5 8.7L9.5 3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              ) : null}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <label className="spaced">
                Import weekly Excel (.xlsx)
                <input
                  type="file"
                  accept=".xlsx"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void run(() => upload(f));
                    e.target.value = "";
                  }}
                />
              </label>
              {sourceFile && (
                <div
                  style={{
                    marginTop: "10px",
                    padding: "8px 12px",
                    borderRadius: "10px",
                    background: "#ecfdf5",
                    border: "1px solid #a7f3d0",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "10px",
                    fontSize: "12.5px",
                    color: "#065f46",
                  }}
                >
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      fontWeight: 600,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                    title={sourceFile.name}
                  >
                    <FileSpreadsheet size={15} />
                    <span>Uploaded Excel: {sourceFile.name}</span>
                  </span>
                  <div style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
                    <button
                      type="button"
                      onClick={() =>
                        openLocalExcelPreview(
                          sourceFile.name,
                          sourceFile.base64,
                          items,
                        )
                      }
                      style={{
                        padding: "4px 10px",
                        borderRadius: "8px",
                        fontSize: "12px",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        background: "#0d7261",
                        color: "#ffffff",
                        borderColor: "transparent",
                      }}
                    >
                      <Eye size={13} />
                      <span>View Excel</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const bytes = Uint8Array.from(atob(sourceFile.base64), (c) =>
                          c.charCodeAt(0),
                        );
                        const url = URL.createObjectURL(
                          new Blob([bytes], {
                            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                          }),
                        );
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = sourceFile.name;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      style={{
                        padding: "4px 10px",
                        borderRadius: "8px",
                        fontSize: "12px",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                      }}
                    >
                      <Download size={13} />
                      <span>Download</span>
                    </button>
                  </div>
                </div>
              )}
              <p className="hint spaced">
                Uses your Day + meal-column format. PDF/Word lab reports are not
                diet plans. Only .xlsx diet import is supported.
              </p>
            </div>

            <div className="diet-card">
              <h3>2. Review every food &amp; quantity</h3>
              {warnings.map((w, i) => (
                <p className="hint" key={i}>
                  {w}
                </p>
              ))}
              <div className="tabs">
                {days.map((d, i) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={day === i}
                    onClick={() => setDay(i)}
                  >
                    {d.slice(0, 3)} · {items.filter((x) => x.day === i).length}
                  </button>
                ))}
              </div>

              {items
                .filter((i) => i.day === day)
                .map((i) => (
                  <div className="item" key={i.id}>
                    <div className="diet-grid-2">
                      <label>
                        Meal
                        <input
                          value={i.meal}
                          onChange={(e) => edit(i.id, "meal", e.target.value)}
                        />
                      </label>
                      <label>
                        Planned quantity / range
                        <input
                          value={i.planned}
                          placeholder="150 g / 50–100 g / not specified"
                          onChange={(e) =>
                            edit(i.id, "planned", e.target.value)
                          }
                        />
                      </label>
                    </div>
                    <label className="spaced">
                      Food / instructions
                      <textarea
                        value={i.food}
                        onChange={(e) => edit(i.id, "food", e.target.value)}
                      />
                    </label>
                    <details>
                      <summary>Original Excel cell</summary>
                      <p className="source">
                        {i.source || "Manually added"}
                      </p>
                    </details>
                    <div className="diet-actions-bar">
                      <button
                        type="button"
                        onClick={() => dirty(items.filter((x) => x.id !== i.id))}
                      >
                        <Trash2 size={14} />
                        <span>Remove item</span>
                      </button>
                    </div>
                  </div>
                ))}

              {!items.some((i) => i.day === day) && (
                <p className="hint spaced">
                  No items for {days[day]}. Add a meal if this day is part of
                  the plan.
                </p>
              )}

              <div className="diet-actions-bar">
                <button
                  type="button"
                  onClick={() =>
                    dirty([
                      ...items,
                      {
                        id: crypto.randomUUID(),
                        day,
                        meal: "Breakfast",
                        food: "",
                        planned: "",
                        source: "",
                      },
                    ])
                  }
                >
                  <Plus size={15} />
                  <span>Add food item</span>
                </button>
              </div>

              <label className="check">
                <input
                  type="checkbox"
                  checked={reviewed}
                  onChange={(e) => setReviewed(e.target.checked)}
                />
                <span>
                  I reviewed all days, food splits, quantities and instructions.
                  Unspecified quantities remain blank.
                </span>
              </label>

              <div className="diet-actions-bar">
                {editingPublishedId ? (
                  <>
                    <button
                      type="button"
                      className="primary"
                      disabled={!title.trim() || !items.length}
                      onClick={() =>
                        void run(async () => {
                          await request("/plans/" + editingPublishedId, "PUT", {
                            title,
                            items,
                            ...(sourceFile
                              ? {
                                  source_file_name: sourceFile.name,
                                  source_file_base64: sourceFile.base64,
                                }
                              : {}),
                          });
                          setEditingPublishedId("");
                          setSaved("");
                          setReviewed(false);
                          setItems([]);
                          setSourceFile(null);
                          await refresh();
                          setMessage(
                            "Updated published plan! Clients immediately see the corrected meals.",
                          );
                        })
                      }
                    >
                      <CheckCircle2 size={14} />
                      <span>Update published plan</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPublishedId("");
                        setItems([]);
                        setSourceFile(null);
                        setReviewed(false);
                        setMessage("");
                      }}
                    >
                      Cancel edit
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={!category || !items.length || !selectedClients.length}
                      onClick={() =>
                        void run(async () => {
                          const p = await request("/plans", "POST", {
                            id: saved || undefined,
                            category_id: category,
                            week,
                            program_week: programWeek,
                            target_user_ids: selectedClients,
                            title,
                            items,
                            ...(sourceFile
                              ? {
                                  source_file_name: sourceFile.name,
                                  source_file_base64: sourceFile.base64,
                                }
                              : {}),
                          });
                          setSaved(p.id);
                          await refresh();
                          setMessage(
                            `Draft saved for Week ${programWeek} (${selectedClients.length} client${selectedClients.length === 1 ? "" : "s"}). Clients cannot see it until you publish.`,
                          );
                        })
                      }
                    >
                      Save draft
                    </button>
                    <button
                      type="button"
                      className="primary"
                      disabled={!saved || !reviewed || !selectedClients.length}
                      onClick={() =>
                        void run(async () => {
                          const recipientNames = categoryClients
                            .filter((m) => selectedClients.includes(m.id))
                            .map((m) => m.name);
                          await request("/plans/" + saved + "/publish", "POST", {
                            target_user_ids: selectedClients,
                          });
                          setSaved("");
                          setReviewed(false);
                          setItems([]);
                          setSourceFile(null);
                          await refresh();
                          setMessage(
                            `Published Week ${programWeek} plan to ${recipientNames.length} selected client${recipientNames.length === 1 ? "" : "s"}.`,
                          );
                          setPublishPopup({
                            week: programWeek,
                            monday: week,
                            names: recipientNames,
                          });
                        })
                      }
                    >
                      <Send size={14} />
                      <span>
                        Publish to selected client{selectedClients.length === 1 ? "" : "s"} ({selectedClients.length})
                      </span>
                    </button>
                  </>
                )}
              </div>

              <p className="hint spaced">
                Recipients (Week {programWeek}):{" "}
                {categoryClients
                  .filter((m) => selectedClients.includes(m.id))
                  .map((m) => m.name)
                  .join(", ") || "No clients selected"}
                . Only the selected clients receive this plan; other clients in this category keep their own week plan.
              </p>

              {(!category ||
                !items.length ||
                !saved ||
                !reviewed ||
                !selectedClients.length) && (
                <div
                  className="message spaced"
                  style={{
                    background: "#fffbeb",
                    borderColor: "#fde68a",
                    color: "#92400e",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                  }}
                >
                  <span>
                    {!category
                      ? "Step 1: Choose a Category at the top."
                      : !selectedClients.length
                        ? "Step 1: Select at least 1 client in this category."
                        : !items.length
                          ? "Step 2: Import an .xlsx file or add at least 1 food item."
                          : !saved
                            ? "Next step: Click 'Save draft' first to unlock Publish."
                            : "Next step: Tick the review checkbox above to unlock Publish."}
                  </span>
                  {category && !categoryClients.length && (
                      <button
                        type="button"
                        onClick={() => setTab("members")}
                        style={{ padding: "6px 12px", minHeight: "34px", fontSize: "12px" }}
                      >
                        Assign clients →
                      </button>
                    )}
                </div>
              )}
            </div>

            <div className="diet-card">
              <div className="diet-history-head" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
                <div>
                  <h3>Plan history by category</h3>
                  <p className="hint" style={{ marginTop: "2px" }}>
                    {historyView === "weekwise"
                      ? "Food charts ordered Week 1 → Week 24 so you can quickly pick and assign Week 1, Week 2, etc. for new clients."
                      : "Plans are grouped separately by category. Click Reuse & Edit on any past plan to customize and send it to another client."}
                  </p>
                </div>
                <div className="diet-history-tabs" style={{ margin: 0 }}>
                  <button
                    type="button"
                    className={`diet-history-tab ${historyView === "history" ? "active" : ""}`}
                    onClick={() => setHistoryView("history")}
                  >
                    Saved history
                  </button>
                  <button
                    type="button"
                    className={`diet-history-tab ${historyView === "weekwise" ? "active" : ""}`}
                    onClick={() => setHistoryView("weekwise")}
                  >
                    Food week-wise (Week 1 →)
                  </button>
                </div>
              </div>

              {!plans.length ? (
                <p className="hint">No plans yet.</p>
              ) : (
                <>
                  <div className="diet-history-tabs">
                    <button
                      type="button"
                      className={`diet-history-tab ${historyCategory === "all" ? "active" : ""}`}
                      onClick={() => setHistoryCategory("all")}
                    >
                      All categories ({plans.length})
                    </button>
                    {Array.from(
                      new Map(plans.map((p) => [p.category_id, p.category_name])).entries(),
                    ).map(([catId, catName]) => {
                      const count = plans.filter((p) => p.category_id === catId).length;
                      return (
                        <button
                          key={catId}
                          type="button"
                          className={`diet-history-tab ${historyCategory === catId ? "active" : ""}`}
                          onClick={() => setHistoryCategory(catId)}
                        >
                          {catName} ({count})
                        </button>
                      );
                    })}
                  </div>

                  <div className="diet-history-groups">
                    {Array.from(
                      new Map(
                        plans
                          .filter((p) => historyCategory === "all" || p.category_id === historyCategory)
                          .map((p) => [p.category_id, p.category_name]),
                      ).entries(),
                    ).map(([catId, catName]) => {
                      const rawGroupPlans = plans.filter((p) => p.category_id === catId);
                      const weekWisePlans = (() => {
                        const seen = new Map<string, Plan>();
                        for (const p of rawGroupPlans) {
                          const wNum = p.program_week || 1;
                          const sig = `${wNum}::${(p.items || []).length}::${formatHistoryTitle(p)}`;
                          if (!seen.has(sig)) seen.set(sig, p);
                        }
                        return Array.from(seen.values()).sort(
                          (a, b) => (a.program_week || 1) - (b.program_week || 1),
                        );
                      })();
                      const groupPlans =
                        historyView === "weekwise" ? weekWisePlans : rawGroupPlans;
                      return (
                        <div key={catId} className="diet-history-group">
                          <div className="diet-history-group-title">
                            <span>{catName}</span>
                            <small>
                              {groupPlans.length}{" "}
                              {historyView === "weekwise" ? "week chart" : "plan"}
                              {groupPlans.length === 1 ? "" : "s"}
                            </small>
                          </div>

                          {groupPlans.map((p) =>
                            historyView === "weekwise" ? (
                              <div className="diet-history-card" key={p.id} style={{ flexDirection: "column", alignItems: "stretch", gap: "10px" }}>
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
                                  <div className="diet-history-info">
                                    <div className="diet-history-badges">
                                      <span className="diet-week-badge match">
                                        Week {p.program_week || 1}
                                      </span>
                                      <span className="diet-history-date">
                                        {p.items?.length || 0} food items
                                      </span>
                                    </div>
                                    <b className="diet-history-title">{formatHistoryTitle(p)}</b>
                                  </div>
                                  <div className="diet-history-actions">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedWeekKey((prev) =>
                                          prev === p.id ? null : p.id,
                                        )
                                      }
                                    >
                                      {expandedWeekKey === p.id ? "Hide foods" : "View foods"}
                                    </button>
                                    <button
                                      type="button"
                                      className="diet-reuse-btn"
                                      onClick={() => {
                                        const nextWeekNum = p.program_week || 1;
                                        const cleanTitle = formatHistoryTitle(p);
                                        setCategory(p.category_id);
                                        setProgramWeek(nextWeekNum);
                                        setTitle(cleanTitle);
                                        setTitleEdited(true);
                                        setItems(
                                          (p.items || []).map((it) => ({
                                            ...it,
                                            id: crypto.randomUUID(),
                                          })),
                                        );
                                        setSaved("");
                                        setEditingPublishedId("");
                                        setReviewed(false);
                                        setWarnings([]);
                                        setDay(0);
                                        autoSelectClientsForWeek(p.category_id, nextWeekNum, week);
                                        setMessage(
                                          `Loaded Week ${nextWeekNum} food chart ("${cleanTitle}"). Select your client(s) and click Save draft to publish.`,
                                        );
                                        window.scrollTo({ top: 0, behavior: "smooth" });
                                      }}
                                    >
                                      Use Week {p.program_week || 1}
                                    </button>
                                  </div>
                                </div>
                                {expandedWeekKey === p.id && (
                                  <div
                                    style={{
                                      borderTop: "1px dashed #cbd5e1",
                                      paddingTop: "8px",
                                      display: "grid",
                                      gap: "4px",
                                      fontSize: "12.5px",
                                      color: "#334155",
                                      maxHeight: "200px",
                                      overflowY: "auto",
                                    }}
                                  >
                                    {(p.items || []).slice(0, 40).map((it) => (
                                      <div key={it.id} style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                                        <strong style={{ minWidth: "78px", color: "#065f46" }}>
                                          {days[it.day]?.slice(0, 3) || `Day ${it.day + 1}`} · {it.meal}
                                        </strong>
                                        <span>{it.food}</span>
                                        {it.planned && (
                                          <span style={{ color: "#64748b" }}>({it.planned})</span>
                                        )}
                                      </div>
                                    ))}
                                    {(p.items || []).length > 40 && (
                                      <small style={{ color: "#64748b" }}>
                                        +{(p.items || []).length - 40} more items
                                      </small>
                                    )}
                                  </div>
                                )}
                              </div>
                            ) : (
                            <div className="diet-history-card" key={p.id}>
                              <div className="diet-history-info">
                                <div className="diet-history-badges">
                                  {p.program_week ? (
                                    <span className="diet-week-badge match">Week {p.program_week}</span>
                                  ) : null}
                                  <span
                                    className={`diet-status-pill ${
                                      p.status === "published" ? "published" : "draft"
                                    }`}
                                  >
                                    {p.status === "published" ? "Published" : "Draft"}
                                  </span>
                                  <span className="diet-history-date">Monday · {p.week}</span>
                                </div>
                                <b className="diet-history-title">{formatHistoryTitle(p)}</b>
                                <div className="diet-history-meta">
                                  <span>{p.items?.length || 0} food items</span>
                                  {p.status === "published" && (
                                    <span>
                                      · Sent to:{" "}
                                      <strong>
                                        {p.recipient_names?.length
                                          ? p.recipient_names.join(", ")
                                          : `${p.recipient_count} client${p.recipient_count === 1 ? "" : "s"}`}
                                      </strong>
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="diet-history-actions">
                                {p.status === "draft" ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCategory(p.category_id);
                                      setWeek(p.week);
                                      setProgramWeek(p.program_week || 1);
                                      if (Array.isArray(p.target_user_ids) && p.target_user_ids.length) {
                                        setSelectedClients(p.target_user_ids);
                                      }
                                      setTitle(p.title);
                                      setItems(p.items);
                                      setSaved(p.id);
                                      setEditingPublishedId("");
                                      setReviewed(false);
                                      setWarnings([]);
                                      setDay(0);
                                      window.scrollTo({ top: 0, behavior: "smooth" });
                                    }}
                                  >
                                    Edit draft
                                  </button>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const cleanTitle = formatHistoryTitle(p);
                                        setCategory(p.category_id);
                                        setWeek(p.week);
                                        setProgramWeek(p.program_week || 1);
                                        if (Array.isArray(p.target_user_ids) && p.target_user_ids.length) {
                                          setSelectedClients(p.target_user_ids);
                                        }
                                        setTitle(cleanTitle);
                                        setTitleEdited(true);
                                        setItems(
                                          (p.items || []).map((it) => ({
                                            ...it,
                                            id: it.id || crypto.randomUUID(),
                                          })),
                                        );
                                        setSaved("");
                                        setEditingPublishedId(p.id);
                                        setReviewed(true);
                                        setWarnings([]);
                                        setDay(0);
                                        setMessage(
                                          `Editing published plan "${cleanTitle}". Fix any food item or upload a corrected Excel file, then click "Update published plan".`,
                                        );
                                        window.scrollTo({ top: 0, behavior: "smooth" });
                                      }}
                                    >
                                      Edit &amp; Update
                                    </button>
                                    <button
                                      type="button"
                                      className="diet-reuse-btn"
                                      onClick={() => {
                                        const nextWeekNum = p.program_week || 1;
                                        const cleanTitle = formatHistoryTitle(p);
                                        setCategory(p.category_id);
                                        setProgramWeek(nextWeekNum);
                                        setTitle(cleanTitle);
                                        setTitleEdited(true);
                                        setItems(
                                          (p.items || []).map((it) => ({
                                            ...it,
                                            id: crypto.randomUUID(),
                                          })),
                                        );
                                        setSaved("");
                                        setEditingPublishedId("");
                                        setReviewed(false);
                                        setWarnings([]);
                                        setDay(0);
                                        autoSelectClientsForWeek(p.category_id, nextWeekNum, week);
                                        setMessage(
                                          `Loaded "${cleanTitle}" into editor. Choose client(s), edit if needed, and click Save draft to publish.`,
                                        );
                                        window.scrollTo({ top: 0, behavior: "smooth" });
                                      }}
                                    >
                                      Reuse &amp; Edit
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  title="View uploaded Excel sheet"
                                  onClick={() =>
                                    void run(async () => {
                                      const prev = await request(
                                        `/plans/${encodeURIComponent(p.id)}/source-preview`,
                                      );
                                      setExcelPreview({
                                        filename:
                                          prev.filename ||
                                          (p as any).source_file_name ||
                                          `${formatHistoryTitle(p)}.xlsx`,
                                        sheetName: prev.sheetName || formatHistoryTitle(p),
                                        rows: Array.isArray(prev.rows) ? prev.rows : [],
                                        planId: p.id,
                                      });
                                    })
                                  }
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                    background: "#0d7261",
                                    borderColor: "transparent",
                                    color: "#ffffff",
                                  }}
                                >
                                  <Eye size={13} />
                                  <span>View Excel</span>
                                </button>
                                <button
                                  type="button"
                                  title={
                                    (p as any).source_file_name
                                      ? `Download ${(p as any).source_file_name}`
                                      : "Download uploaded Excel file"
                                  }
                                  onClick={() =>
                                    void run(() =>
                                      download(
                                        `/plans/${encodeURIComponent(p.id)}/source.xlsx`,
                                        (p as any).source_file_name ||
                                          `${formatHistoryTitle(p)}.xlsx`,
                                      ),
                                    )
                                  }
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                    background: "#ecfdf5",
                                    borderColor: "#a7f3d0",
                                    color: "#065f46",
                                  }}
                                >
                                  <FileSpreadsheet size={13} />
                                  <span>
                                    {(p as any).source_file_name
                                      ? `Excel (${(p as any).source_file_name})`
                                      : "Uploaded Excel"}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  style={{
                                    color: "#b91c1c",
                                    borderColor: "#fecaca",
                                    background: "#fef2f2",
                                  }}
                                  onClick={() => {
                                    const label = formatHistoryTitle(p);
                                    if (
                                      !window.confirm(
                                        `Remove "${label}" (${p.week})?\n\nClients will no longer see this plan, and you can upload a fresh plan for this week.`,
                                      )
                                    ) {
                                      return;
                                    }
                                    void run(async () => {
                                      await request("/plans/" + p.id, "DELETE");
                                      if (saved === p.id) setSaved("");
                                      if (editingPublishedId === p.id) setEditingPublishedId("");
                                      await refresh();
                                      setMessage(
                                        `Removed "${label}". You can now upload and publish a new plan for ${p.week}.`,
                                      );
                                    });
                                  }}
                                >
                                  <Trash2 size={13} />
                                  <span>Remove</span>
                                </button>
                              </div>
                            </div>
                            )
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {tab === "reports" && (
          <div className="diet-card">
            <h3>Daily reports</h3>
            <div className="diet-reports-toolbar">
              <label>
                Date
                <input
                  type="date"
                  max={today()}
                  value={reportDate}
                  onChange={(e) => {
                    setReportDate(e.target.value);
                    setReports([]);
                  }}
                />
              </label>
              <label>
                Category
                <select
                  value={filter}
                  onChange={(e) => {
                    setFilter(e.target.value);
                    setReports([]);
                  }}
                >
                  <option value="">All categories</option>
                  {cats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="primary"
                onClick={() =>
                  void run(async () =>
                    setReports(
                      await request(
                        "/reports?date=" +
                          reportDate +
                          "&category_id=" +
                          encodeURIComponent(filter),
                      ),
                    ),
                  )
                }
              >
                Show reports
              </button>
              <button
                type="button"
                onClick={() =>
                  void run(() =>
                    download(
                      "/reports.xlsx?date=" +
                        reportDate +
                        "&category_id=" +
                        encodeURIComponent(filter),
                      "ChatHeal-" + reportDate + ".xlsx",
                    ),
                  )
                }
              >
                <FileSpreadsheet size={15} />
                <span>Download Excel</span>
              </button>
            </div>

            <p className="hint spaced">
              {reports.filter((r) => r.submitted_at).length} submitted ·{" "}
              {reports.filter((r) => !r.submitted_at && (r.items || []).length).length}{" "}
              pending
            </p>
            {!reports.length && (
              <p className="hint spaced">
                Choose a date and press Show reports. Only published plans have
                recipient reports.
              </p>
            )}
            {reports.map((r) => (
              <div className="item" key={r.user_id}>
                <div className="diet-item-row">
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                    <b>{r.name || "Client"}</b>
                    <span className="pill">{r.category_name}</span>
                    <span className="hint">
                      {r.submitted_at
                        ? "Submitted"
                        : (r.items || []).length
                          ? "Pending"
                          : "No meals planned"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void run(() =>
                        download(
                          "/reports.xlsx?date=" +
                            reportDate +
                            "&user_id=" +
                            encodeURIComponent(r.user_id),
                          (r.name || "Client").replace(/[^a-z0-9]/gi, "_") +
                            "-" +
                            reportDate +
                            ".xlsx",
                        ),
                      )
                    }
                  >
                    <FileSpreadsheet size={14} />
                    <span>Excel</span>
                  </button>
                </div>
                {r.submitted_at && (
                  <details>
                    <summary>View food entries</summary>
                    {r.items.map((i) => {
                      const e = r.entries.find((e) => e.id === i.id);
                      const macros = [
                        e?.calories != null ? `${e.calories} kcal` : "",
                        e?.protein != null ? `P: ${e.protein}g` : "",
                        e?.carbs != null ? `C: ${e.carbs}g` : "",
                        e?.fat != null ? `F: ${e.fat}g` : "",
                        e?.fiber != null ? `Fiber: ${e.fiber}g` : "",
                      ].filter(Boolean);
                      return (
                        <div key={i.id} style={{ marginTop: "10px", padding: "10px 12px", borderRadius: "10px", background: "#f7faf8", border: "1px solid #e3ece7" }}>
                          <b>
                            {i.meal} · {i.food}
                          </b>
                          {e?.replacement_food && (
                            <div style={{ marginTop: "4px", color: "#0d7261", fontWeight: 600, fontSize: "13px" }}>
                              Ate instead: {e.replacement_food}
                            </div>
                          )}
                          <div style={{ marginTop: "4px", fontSize: "13px" }}>
                            Planned: {i.planned || "See food instructions"} →{" "}
                            <b>
                              {e?.status === "changed"
                                ? `${e.quantity} ${e.unit}`
                                : e?.status === "skipped"
                                  ? "Not eaten"
                                  : "As planned"}
                            </b>
                            {e?.note ? " · " + e.note : ""}
                          </div>
                          {macros.length > 0 && (
                            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "6px" }}>
                              {macros.map((m, idx) => (
                                <span key={idx} className="pill" style={{ fontSize: "10.5px", padding: "3px 8px" }}>
                                  {m}
                                </span>
                              ))}
                            </div>
                          )}
                          {e?.image && (
                            <div style={{ marginTop: "8px" }}>
                              <img
                                src={e.image}
                                alt={e.replacement_food || i.food}
                                style={{ width: "84px", height: "84px", objectFit: "cover", borderRadius: "10px", border: "1px solid #d4e3dc" }}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {r.extras.map((e, i) => {
                      const macros = [
                        e.calories != null ? `${e.calories} kcal` : "",
                        e.protein != null ? `P: ${e.protein}g` : "",
                        e.carbs != null ? `C: ${e.carbs}g` : "",
                        e.fat != null ? `F: ${e.fat}g` : "",
                        e.fiber != null ? `Fiber: ${e.fiber}g` : "",
                      ].filter(Boolean);
                      return (
                        <div key={i} style={{ marginTop: "10px", padding: "10px 12px", borderRadius: "10px", background: "#fffbeb", border: "1px solid #fde68a" }}>
                          <b>
                            Extra / Hotel Food: {e.food} · {e.quantity} {e.unit}
                          </b>
                          {e.note && <div style={{ marginTop: "4px", fontSize: "13px" }}>{e.note}</div>}
                          {macros.length > 0 && (
                            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "6px" }}>
                              {macros.map((m, idx) => (
                                <span key={idx} className="pill" style={{ fontSize: "10.5px", padding: "3px 8px" }}>
                                  {m}
                                </span>
                              ))}
                            </div>
                          )}
                          {e.image && (
                            <div style={{ marginTop: "8px" }}>
                              <img
                                src={e.image}
                                alt={e.food}
                                style={{ width: "84px", height: "84px", objectFit: "cover", borderRadius: "10px", border: "1px solid #fde68a" }}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </details>
                )}
              </div>
            ))}
          </div>
        )}
      </fieldset>

      {publishPopup && (
        <div
          className="diet-popup-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="diet-publish-success-title"
          onClick={() => setPublishPopup(null)}
        >
          <div className="diet-popup-card" onClick={(e) => e.stopPropagation()}>
            <div className="diet-popup-icon">
              <CheckCircle2 size={30} />
            </div>
            <h3 id="diet-publish-success-title">Successfully Sent!</h3>
            <p className="diet-popup-desc">
              <strong>Week {publishPopup.week}</strong> diet plan ({publishPopup.monday}) has been published and sent to:
            </p>
            <div className="diet-popup-recipients">
              {publishPopup.names.map((n, i) => (
                <span key={i} className="diet-popup-chip">
                  {n}
                </span>
              ))}
            </div>
            <button
              type="button"
              className="primary diet-popup-btn"
              onClick={() => setPublishPopup(null)}
            >
              Done
            </button>
          </div>
        </div>
      )}
      {error && (
        <div
          className="diet-popup-backdrop"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="diet-error-popup-title"
          onClick={() => setError("")}
        >
          <div className="diet-popup-card diet-popup-error" onClick={(e) => e.stopPropagation()}>
            <div className="diet-popup-icon error">
              <AlertCircle size={30} />
            </div>
            <h3 id="diet-error-popup-title">Notice</h3>
            <p className="diet-popup-desc">{error}</p>
            <button
              type="button"
              className="primary diet-popup-btn error"
              onClick={() => setError("")}
            >
              Got it
            </button>
          </div>
        </div>
      )}
      {excelPreview && (
        <div
          className="diet-popup-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={excelPreview.filename}
          onClick={() => setExcelPreview(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#ffffff",
              borderRadius: "16px",
              padding: "16px 20px",
              width: "calc(100vw - 24px)",
              height: "calc(100vh - 24px)",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              boxShadow: "0 28px 70px rgba(15, 23, 42, 0.35)",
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
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <FileSpreadsheet size={20} style={{ color: "#0d7261" }} />
                <div>
                  <div style={{ fontWeight: 800, fontSize: "16px", color: "#0f2a24" }}>
                    {excelPreview.filename.replace(/(\.xlsx)+$/i, ".xlsx")}
                  </div>
                  <div style={{ fontSize: "12px", color: "#64748b" }}>
                    Sheet: {excelPreview.sheetName} • {Math.max(0, excelPreview.rows.length - 1)} day rows
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                {!excelEditing ? (
                  <button
                    type="button"
                    onClick={() => setExcelEditing(true)}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "7px 14px",
                      borderRadius: "10px",
                      background: "#0d7261",
                      borderColor: "transparent",
                      color: "#ffffff",
                      fontWeight: 700,
                      fontSize: "12.5px",
                      cursor: "pointer",
                    }}
                  >
                    <Pencil size={14} />
                    <span>Edit</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        void run(async () => {
                          if (excelPreview.planId) {
                            await request(
                              `/plans/${encodeURIComponent(excelPreview.planId)}/source-rows`,
                              "PUT",
                              { rows: excelPreview.rows },
                            );
                            await refresh();
                            setMessage("Updated Excel sheet and client meals.");
                          } else {
                            const headers = excelPreview.rows[0] || [];
                            const dayCol = Math.max(
                              0,
                              headers.findIndex((h) => h.trim().toLowerCase() === "day"),
                            );
                            const nextItems: Item[] = [];
                            for (let r = 1; r < excelPreview.rows.length; r++) {
                              const row = excelPreview.rows[r];
                              const label = String(row[dayCol] || "").trim();
                              const dayIdx = days.findIndex(
                                (d) =>
                                  d.toLowerCase() === label.toLowerCase() ||
                                  d.slice(0, 3).toLowerCase() === label.toLowerCase(),
                              );
                              if (dayIdx < 0) continue;
                              for (let c = 0; c < headers.length; c++) {
                                if (c === dayCol) continue;
                                const source = String(row[c] || "").trim();
                                const meal = String(headers[c] || "").trim();
                                if (!source || !meal) continue;
                                const parts = /water/i.test(meal)
                                  ? [source]
                                  : source.split(/\s*\+\s*/).filter(Boolean);
                                parts.forEach((food) =>
                                  nextItems.push({
                                    id: crypto.randomUUID(),
                                    day: dayIdx,
                                    meal,
                                    food,
                                    planned: "",
                                    source,
                                  }),
                                );
                              }
                            }
                            dirty(nextItems);
                            setMessage("Updated Excel changes in editor.");
                          }
                          setExcelEditing(false);
                        })
                      }
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "7px 14px",
                        borderRadius: "10px",
                        background: "#059669",
                        borderColor: "transparent",
                        color: "#ffffff",
                        fontWeight: 700,
                        fontSize: "12.5px",
                        cursor: "pointer",
                      }}
                    >
                      <Save size={14} />
                      <span>Save Changes</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setExcelEditing(false)}
                      style={{
                        padding: "7px 12px",
                        borderRadius: "10px",
                        fontSize: "12.5px",
                        cursor: "pointer",
                      }}
                    >
                      Cancel
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (
                      !window.confirm(
                        excelPreview.planId
                          ? `Delete "${excelPreview.filename}" and remove this plan?`
                          : `Remove uploaded Excel "${excelPreview.filename}"?`,
                      )
                    ) {
                      return;
                    }
                    void run(async () => {
                      if (excelPreview.planId) {
                        await request(
                          `/plans/${encodeURIComponent(excelPreview.planId)}`,
                          "DELETE",
                        );
                        if (saved === excelPreview.planId) setSaved("");
                        if (editingPublishedId === excelPreview.planId) {
                          setEditingPublishedId("");
                        }
                        await refresh();
                        setMessage(`Deleted "${excelPreview.filename}".`);
                      } else {
                        setSourceFile(null);
                        setItems([]);
                        setReviewed(false);
                        setMessage(`Removed "${excelPreview.filename}".`);
                      }
                      setExcelEditing(false);
                      setExcelPreview(null);
                    });
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "7px 14px",
                    borderRadius: "10px",
                    background: "#fef2f2",
                    border: "1px solid #fecaca",
                    color: "#b91c1c",
                    fontWeight: 700,
                    fontSize: "12.5px",
                    cursor: "pointer",
                  }}
                >
                  <Trash2 size={14} />
                  <span>Delete</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (excelPreview.base64) {
                      const bytes = Uint8Array.from(atob(excelPreview.base64), (c) =>
                        c.charCodeAt(0),
                      );
                      const url = URL.createObjectURL(
                        new Blob([bytes], {
                          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                        }),
                      );
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = excelPreview.filename;
                      a.click();
                      URL.revokeObjectURL(url);
                    } else if (excelPreview.planId) {
                      void run(() =>
                        download(
                          `/plans/${encodeURIComponent(excelPreview.planId!)}/source.xlsx`,
                          excelPreview.filename,
                        ),
                      );
                    }
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "7px 14px",
                    borderRadius: "10px",
                    background: "#ecfdf5",
                    border: "1px solid #a7f3d0",
                    color: "#065f46",
                    fontWeight: 700,
                    fontSize: "12.5px",
                  }}
                >
                  <Download size={14} />
                  <span>Download .xlsx</span>
                </button>
                <button
                  type="button"
                  aria-label="Close Excel viewer"
                  onClick={() => {
                    setExcelEditing(false);
                    setExcelPreview(null);
                  }}
                  style={{
                    width: "34px",
                    height: "34px",
                    borderRadius: "999px",
                    border: "1px solid #e2e8f0",
                    background: "#f8fafc",
                    display: "grid",
                    placeItems: "center",
                    cursor: "pointer",
                  }}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div
              style={{
                overflow: "auto",
                border: "1px solid #cbd5e1",
                borderRadius: "12px",
                flex: 1,
              }}
            >
              {excelPreview.rows.length ? (
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: "12.5px",
                  }}
                >
                  <thead>
                    <tr>
                      {excelPreview.rows[0].map((head, idx) => (
                        <th
                          key={idx}
                          style={{
                            position: "sticky",
                            top: 0,
                            background: "#0d7261",
                            color: "#ffffff",
                            textAlign: "left",
                            padding: "9px 10px",
                            fontSize: "11.5px",
                            fontWeight: 700,
                            borderRight: "1px solid rgba(255,255,255,0.18)",
                            whiteSpace: "normal",
                            ...(idx === 0
                              ? { position: "sticky", left: 0, zIndex: 3, width: "105px" }
                              : {}),
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                            <span>{head || `Col ${idx + 1}`}</span>
                            {excelEditing && idx > 0 && excelPreview.rows[0].length > 2 && (
                              <button
                                type="button"
                                title={`Delete ${head} column`}
                                onClick={() =>
                                  setExcelPreview((prev) =>
                                    prev
                                      ? {
                                          ...prev,
                                          rows: prev.rows.map((r) =>
                                            r.filter((_, cI) => cI !== idx),
                                          ),
                                        }
                                      : null,
                                  )
                                }
                                style={{
                                  background: "rgba(255,255,255,0.16)",
                                  border: "none",
                                  color: "#fff",
                                  borderRadius: "6px",
                                  padding: "2px 5px",
                                  cursor: "pointer",
                                  display: "inline-flex",
                                }}
                              >
                                <X size={12} />
                              </button>
                            )}
                          </div>
                        </th>
                      ))}
                      {excelEditing && (
                        <th
                          style={{
                            position: "sticky",
                            top: 0,
                            background: "#0d7261",
                            color: "#ffffff",
                            padding: "10px 12px",
                            width: "54px",
                          }}
                        >
                          Row
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {excelPreview.rows.slice(1).map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        style={{
                          background: rIdx % 2 === 0 ? "#ffffff" : "#f8fafc",
                        }}
                      >
                        {excelPreview.rows[0].map((_, cIdx) => (
                          <td
                            key={cIdx}
                            style={{
                              padding: excelEditing && cIdx > 0 ? "6px 6px" : "8px 10px",
                              borderTop: "1px solid #e2e8f0",
                              borderRight: "1px solid #e2e8f0",
                              verticalAlign: "top",
                              minWidth: cIdx === 0 ? "95px" : "110px",
                              fontWeight: cIdx === 0 ? 700 : 400,
                              color: cIdx === 0 ? "#0f4c3a" : "#1e293b",
                              background:
                                cIdx === 0
                                  ? rIdx % 2 === 0
                                    ? "#ffffff"
                                    : "#f8fafc"
                                  : undefined,
                              ...(cIdx === 0 ? { position: "sticky", left: 0, zIndex: 1 } : {}),
                              whiteSpace: "pre-wrap",
                              overflowWrap: "anywhere",
                              fontSize: "12px",
                              lineHeight: 1.4,
                            }}
                          >
                            {excelEditing && cIdx > 0 ? (
                              <textarea
                                value={row[cIdx] || ""}
                                rows={3}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setExcelPreview((prev) => {
                                    if (!prev) return null;
                                    const nextRows = prev.rows.map((r, ri) =>
                                      ri === rIdx + 1
                                        ? r.map((cell, ci) =>
                                            ci === cIdx ? val : cell,
                                          )
                                        : r,
                                    );
                                    return { ...prev, rows: nextRows };
                                  });
                                }}
                                style={{
                                  width: "100%",
                                  minWidth: "160px",
                                  padding: "6px 8px",
                                  borderRadius: "8px",
                                  border: "1px solid #cbd5e1",
                                  fontSize: "12px",
                                  lineHeight: 1.4,
                                  resize: "vertical",
                                  fontFamily: "inherit",
                                }}
                              />
                            ) : (
                              row[cIdx] || "—"
                            )}
                          </td>
                        ))}
                        {excelEditing && (
                          <td
                            style={{
                              padding: "8px",
                              borderTop: "1px solid #e2e8f0",
                              textAlign: "center",
                              verticalAlign: "middle",
                            }}
                          >
                            {excelPreview.rows.length > 2 && (
                              <button
                                type="button"
                                title={`Delete ${row[0] || "day"} row`}
                                onClick={() =>
                                  setExcelPreview((prev) =>
                                    prev
                                      ? {
                                          ...prev,
                                          rows: prev.rows.filter(
                                            (_, ri) => ri !== rIdx + 1,
                                          ),
                                        }
                                      : null,
                                  )
                                }
                                style={{
                                  background: "#fef2f2",
                                  border: "1px solid #fecaca",
                                  color: "#b91c1c",
                                  borderRadius: "8px",
                                  padding: "6px",
                                  cursor: "pointer",
                                  display: "inline-flex",
                                }}
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div style={{ padding: "24px", textAlign: "center", color: "#64748b" }}>
                  No rows found in this Excel sheet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
