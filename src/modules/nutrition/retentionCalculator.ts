import { INDB_NUTRIENT_KEYS } from "./nutritionConstants";
import type { NutrientFactorRecord, NutrientKey, NutrientMap } from "./nutritionTypes";

export interface RetentionResult {
  nutrients: NutrientMap;
  retentionApplied: boolean;
  appliedNutrients: NutrientKey[];
  retentionCode: string | null;
  cookingMethod: string | null;
  warnings: string[];
}

/**
 * Apply USDA Nutrient Retention Factors (Release 6) following INDB.do methodology:
 * - Only micronutrients with scientifically supported retention factors in USDA_nrf.xlsx are adjusted.
 * - Macronutrients (energy, carbs, protein, fat, fibre, sugars, fatty acids) remain unscaled (factor = 1).
 * - Missing nutrient values (null) remain null (unknown) and are never converted to 0.
 * - Prevents double-application if `alreadyApplied` is true.
 */
export function applyRetentionFactors(
  rawNutrients: NutrientMap,
  factorRecord: NutrientFactorRecord | null | undefined,
  options: { alreadyApplied?: boolean; cookingMethodOverride?: string | null } = {},
): RetentionResult {
  const warnings: string[] = [];

  if (options.alreadyApplied) {
    warnings.push("Retention factor already applied; skipped duplicate multiplication.");
    return {
      nutrients: { ...rawNutrients },
      retentionApplied: true,
      appliedNutrients: [],
      retentionCode: factorRecord?.retentionCode ?? null,
      cookingMethod: options.cookingMethodOverride ?? factorRecord?.cookingMethod ?? null,
      warnings,
    };
  }

  if (!factorRecord || !factorRecord.retentionFactors) {
    return {
      nutrients: { ...rawNutrients },
      retentionApplied: false,
      appliedNutrients: [],
      retentionCode: null,
      cookingMethod: options.cookingMethodOverride ?? null,
      warnings: ["No USDA retention factor record matched; raw nutrient values preserved."],
    };
  }

  const retained = { ...rawNutrients };
  const appliedNutrients: NutrientKey[] = [];

  for (const key of INDB_NUTRIENT_KEYS) {
    const val = rawNutrients[key];
    if (val === null || val === undefined) {
      retained[key] = null;
      continue;
    }
    const factor = factorRecord.retentionFactors[key];
    if (factor === undefined || factor === null) {
      continue;
    }
    if (!Number.isFinite(factor) || factor < 0) {
      warnings.push(`Invalid retention factor (${factor}) for ${key}; raw value preserved.`);
      continue;
    }
    // Keep full intermediate precision; rounding happens only on display.
    retained[key] = val * factor;
    appliedNutrients.push(key);
  }

  return {
    nutrients: retained,
    retentionApplied: appliedNutrients.length > 0,
    appliedNutrients,
    retentionCode: factorRecord.retentionCode,
    cookingMethod: options.cookingMethodOverride ?? factorRecord.cookingMethod ?? null,
    warnings,
  };
}
