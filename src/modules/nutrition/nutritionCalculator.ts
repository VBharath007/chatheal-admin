import {
  DISPLAY_PRECISION_BY_UNIT,
  INDB_NUTRIENT_KEYS,
  INDB_NUTRIENT_UNITS,
  createEmptyNutrientMap,
} from "./nutritionConstants";
import type {
  FoodRecord,
  NutrientFactorRecord,
  NutrientKey,
  NutrientMap,
  NutritionCalculationResult,
  UnitRecord,
} from "./nutritionTypes";
import { applyRetentionFactors } from "./retentionCalculator";
import { convertToGrams } from "./unitConverter";

export interface SingleFoodOptions {
  retentionFactor?: NutrientFactorRecord | null;
  applyRetention?: boolean;
  alreadyRetentionApplied?: boolean;
  cookingMethod?: string | null;
}

/**
 * Round a single nutrient value only for final UI presentation.
 * Preserves null as null.
 */
export function roundNutrientForDisplay(
  value: number | null | undefined,
  unit: string,
): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  const decimals = DISPLAY_PRECISION_BY_UNIT[unit] ?? 2;
  const scale = 10 ** decimals;
  return Math.round(value * scale) / scale;
}

/**
 * Round an entire NutrientMap for display without mutating intermediate data.
 */
export function roundNutrientsForDisplay(nutrients: NutrientMap): NutrientMap {
  const out = createEmptyNutrientMap();
  for (const key of INDB_NUTRIENT_KEYS) {
    out[key] = roundNutrientForDisplay(nutrients[key], INDB_NUTRIENT_UNITS[key]);
  }
  return out;
}

/**
 * Single Food Nutrition Calculation:
 * Nutrient Amount = (Nutrient per 100g * Selected Weight in grams) / 100
 * Missing nutrient values stay null (unknown) and are tracked in `unknownNutrients`.
 */
export function calculateSingleFoodNutrition(
  food: FoodRecord,
  weightGrams: number,
  options: SingleFoodOptions = {},
): NutritionCalculationResult {
  const warnings: string[] = [];

  if (!food || !food.nutrients) {
    throw new Error("Invalid food record provided for nutrition calculation.");
  }
  if (!Number.isFinite(weightGrams) || weightGrams <= 0) {
    throw new Error("Selected food weight in grams must be a positive number.");
  }

  const rawNutrients = createEmptyNutrientMap();
  const unknownNutrients: NutrientKey[] = [];

  for (const key of INDB_NUTRIENT_KEYS) {
    const per100 = food.nutrients[key];
    if (per100 === null || per100 === undefined || !Number.isFinite(per100)) {
      rawNutrients[key] = null;
      unknownNutrients.push(key);
    } else {
      rawNutrients[key] = (per100 * weightGrams) / 100;
    }
  }

  let finalNutrients = rawNutrients;
  let retentionApplied = false;
  let appliedRetentionNutrients: NutrientKey[] = [];
  let retentionCode: string | null = null;
  let cookingMethod: string | null = options.cookingMethod ?? null;

  if (options.applyRetention) {
    const ret = applyRetentionFactors(rawNutrients, options.retentionFactor, {
      alreadyApplied: options.alreadyRetentionApplied,
      cookingMethodOverride: options.cookingMethod,
    });
    finalNutrients = ret.nutrients;
    retentionApplied = ret.retentionApplied;
    appliedRetentionNutrients = ret.appliedNutrients;
    retentionCode = ret.retentionCode;
    cookingMethod = ret.cookingMethod;
    warnings.push(...ret.warnings);
  }

  const sourceLabel =
    typeof food.source === "string"
      ? food.source
      : `${food.source?.dataset || "INDB"} (${food.source?.primary || "IFCT"})`;

  return {
    foodId: food.foodId,
    foodCode: food.foodCode,
    foodName: food.foodName || food.name || "Food",
    weightGrams,
    rawNutrients,
    nutrients: finalNutrients,
    units: food.nutrientUnits || INDB_NUTRIENT_UNITS,
    unknownNutrients,
    partialNutrients: [],
    retentionApplied,
    retentionCode,
    cookingMethod,
    appliedRetentionNutrients,
    warnings,
    source: sourceLabel,
    calculatedAt: new Date().toISOString(),
  };
}

/**
 * Convert an arbitrary unit (g, kg, mg, ml, liter, tsp, tbsp, cup, piece) to grams
 * and calculate single-food nutrition.
 */
export function calculateFoodNutritionWithUnit(
  food: FoodRecord,
  amount: number,
  unit: string,
  unitRecords?: UnitRecord[],
  options: SingleFoodOptions = {},
): {
  conversion: ReturnType<typeof convertToGrams>;
  calculation: NutritionCalculationResult | null;
} {
  const conversion = convertToGrams(amount, unit, {
    foodCode: food.foodCode,
    foodName: food.foodName || food.name,
    unitRecords,
  });

  if (!conversion.valid || conversion.grams === null) {
    return { conversion, calculation: null };
  }

  const calculation = calculateSingleFoodNutrition(food, conversion.grams, options);
  return { conversion, calculation };
}
