"use client";

import {
  useState,
  useEffect,
  useMemo } from "react";
import {
  Share2,
  Check,
  Copy,
  Clock,
  Utensils,
  Sun,
  Moon,
  Coffee,
  Zap,
  CheckCircle2,
  Trash2,
  Send,
  UserCheck,
  Flame,
  Calendar,
  AlertCircle,
  Layers,
  Users,
  Leaf,
  Minus,
  Search,
} from "lucide-react";
import { RecordData } from "@/lib/api";
import { resolveClientAvatar } from "@/lib/clientAvatar";
import { Modal, WhatsAppIcon } from "../ui";

export interface Prescription {
  id: string;
  recipeId: string;
  recipeTitle: string;
  recipeImage: string;
  recipeCalories?: number;
  recipeDuration?: number;
  recipeCategory?: string;
  clientId: string;
  clientName: string;
  clientEmail?: string;
  mealTarget: string;
  frequency: string;
  note: string;
  assignedAt: string;
}

export const PRESCRIPTIONS_STORAGE_KEY = "chatheal-client-prescriptions";

export function getStoredPrescriptions(): Prescription[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(PRESCRIPTIONS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function savePrescription(item: Prescription): Prescription[] {
  return savePrescriptions([item]);
}

export function savePrescriptions(items: Prescription[]): Prescription[] {
  const current = getStoredPrescriptions();
  const keys = new Set(items.map((item) => `${item.clientId}::${item.recipeId}`));
  const next = [
    ...items,
    ...current.filter((p) => !keys.has(`${p.clientId}::${p.recipeId}`)),
  ];
  try {
    localStorage.setItem(PRESCRIPTIONS_STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function removePrescription(id: string): Prescription[] {
  const current = getStoredPrescriptions();
  const next = current.filter((p) => p.id !== id);
  try {
    localStorage.setItem(PRESCRIPTIONS_STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

const mealOptions = [
  { key: "Breakfast", label: "Breakfast", icon: Coffee, desc: "08:00 AM" },
  { key: "Lunch", label: "Lunch", icon: Sun, desc: "01:00 PM" },
  { key: "Dinner", label: "Dinner", icon: Moon, desc: "08:00 PM" },
  { key: "Snack", label: "Mid-day Snack", icon: Utensils, desc: "04:30 PM" },
  { key: "Post-Workout", label: "Post-Workout", icon: Zap, desc: "06:00 PM" },
];

const frequencyOptions = [
  "Daily Routine",
  "3x per Week",
  "Alternative Days",
  "Weekend Reset",
  "Weekly Care Protocol",
];

export interface DietCategoryOption {
  id: string;
  name: string;
  member_count?: number;
}

interface ShareRecipeModalProps {
  recipe: RecordData;
  clients: RecordData[];
  categories?: DietCategoryOption[];
  onClose: () => void;
  onPrescribeSuccess?: (count: number, summaryLabel: string, recipeTitle: string) => void;
}

export default function ShareRecipeModal({
  recipe,
  clients,
  categories = [],
  onClose,
  onPrescribeSuccess,
}: ShareRecipeModalProps) {
  const [selectedClientIds, setSelectedClientIds] = useState<string[]>(() => {
    const firstCatName = String(
      categories[0]?.name || clients.find((c) => c.category_name)?.category_name || "",
    )
      .trim()
      .toLowerCase();
    if (firstCatName) {
      const catMemberIds = clients
        .filter((c) => String(c.category_name || "").trim().toLowerCase() === firstCatName)
        .map((c) => c.id);
      if (catMemberIds.length > 0) return catMemberIds;
    }
    return clients[0]?.id ? [clients[0].id] : [];
  });
  const [activeCategoryKeys, setActiveCategoryKeys] = useState<string[]>(() => {
    const firstCatName = String(
      categories[0]?.name || clients.find((c) => c.category_name)?.category_name || "",
    )
      .trim()
      .toLowerCase();
    if (firstCatName) {
      const hasMembers = clients.some(
        (c) => String(c.category_name || "").trim().toLowerCase() === firstCatName,
      );
      if (hasMembers) return [firstCatName];
    }
    return [];
  });
  const [memberSearch, setMemberSearch] = useState<string>("");
  const [selectedMeal, setSelectedMeal] = useState<string>(
    recipe.category === "Recipe"
      ? (recipe.title.toLowerCase().includes("breakfast") || recipe.title.toLowerCase().includes("oats"))
        ? "Breakfast"
        : "Lunch"
      : "Snack",
  );
  const [selectedFrequency, setSelectedFrequency] = useState<string>("Daily Routine");
  const [customNote, setCustomNote] = useState<string>("");
  const [messageText, setMessageText] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [prescribedSuccess, setPrescribedSuccess] = useState(false);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);

  // Load existing prescriptions on mount
  useEffect(() => {
    setPrescriptions(getStoredPrescriptions());
  }, []);

  const selectedClients = useMemo(() => {
    const idSet = new Set(selectedClientIds);
    return clients.filter((c) => idSet.has(c.id));
  }, [clients, selectedClientIds]);

  const primaryClient = selectedClients[0] || null;
  const recipientSummary = useMemo(() => {
    if (selectedClients.length === 0) return "No clients selected";
    if (selectedClients.length === 1) return selectedClients[0].name || "Client";
    if (selectedClients.length <= 3) {
      return selectedClients.map((c) => c.name).join(", ");
    }
    return `${selectedClients.slice(0, 2).map((c) => c.name).join(", ")} +${selectedClients.length - 2} more`;
  }, [selectedClients]);

  // Build category groups combining /diet/categories & client memberships
  const categoryGroups = useMemo(() => {
    const map = new Map<
      string,
      { key: string; id: string; name: string; memberIds: string[] }
    >();

    for (const cat of categories) {
      const key = String(cat.name || "").trim().toLowerCase();
      if (!key) continue;
      map.set(key, { key, id: cat.id, name: cat.name, memberIds: [] });
    }

    for (const c of clients) {
      const catName = String(c.category_name || "").trim() || "General Care";
      const key = catName.toLowerCase();
      const existing = map.get(key) || {
        key,
        id: String(c.category_id || key),
        name: catName,
        memberIds: [],
      };
      if (!existing.memberIds.includes(c.id)) {
        existing.memberIds.push(c.id);
      }
      map.set(key, existing);
    }

    return Array.from(map.values()).sort((a, b) => {
      if (b.memberIds.length !== a.memberIds.length) {
        return b.memberIds.length - a.memberIds.length;
      }
      return a.name.localeCompare(b.name);
    });
  }, [categories, clients]);

  const toggleCategory = (catKey: string, memberIds: string[]) => {
    if (memberIds.length === 0) return;
    const allIn = memberIds.every((id) => selectedClientIds.includes(id));
    if (allIn) {
      setActiveCategoryKeys((prev) => prev.filter((k) => k !== catKey));
      setSelectedClientIds((prev) => prev.filter((id) => !memberIds.includes(id)));
    } else {
      setActiveCategoryKeys((prev) => (prev.includes(catKey) ? prev : [...prev, catKey]));
      setSelectedClientIds((prev) => {
        const prevSet = new Set(prev);
        const next = [...prev];
        for (const id of memberIds) {
          if (!prevSet.has(id)) next.push(id);
        }
        return next;
      });
    }
  };

  const toggleClient = (clientId: string) => {
    setSelectedClientIds((prev) =>
      prev.includes(clientId)
        ? prev.filter((id) => id !== clientId)
        : [...prev, clientId],
    );
  };

  const visibleCategoryMembers = useMemo(() => {
    const activeSet = new Set(activeCategoryKeys);
    const selectedSet = new Set(selectedClientIds);
    const q = memberSearch.trim().toLowerCase();
    return clients
      .filter((c) => {
        const catKey = (String(c.category_name || "").trim() || "General Care").toLowerCase();
        return activeSet.has(catKey) || selectedSet.has(c.id);
      })
      .filter((c) => {
        if (!q) return true;
        return (
          String(c.name || "").toLowerCase().includes(q) ||
          String(c.category_name || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
  }, [clients, activeCategoryKeys, selectedClientIds, memberSearch]);

  // Existing prescriptions for this specific recipe
  const recipePrescriptions = useMemo(() => {
    return prescriptions.filter((p) => p.recipeId === recipe.id);
  }, [prescriptions, recipe.id]);

  const allCategoryMemberIds = useMemo(() => {
    const ids = new Set<string>();
    for (const cat of categoryGroups) {
      for (const id of cat.memberIds) ids.add(id);
    }
    return Array.from(ids);
  }, [categoryGroups]);

  const toggleAllCategories = () => {
    if (allCategoryMemberIds.length === 0) return;
    const allSelected = allCategoryMemberIds.every((id) =>
      selectedClientIds.includes(id),
    );
    if (allSelected) {
      setActiveCategoryKeys([]);
      setSelectedClientIds([]);
    } else {
      setActiveCategoryKeys(
        categoryGroups.filter((c) => c.memberIds.length > 0).map((c) => c.key),
      );
      setSelectedClientIds(allCategoryMemberIds);
    }
  };

  // Check if all currently selected clients already have this recipe prescribed
  const isAlreadyPrescribed = useMemo(() => {
    if (selectedClients.length === 0) return false;
    return selectedClients.every((c) =>
      prescriptions.some((p) => p.recipeId === recipe.id && p.clientId === c.id),
    );
  }, [prescriptions, recipe.id, selectedClients]);

  // Generate customized WhatsApp / share text
  useEffect(() => {
    const greetingName =
      selectedClients.length === 1
        ? (primaryClient?.name || "there").split(" ")[0]
        : "there";
    const calText = recipe.calories ? `• Calories: ~${recipe.calories} kcal / serving\n` : "";
    const durText = recipe.duration ? `• Preparation Time: ${recipe.duration} mins\n` : "";
    const catLabel =
      recipe.category === "Recipe"
        ? "Healthy Recipe"
        : recipe.category === "Movement"
          ? "Exercise Guide"
          : "Wellness Tip";

    const defaultClinicalNote = customNote.trim()
      ? customNote
      : recipe.category === "Recipe"
        ? `Suggested for your ${selectedMeal} meal. This recipe is balanced to keep your energy steady and support healthy blood sugar.`
        : `Suggested for your daily routine. Follow gently at your own pace to relax and feel better.`;

    const ingredientsExcerpt = recipe.ingredients
      ? `\n*What you'll need:*\n${recipe.ingredients
          .split("\n")
          .filter(Boolean)
          .slice(0, 4)
          .map((i: string) => `• ${i}`)
          .join("\n")}${recipe.ingredients.split("\n").filter(Boolean).length > 4 ? "\n• ...and more" : ""}\n`
      : "";

    const msg = `Hi ${greetingName}! 🌿

I have shared this resource for your Chat Heal care plan:

🥗 *${recipe.title}* (${catLabel})
• Best Time: *${selectedMeal}* (${selectedFrequency})
${calText}${durText}
*Coach Note:*
${defaultClinicalNote}
${ingredientsExcerpt}
✨ You can view all ingredients and step-by-step details inside your Chat Heal Client Portal.

Stay consistent and let me know how you feel! 💚
– Dietitian Sujitha C. | Chat Heal Wellness`;

    setMessageText(msg);
  }, [selectedClients.length, primaryClient, recipe, selectedMeal, selectedFrequency, customNote]);

  const handlePrescribe = () => {
    if (selectedClients.length === 0) return;
    const nowIso = new Date().toISOString();
    const items: Prescription[] = selectedClients.map((client, idx) => ({
      id: "rx-" + Date.now() + "-" + idx + "-" + Math.random().toString(36).substring(2, 6),
      recipeId: recipe.id,
      recipeTitle: recipe.title,
      recipeImage: recipe.image || "/images/hero.jpg",
      recipeCalories: recipe.calories,
      recipeDuration: recipe.duration,
      recipeCategory: recipe.category,
      clientId: client.id,
      clientName: client.name,
      clientEmail: client.email,
      mealTarget: selectedMeal,
      frequency: selectedFrequency,
      note: customNote || "Prescribed by Dietitian Sujitha for " + selectedMeal,
      assignedAt: nowIso,
    }));

    const updated = savePrescriptions(items);
    setPrescriptions(updated);
    setPrescribedSuccess(true);
    setTimeout(() => setPrescribedSuccess(false), 3500);

    if (onPrescribeSuccess) {
      onPrescribeSuccess(selectedClients.length, recipientSummary, recipe.title);
    }
  };

  const handleWhatsAppSend = () => {
    if (selectedClients.length === 0) return;
    // Auto-record prescription for all selected clients when sharing
    handlePrescribe();

    const url = `https://wa.me/?text=${encodeURIComponent(messageText)}`;
    window.open(url, "_blank");
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(messageText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRemovePrescription = (id: string) => {
    const updated = removePrescription(id);
    setPrescriptions(updated);
  };

  return (
    <Modal
      eyebrow="CLINICAL NUTRITION PRESCRIPTION"
      title={`Prescribe "${recipe.title}"`}
      close={onClose}
      maxWidth={740}
      className="lux-share-recipe-modal"
    >
      <div className="lux-share-modal-container">
        {/* Recipe Summary Bar */}
        <div className="lux-share-recipe-banner">
          <div className="lux-share-recipe-thumb-wrap">
            <img
              src={recipe.image || "/images/hero.jpg"}
              alt={recipe.title}
              className="lux-share-recipe-thumb"
            />
            <span className="lux-share-recipe-tag">
              {recipe.category || "Recipe"}
            </span>
          </div>

          <div className="lux-share-recipe-meta">
            <div className="lux-share-recipe-badges">
              {recipe.duration && (
                <span className="lux-share-pill-badge">
                  <Clock size={11} />
                  <span>{recipe.duration} mins</span>
                </span>
              )}
              {recipe.calories ? (
                <span className="lux-share-pill-badge emerald">
                  <Flame size={11} />
                  <span>{recipe.calories} kcal / serving</span>
                </span>
              ) : (
                <span className="lux-share-pill-badge blue">
                  <Leaf size={11} />
                  <span>Mind &amp; Body Ritual</span>
                </span>
              )}
            </div>

            <h3 className="lux-share-recipe-title">{recipe.title}</h3>
            <p className="lux-share-recipe-desc">{recipe.description}</p>
          </div>
        </div>

        {/* Step 1: Select Care Category (Multi-Category Bulk Select) */}
        <div className="lux-share-section">
          <div className="lux-share-section-header">
            <span className="lux-step-num">1</span>
            <div style={{ flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
                <h4 className="lux-share-section-title">Select Care Category</h4>
                <div className="lux-client-selection-toolbar">
                  <span className="lux-selected-count-badge">
                    <Users size={12} />
                    <span>
                      {selectedClients.length} {selectedClients.length === 1 ? "member" : "members"} selected
                    </span>
                  </span>
                  {allCategoryMemberIds.length > 0 && (
                    <button
                      type="button"
                      className="lux-select-toggle-btn"
                      onClick={toggleAllCategories}
                    >
                      {allCategoryMemberIds.every((id) =>
                        selectedClientIds.includes(id),
                      )
                        ? "Deselect All"
                        : "Select All"}
                    </button>
                  )}
                  {(selectedClientIds.length > 0 || activeCategoryKeys.length > 0) && (
                    <button
                      type="button"
                      className="lux-select-toggle-btn muted"
                      onClick={() => {
                        setActiveCategoryKeys([]);
                        setSelectedClientIds([]);
                        setMemberSearch("");
                      }}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
              <p className="lux-share-section-caption">
                Pick one or more categories — every member in the selected categories will receive this prescription
              </p>
            </div>
          </div>

          {/* Category Quick-Select Pills */}
          {categoryGroups.length > 0 ? (
            <div className="lux-category-select-wrap" style={{ marginBottom: 0 }}>
              <div className="lux-category-select-label">
                <Layers size={13} />
                <span>Select One or More Categories:</span>
              </div>
              <div className="lux-category-pills-grid">
                {categoryGroups.map((cat) => {
                  const hasMembers = cat.memberIds.length > 0;
                  const selectedInCat = cat.memberIds.filter((id) =>
                    selectedClientIds.includes(id),
                  ).length;
                  const allSelected =
                    hasMembers && selectedInCat === cat.memberIds.length;
                  const partialSelected =
                    hasMembers && selectedInCat > 0 && selectedInCat < cat.memberIds.length;
                  return (
                    <button
                      key={cat.id || cat.name}
                      type="button"
                      disabled={!hasMembers}
                      className={`lux-category-pill ${allSelected ? "active" : partialSelected ? "partial" : ""}`}
                      onClick={() => toggleCategory(cat.key, cat.memberIds)}
                      title={
                        hasMembers
                          ? `${allSelected ? "Deselect" : "Select"} all ${cat.memberIds.length} member${cat.memberIds.length > 1 ? "s" : ""} in ${cat.name}`
                          : `No enrolled members in ${cat.name}`
                      }
                    >
                      <span className="lux-cat-pill-check">
                        {allSelected && <Check size={11} strokeWidth={3} />}
                        {partialSelected && <Minus size={11} strokeWidth={3} />}
                      </span>
                      <span className="lux-cat-pill-name">{cat.name}</span>
                      <span className="lux-cat-pill-count">
                        {partialSelected
                          ? `${selectedInCat}/${cat.memberIds.length}`
                          : cat.memberIds.length}
                      </span>
                    </button>
                  );
                })}
              </div>

              {(activeCategoryKeys.length > 0 || selectedClients.length > 0) && (
                <div className="lux-member-exclude-box">
                  <div className="lux-member-exclude-header">
                    <div>
                      <span className="lux-member-exclude-title">
                        Patients in selected categories ({selectedClients.length} selected)
                      </span>
                      <span className="lux-member-exclude-hint">
                        Click any patient to exclude or re-include
                      </span>
                    </div>
                    {visibleCategoryMembers.length > 5 && (
                      <div className="lux-member-search-wrap">
                        <Search size={12} />
                        <input
                          type="text"
                          value={memberSearch}
                          onChange={(e) => setMemberSearch(e.target.value)}
                          placeholder="Filter patient..."
                          aria-label="Filter patients in selected categories"
                        />
                      </div>
                    )}
                  </div>

                  {visibleCategoryMembers.length > 0 ? (
                    <div className="lux-member-exclude-grid">
                      {visibleCategoryMembers.map((client) => {
                        const isIncluded = selectedClientIds.includes(client.id);
                        const avatarUrl = resolveClientAvatar({
                          id: client.id,
                          name: client.name,
                          gender: client.gender,
                        });
                        const initial = (client.name || "C").slice(0, 1).toUpperCase();
                        return (
                          <button
                            key={client.id}
                            type="button"
                            onClick={() => toggleClient(client.id)}
                            className={`lux-member-exclude-chip ${isIncluded ? "included" : "excluded"}`}
                            title={
                              isIncluded
                                ? `Click to exclude ${client.name}`
                                : `Click to re-include ${client.name}`
                            }
                          >
                            <span className="lux-member-chip-check">
                              {isIncluded && <Check size={10} strokeWidth={3} />}
                            </span>
                            {avatarUrl ? (
                              <img
                                src={avatarUrl}
                                alt={client.name}
                                className="lux-member-chip-avatar"
                              />
                            ) : (
                              <span className="lux-member-chip-initial">{initial}</span>
                            )}
                            <span className="lux-member-chip-text">
                              <span className="lux-member-chip-name">{client.name}</span>
                              {activeCategoryKeys.length > 1 && client.category_name && (
                                <span className="lux-member-chip-cat">
                                  {client.category_name}
                                </span>
                              )}
                            </span>
                            {!isIncluded && (
                              <span className="lux-member-excluded-tag">Excluded</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="lux-share-section-caption" style={{ marginTop: "6px" }}>
                      {memberSearch.trim()
                        ? `No patients matching "${memberSearch.trim()}"`
                        : "No patients in the selected categories."}
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <p className="lux-share-section-caption" style={{ marginTop: "6px" }}>
              No client categories available yet.
            </p>
          )}
        </div>

        {/* Step 2: Meal Target & Schedule */}
        <div className="lux-share-section">
          <div className="lux-share-section-header">
            <span className="lux-step-num">2</span>
            <div>
              <h4 className="lux-share-section-title">Prescription Schedule &amp; Meal Slot</h4>
              <p className="lux-share-section-caption">
                Specify when and how often {selectedClients.length === 1 ? primaryClient?.name : `${selectedClients.length || "selected"} clients`} should include this
              </p>
            </div>
          </div>

          <div className="lux-meal-pills-row">
            {mealOptions.map((opt) => {
              const Icon = opt.icon;
              const isSelected = selectedMeal === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  className={`lux-meal-pill-btn ${isSelected ? "active" : ""}`}
                  onClick={() => setSelectedMeal(opt.key)}
                >
                  <Icon size={14} />
                  <span>{opt.label}</span>
                  <small className="lux-meal-time">{opt.desc}</small>
                </button>
              );
            })}
          </div>

          <div className="lux-frequency-row">
            <label className="lux-freq-label">
              <Calendar size={13} />
              <span>Routine Frequency:</span>
            </label>
            <div className="lux-freq-chips">
              {frequencyOptions.map((freq) => (
                <button
                  key={freq}
                  type="button"
                  className={`lux-freq-chip ${selectedFrequency === freq ? "active" : ""}`}
                  onClick={() => setSelectedFrequency(freq)}
                >
                  {freq}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Step 3: Personalized Advice & Message Preview */}
        <div className="lux-share-section">
          <div className="lux-share-section-header">
            <span className="lux-step-num">3</span>
            <div>
              <h4 className="lux-share-section-title">Personalized Dietary Guidance</h4>
              <p className="lux-share-section-caption">
                Customize clinician notes sent directly to {recipientSummary}
              </p>
            </div>
          </div>

          <div className="lux-note-input-wrap">
            <textarea
              className="lux-share-textarea"
              rows={3}
              placeholder={`Add specific advice for ${selectedClients.length === 1 ? primaryClient?.name : "selected clients"} (e.g. "Take with 2 glasses of water. Avoid adding table salt.")`}
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
            />
          </div>

          {/* Full Message Preview Accordion */}
          <div className="lux-message-preview-card">
            <div className="lux-message-preview-header">
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <Send size={13} style={{ color: "var(--primary)" }} />
                <span className="lux-preview-title">
                  WhatsApp &amp; Portal Notification Preview
                </span>
              </div>
              <span className="lux-preview-recipient">
                To: {recipientSummary}
              </span>
            </div>
            <pre className="lux-message-pre">{messageText}</pre>
          </div>
        </div>

        {/* Success Banner */}
        {prescribedSuccess && (
          <div className="lux-prescribe-success-banner">
            <CheckCircle2 size={18} />
            <div>
              <strong>Prescription Assigned Successfully!</strong>
              <p>
                &ldquo;{recipe.title}&rdquo; is now added to{" "}
                <strong>{recipientSummary}</strong>
                {selectedClients.length === 1 ? "'s personalized client portal." : "' personalized client portals."}
              </p>
            </div>
          </div>
        )}

        {/* Existing Prescriptions History for this Recipe */}
        {recipePrescriptions.length > 0 && (
          <div className="lux-rx-history-card">
            <div className="lux-rx-history-header">
              <UserCheck size={14} style={{ color: "var(--text-059669)" }} />
              <span>
                Prescribed to <strong>{recipePrescriptions.length}</strong> client{recipePrescriptions.length > 1 ? "s" : ""}:
              </span>
            </div>
            <div className="lux-rx-history-list">
              {recipePrescriptions.map((rx) => (
                <div key={rx.id} className="lux-rx-history-item">
                  <div className="lux-rx-item-client">
                    <img
                      src={resolveClientAvatar({
                        id: rx.clientId,
                        name: rx.clientName,
                        clients,
                      })}
                      alt={rx.clientName}
                      className="lux-rx-client-avatar"
                    />
                    <div>
                      <strong>{rx.clientName}</strong>
                      <small>
                        {rx.mealTarget} • {rx.frequency}
                      </small>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="lux-rx-delete-btn"
                    title="Remove prescription"
                    onClick={() => handleRemovePrescription(rx.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Bottom Actions Bar */}
        <div className="lux-share-actions-footer">
          <div className="lux-footer-left">
            <button
              type="button"
              className="btn secondary lux-copy-text-btn"
              onClick={handleCopy}
            >
              {copied ? (
                <>
                  <Check size={14} style={{ color: "var(--text-059669)" }} />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy size={14} />
                  <span>Copy Message</span>
                </>
              )}
            </button>
          </div>

          <div className="lux-footer-right">
            <button
              type="button"
              className="btn secondary"
              onClick={onClose}
            >
              Cancel
            </button>

            <button
              type="button"
              className="lux-btn-assign-portal"
              disabled={selectedClients.length === 0}
              onClick={handlePrescribe}
            >
              <CheckCircle2 size={15} />
              <span>
                {selectedClients.length === 0
                  ? "Select Client(s) First"
                  : isAlreadyPrescribed
                    ? `Update Prescription${selectedClients.length > 1 ? ` (${selectedClients.length})` : ""}`
                    : `Prescribe to ${selectedClients.length > 1 ? `${selectedClients.length} Clients` : "Portal"}`}
              </span>
            </button>

            <button
              type="button"
              className="lux-whatsapp-btn"
              disabled={selectedClients.length === 0}
              onClick={handleWhatsAppSend}
              title={`Send directly to ${recipientSummary} on WhatsApp`}
            >
              <WhatsAppIcon size={18} fullColor={false} />
              <span>Send via WhatsApp</span>
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
