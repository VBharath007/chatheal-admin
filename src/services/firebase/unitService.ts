import { collection, getDocs } from "firebase/firestore";
import { apiBase } from "@/lib/api";
import type { NutrientFactorRecord, UnitRecord } from "@/modules/nutrition/nutritionTypes";
import { FIRESTORE_COLLECTIONS, getFirestoreDb } from "./firebaseConfig";

let cachedUnits: UnitRecord[] | null = null;
let cachedUnitsAt = 0;

let cachedFactors: NutrientFactorRecord[] | null = null;
let cachedFactorsAt = 0;

const TTL_MS = 10 * 60 * 1000;

export async function getAllUnits(): Promise<UnitRecord[]> {
  if (cachedUnits && Date.now() - cachedUnitsAt < TTL_MS) {
    return cachedUnits;
  }

  try {
    const db = await getFirestoreDb();
    if (db) {
      const snap = await getDocs(collection(db, FIRESTORE_COLLECTIONS.UNITS));
      if (!snap.empty) {
        cachedUnits = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as UnitRecord);
        cachedUnitsAt = Date.now();
        return cachedUnits;
      }
    }
  } catch {
    // fallback to API
  }

  try {
    const res = await fetch(`${apiBase()}/nutrition/units`, {
      credentials: "include",
      headers: { "X-Portal": "admin" },
    });
    if (res.ok) {
      const data = await res.json();
      const items: UnitRecord[] = Array.isArray(data?.items) ? data.items : [];
      cachedUnits = items;
      cachedUnitsAt = Date.now();
      return items;
    }
  } catch {
    // ignore
  }
  return [];
}

export async function getAllRetentionFactors(): Promise<NutrientFactorRecord[]> {
  if (cachedFactors && Date.now() - cachedFactorsAt < TTL_MS) {
    return cachedFactors;
  }

  try {
    const db = await getFirestoreDb();
    if (db) {
      const snap = await getDocs(
        collection(db, FIRESTORE_COLLECTIONS.NUTRIENT_FACTORS),
      );
      if (!snap.empty) {
        cachedFactors = snap.docs.map(
          (d) => ({ id: d.id, ...d.data() }) as NutrientFactorRecord,
        );
        cachedFactorsAt = Date.now();
        return cachedFactors;
      }
    }
  } catch {
    // fallback to API
  }

  try {
    const res = await fetch(`${apiBase()}/nutrition/retention-factors`, {
      credentials: "include",
      headers: { "X-Portal": "admin" },
    });
    if (res.ok) {
      const data = await res.json();
      const items: NutrientFactorRecord[] = Array.isArray(data?.items) ? data.items : [];
      cachedFactors = items;
      cachedFactorsAt = Date.now();
      return items;
    }
  } catch {
    // ignore
  }
  return [];
}

export async function getRetentionFactorByCode(
  code: string | null | undefined,
): Promise<NutrientFactorRecord | null> {
  if (!code) return null;
  const factors = await getAllRetentionFactors();
  const normalized = String(code).trim();
  return factors.find((f) => f.retentionCode === normalized) || null;
}
