import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  where,
  type QueryConstraint,
} from "firebase/firestore";
import { apiBase } from "@/lib/api";
import {
  INDB_FOOD_SYNONYMS,
  INDB_NUTRIENT_UNITS,
  createEmptyNutrientMap,
} from "@/modules/nutrition/nutritionConstants";
import type { FoodRecord } from "@/modules/nutrition/nutritionTypes";
import { FIRESTORE_COLLECTIONS, getFirestoreDb } from "./firebaseConfig";

export interface FoodSearchParams {
  searchQuery?: string;
  category?: string;
  pageSize?: number;
  cursor?: string | null;
}

export interface FoodSearchResult {
  items: FoodRecord[];
  nextCursor: string | null;
  hasMore: boolean;
  source: "firestore" | "api";
}

const foodCache = new Map<string, { data: FoodRecord; ts: number }>();
const listCache = new Map<string, { data: FoodSearchResult; ts: number }>();
const CACHE_TTL_MS = 5 * 60 * 1000;

export function normalizeFoodRecord(raw: any): FoodRecord {
  const nutrients = createEmptyNutrientMap();
  if (raw?.nutrients && typeof raw.nutrients === "object") {
    for (const key of Object.keys(nutrients) as Array<keyof typeof nutrients>) {
      const val = raw.nutrients[key];
      nutrients[key] =
        val === null || val === undefined || !Number.isFinite(Number(val))
          ? null
          : Number(val);
    }
  } else {
    nutrients.energy_kcal =
      raw?.calories != null && Number.isFinite(Number(raw.calories))
        ? Number(raw.calories)
        : null;
    nutrients.protein_g =
      raw?.protein != null && Number.isFinite(Number(raw.protein))
        ? Number(raw.protein)
        : null;
    nutrients.carb_g =
      raw?.carbs != null && Number.isFinite(Number(raw.carbs))
        ? Number(raw.carbs)
        : null;
    nutrients.fat_g =
      raw?.fat != null && Number.isFinite(Number(raw.fat))
        ? Number(raw.fat)
        : null;
    nutrients.fibre_g =
      raw?.fiber != null && Number.isFinite(Number(raw.fiber))
        ? Number(raw.fiber)
        : null;
  }

  return {
    id: String(raw?.id || raw?.foodId || ""),
    foodId: String(raw?.foodId || raw?.id || ""),
    foodCode: String(raw?.foodCode || raw?.id || ""),
    originalFoodCode: raw?.originalFoodCode || undefined,
    foodName: String(raw?.foodName || raw?.name || "Unnamed food"),
    name: String(raw?.name || raw?.foodName || "Unnamed food"),
    category: String(raw?.category || "Uncategorized"),
    subCategory: raw?.subCategory ?? null,
    scientificName: raw?.scientificName ?? null,
    referenceBasis: raw?.referenceBasis || "per 100g",
    nutrients,
    nutrientUnits: raw?.nutrientUnits || INDB_NUTRIENT_UNITS,
    nutrientQualifiers: raw?.nutrientQualifiers || undefined,
    retentionFactorCode: raw?.retentionFactorCode ?? null,
    calories: nutrients.energy_kcal,
    protein: nutrients.protein_g,
    carbs: nutrients.carb_g,
    fat: nutrients.fat_g,
    fiber: nutrients.fibre_g,
    searchTokens: Array.isArray(raw?.searchTokens) ? raw.searchTokens : undefined,
    source: raw?.source || { dataset: "INDB", primary: "Unknown" },
    createdAt: raw?.createdAt,
    updatedAt: raw?.updatedAt,
  };
}

function expandFoodQuery(rawQuery: string): string {
  const lower = rawQuery.trim().toLowerCase();
  if (!lower) return "";
  for (const [alias, canonical] of Object.entries(INDB_FOOD_SYNONYMS)) {
    if (lower === alias || lower.includes(alias)) {
      return canonical;
    }
  }
  return rawQuery.trim();
}

