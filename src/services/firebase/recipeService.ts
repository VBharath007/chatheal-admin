import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  startAfter,
  updateDoc,
  where,
  type QueryConstraint,
} from "firebase/firestore";
import { apiBase } from "@/lib/api";
import type { RecipeRecord } from "@/modules/nutrition/nutritionTypes";
import { FIRESTORE_COLLECTIONS, getFirestoreDb } from "./firebaseConfig";

export interface RecipeSearchParams {
  searchQuery?: string;
  pageSize?: number;
  cursor?: string | null;
}

export interface RecipeSearchResult {
  items: RecipeRecord[];
  nextCursor: string | null;
  hasMore: boolean;
  source: "firestore" | "api";
}

const recipeCache = new Map<string, { data: RecipeRecord; ts: number }>();
const CACHE_TTL_MS = 5 * 60 * 1000;

export async function getRecipeById(recipeIdOrCode: string): Promise<RecipeRecord | null> {
  const key = String(recipeIdOrCode || "").trim();
  if (!key) return null;

  const cached = recipeCache.get(key);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }

  try {
    const db = await getFirestoreDb();
    if (db) {
      const snap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.RECIPES, key));
      if (snap.exists()) {
        const rec = { id: snap.id, ...snap.data() } as RecipeRecord;
        recipeCache.set(key, { data: rec, ts: Date.now() });
        return rec;
      }
      const indbId = key.startsWith("indb_") ? key : `indb_${key}`;
      if (indbId !== key) {
        const snap2 = await getDoc(doc(db, FIRESTORE_COLLECTIONS.RECIPES, indbId));
        if (snap2.exists()) {
          const rec = { id: snap2.id, ...snap2.data() } as RecipeRecord;
          recipeCache.set(key, { data: rec, ts: Date.now() });
          return rec;
        }
      }
    }
  } catch {
    // fallback to backend API
  }

  try {
    const res = await fetch(`${apiBase()}/nutrition/recipes/${encodeURIComponent(key)}`, {
      credentials: "include",
      headers: { "X-Portal": "admin" },
    });
    if (res.ok) {
      const rec = (await res.json()) as RecipeRecord;
      recipeCache.set(key, { data: rec, ts: Date.now() });
      return rec;
    }
  } catch {
    // ignore
  }
  return null;
}

export async function searchRecipes(params: RecipeSearchParams = {}): Promise<RecipeSearchResult> {
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 25));
  const cleanTokens = String(params.searchQuery || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  try {
    const db = await getFirestoreDb();
    if (db) {
      const colRef = collection(db, FIRESTORE_COLLECTIONS.RECIPES);
      const constraints: QueryConstraint[] = [];
      if (cleanTokens.length > 0) {
        constraints.push(where("searchTokens", "array-contains", cleanTokens[0]));
      } else {
        constraints.push(orderBy("recipeName"));
      }
      if (params.cursor && !cleanTokens.length) {
        const cursorSnap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.RECIPES, params.cursor));
        if (cursorSnap.exists()) constraints.push(startAfter(cursorSnap));
      }
      constraints.push(limit(pageSize + 1));
      const snap = await getDocs(query(colRef, ...constraints));
      if (!snap.empty || !cleanTokens.length) {
        const docs = snap.docs.slice(0, pageSize);
        let items = docs.map((d) => ({ id: d.id, ...d.data() }) as RecipeRecord);
        if (cleanTokens.length > 1) {
          items = items.filter((r) => {
            const hay = `${r.recipeName} ${r.recipeCode}`.toLowerCase();
            return cleanTokens.every((tk) => hay.includes(tk));
          });
        }
        const hasMore = snap.docs.length > pageSize;
        for (const r of items) {
          recipeCache.set(r.recipeId, { data: r, ts: Date.now() });
        }
        return {
          items,
          nextCursor: hasMore && docs.length ? docs[docs.length - 1].id : null,
          hasMore,
          source: "firestore",
        };
      }
    }
  } catch {
    // fallback to API
  }

  const qs = new URLSearchParams();
  if (params.searchQuery) qs.set("q", params.searchQuery);
  qs.set("limit", String(pageSize));
  if (params.cursor) qs.set("cursor", params.cursor);

  const res = await fetch(`${apiBase()}/nutrition/recipes?${qs.toString()}`, {
    credentials: "include",
    headers: { "X-Portal": "admin" },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch recipes (HTTP ${res.status})`);
  }
  const data = await res.json();
  const items: RecipeRecord[] = Array.isArray(data?.items) ? data.items : [];
  for (const r of items) {
    recipeCache.set(r.recipeId, { data: r, ts: Date.now() });
  }
  return {
    items,
    nextCursor: data?.nextCursor || null,
    hasMore: Boolean(data?.hasMore),
    source: "api",
  };
}

export async function saveRecipeRecord(recipe: RecipeRecord): Promise<RecipeRecord> {
  const now = new Date().toISOString();
  const payload: RecipeRecord = {
    ...recipe,
    id: recipe.recipeId,
    updatedAt: now,
    createdAt: recipe.createdAt || now,
  };

  try {
    const db = await getFirestoreDb();
    if (db) {
      const ref = doc(db, FIRESTORE_COLLECTIONS.RECIPES, payload.recipeId);
      const existing = await getDoc(ref);
      if (existing.exists()) {
        await updateDoc(ref, { ...payload } as Record<string, any>);
      } else {
        await setDoc(ref, payload);
      }
      recipeCache.set(payload.recipeId, { data: payload, ts: Date.now() });
      return payload;
    }
  } catch {
    // fallback to backend API
  }

  const res = await fetch(`${apiBase()}/nutrition/recipes`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json", "X-Portal": "admin" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Failed to save recipe");
  }
  const saved = (await res.json()) as RecipeRecord;
  recipeCache.set(saved.recipeId, { data: saved, ts: Date.now() });
  return saved;
}