async function fetchFoodsFromApi(params: FoodSearchParams): Promise<FoodSearchResult> {
  const qs = new URLSearchParams();
  if (params.searchQuery) qs.set("q", params.searchQuery);
  if (params.category && params.category !== "All") qs.set("category", params.category);
  if (params.pageSize) qs.set("limit", String(params.pageSize));
  if (params.cursor) qs.set("cursor", params.cursor);

  const res = await fetch(`${apiBase()}/nutrition/foods?${qs.toString()}`, {
    credentials: "include",
    headers: { "X-Portal": "admin" },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch foods (HTTP ${res.status})`);
  }
  const data = await res.json();
  const items = (Array.isArray(data?.items) ? data.items : []).map(normalizeFoodRecord);
  for (const item of items) {
    foodCache.set(item.foodId, { data: item, ts: Date.now() });
    if (item.foodCode) foodCache.set(item.foodCode, { data: item, ts: Date.now() });
  }
  return {
    items,
    nextCursor: data?.nextCursor || null,
    hasMore: Boolean(data?.hasMore),
    source: "api",
  };
}

export async function getFoodById(foodIdOrCode: string): Promise<FoodRecord | null> {
  const key = String(foodIdOrCode || "").trim();
  if (!key) return null;

  const cached = foodCache.get(key);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }

  try {
    const db = await getFirestoreDb();
    if (db) {
      const candidateId = key.startsWith("indb_") ? key : `indb_${key}`;
      const snap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.FOODS, key));
      if (snap.exists()) {
        const record = normalizeFoodRecord({ id: snap.id, ...snap.data() });
        foodCache.set(key, { data: record, ts: Date.now() });
        return record;
      }
      if (candidateId !== key) {
        const snapIndb = await getDoc(doc(db, FIRESTORE_COLLECTIONS.FOODS, candidateId));
        if (snapIndb.exists()) {
          const record = normalizeFoodRecord({ id: snapIndb.id, ...snapIndb.data() });
          foodCache.set(key, { data: record, ts: Date.now() });
          return record;
        }
      }
      const codeSnap = await getDocs(
        query(
          collection(db, FIRESTORE_COLLECTIONS.FOODS),
          where("foodCode", "==", key.toUpperCase()),
          limit(1),
        ),
      );
      if (!codeSnap.empty) {
        const d = codeSnap.docs[0];
        const record = normalizeFoodRecord({ id: d.id, ...d.data() });
        foodCache.set(key, { data: record, ts: Date.now() });
        return record;
      }
    }
  } catch {
    // Fallback cleanly to backend API when Firestore client rules deny unauthenticated reads
  }

  try {
    const res = await fetch(`${apiBase()}/nutrition/foods/${encodeURIComponent(key)}`, {
      credentials: "include",
      headers: { "X-Portal": "admin" },
    });
    if (res.ok) {
      const raw = await res.json();
      const record = normalizeFoodRecord(raw);
      foodCache.set(key, { data: record, ts: Date.now() });
      return record;
    }
  } catch {
    // ignore network failure
  }
  return null;
}

export async function searchFoods(params: FoodSearchParams = {}): Promise<FoodSearchResult> {
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 25));
  const cacheKey = JSON.stringify({ ...params, pageSize });
  const cached = listCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }

  const expandedQuery = expandFoodQuery(params.searchQuery || "");
  const cleanTokens = expandedQuery
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  try {
    const db = await getFirestoreDb();
    if (db) {
      const colRef = collection(db, FIRESTORE_COLLECTIONS.FOODS);
      const constraints: QueryConstraint[] = [];

      if (params.category && params.category !== "All") {
        constraints.push(where("category", "==", params.category));
      }

      // Exact food code lookup
      if (/^[A-Za-z]\d{3}$/.test(expandedQuery.trim())) {
        constraints.push(where("foodCode", "==", expandedQuery.trim().toUpperCase()));
      } else if (cleanTokens.length > 0) {
        constraints.push(where("searchTokens", "array-contains", cleanTokens[0]));
      } else {
        constraints.push(orderBy("foodName"));
      }

      if (params.cursor && !cleanTokens.length) {
        const cursorSnap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.FOODS, params.cursor));
        if (cursorSnap.exists()) {
          constraints.push(startAfter(cursorSnap));
        }
      }

      constraints.push(limit(pageSize + 1));
      const snap = await getDocs(query(colRef, ...constraints));
      if (!snap.empty || !cleanTokens.length) {
        const docs = snap.docs.slice(0, pageSize);
        let items = docs.map((d) => normalizeFoodRecord({ id: d.id, ...d.data() }));
        if (cleanTokens.length > 1) {
          items = items.filter((item) => {
            const hay = `${item.foodName} ${item.foodCode} ${item.category}`.toLowerCase();
            return cleanTokens.every((tk) => hay.includes(tk));
          });
        }
        const hasMore = snap.docs.length > pageSize;
        const result: FoodSearchResult = {
          items,
          nextCursor: hasMore && docs.length ? docs[docs.length - 1].id : null,
          hasMore,
          source: "firestore",
        };
        for (const item of items) {
          foodCache.set(item.foodId, { data: item, ts: Date.now() });
        }
        listCache.set(cacheKey, { data: result, ts: Date.now() });
        return result;
      }
    }
  } catch {
    // Fallback to backend API
  }

  const apiRes = await fetchFoodsFromApi({ ...params, searchQuery: expandedQuery, pageSize });
  listCache.set(cacheKey, { data: apiRes, ts: Date.now() });
  return apiRes;
}

export async function getFoodCategories(): Promise<string[]> {
  try {
    const res = await fetch(`${apiBase()}/nutrition/categories`, {
      credentials: "include",
      headers: { "X-Portal": "admin" },
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.categories)) return data.categories;
    }
  } catch {
    // ignore
  }
  return [
    "Cereals and millets",
    "Grain legumes",
    "Green leafy vegetables",
    "Other vegetables",
    "Fruits",
    "Roots and tubers",
    "Condiments and spices",
    "Nuts and oil seeds",
    "Sugars",
    "Milk and milk products",
    "Egg and egg products",
    "Poultry",
    "Animal meat",
    "Marine fish",
    "Oil and oil products",
  ];
}

export function clearFoodServiceCache(): void {
  foodCache.clear();
  listCache.clear();
}
