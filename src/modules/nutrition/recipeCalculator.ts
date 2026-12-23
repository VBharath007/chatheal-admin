import {
  INDB_NUTRIENT_KEYS,
  INDB_NUTRIENT_UNITS,
  createEmptyNutrientMap,
} from "./nutritionConstants";
import type {
  NutrientFactorRecord,
  NutrientKey,
  NutrientMap,
  RecipeCalculationResult,
  RecipeIngredientContribution,
  RecipeIngredientInput,
  UnitRecord,
} from "./nutritionTypes";
import { applyRetentionFactors } from "./retentionCalculator";
import { convertToGrams } from "./unitConverter";

export interface RecipeCalculationOptions {
  recipeName?: string;
  numberOfServings?: number;
  cookedWeightGrams?: number | null;
  applyRetention?: boolean;
  unitRecords?: UnitRecord[];
  factorByCode?: Map<string, NutrientFactorRecord>;
}

function divideNutrientMap(map: NutrientMap, divisor: number): NutrientMap {
  const out = createEmptyNutrientMap();
  if (!Number.isFinite(divisor) || divisor <= 0) return out;
  for (const key of INDB_NUTRIENT_KEYS) {
    const v = map[key];
    out[key] = v === null || v === undefined ? null : v / divisor;
  }
  return out;
}

/**
 * Calculate full recipe nutrition following INDB methodology:
 * - Converts each ingredient quantity to grams (using ingredient-specific + category unit rules)
 * - Computes individual raw and (optionally) retention-adjusted ingredient contributions
 * - Preserves missing nutrient values as null/unknown instead of silently pretending unknown = 0
 * - Derives total recipe nutrition, per-100g (raw & cooked yield-adjusted), and per-serving nutrition
 */
export function calculateRecipeNutrition(
  ingredients: RecipeIngredientInput[],
  options: RecipeCalculationOptions = {},
): RecipeCalculationResult {
  const numberOfServings =
    options.numberOfServings && Number.isFinite(options.numberOfServings) && options.numberOfServings > 0
      ? options.numberOfServings
      : 1;

  const warnings: string[] = [];
  if (options.numberOfServings !== undefined && options.numberOfServings <= 0) {
    warnings.push("Invalid number of servings; defaulted to 1 serving.");
  }

  const contributions: RecipeIngredientContribution[] = [];
  let totalRawWeightGrams = 0;

  for (const ing of ingredients) {
    const ingWarnings: string[] = [];
    const food = ing.food || null;
    const foodCode = ing.foodCode || food?.foodCode;

    let weightGrams = ing.weightGrams ?? null;
    let unitConversionSource = "Provided grams";

    if (weightGrams === null || weightGrams === undefined) {
      const conv = convertToGrams(ing.amount, ing.unit, {
        foodCode,
        foodName: ing.foodName || food?.foodName,
        unitRecords: options.unitRecords,
      });
      if (!conv.valid || conv.grams === null) {
        if (conv.warning) ingWarnings.push(conv.warning);
        unitConversionSource = conv.source;
      } else {
        weightGrams = conv.grams;
        unitConversionSource = conv.source;
      }
    } else if (!Number.isFinite(weightGrams) || weightGrams <= 0) {
      ingWarnings.push(`Invalid weight (${weightGrams}g) for "${ing.foodName}".`);
      weightGrams = null;
    }

    if (!food || !food.nutrients) {
      ingWarnings.push(`Missing food nutrient record for "${ing.foodName}" (${foodCode || "no code"}).`);
      contributions.push({
        foodId: ing.foodId,
        foodCode,
        foodName: ing.foodName,
        amount: ing.amount,
        unit: ing.unit,
        weightGrams,
        unitConversionSource,
        nutrients: null,
        retainedNutrients: null,
        retentionApplied: false,
        warnings: ingWarnings,
      });
      warnings.push(...ingWarnings);
      continue;
    }

    if (weightGrams === null) {
      contributions.push({
        foodId: food.foodId,
        foodCode: food.foodCode,
        foodName: ing.foodName || food.foodName,
        amount: ing.amount,
        unit: ing.unit,
        weightGrams: null,
        unitConversionSource,
        nutrients: null,
        retainedNutrients: null,
        retentionApplied: false,
        warnings: ingWarnings,
      });
      warnings.push(...ingWarnings);
      continue;
    }

    totalRawWeightGrams += weightGrams;

    const rawContrib = createEmptyNutrientMap();
    for (const key of INDB_NUTRIENT_KEYS) {
      const per100 = food.nutrients[key];
      rawContrib[key] =
        per100 === null || per100 === undefined || !Number.isFinite(per100)
          ? null
          : (per100 * weightGrams) / 100;
    }

    let retainedContrib = rawContrib;
    let retentionApplied = false;
    const rfCode = ing.retentionFactorCode || food.retentionFactorCode || null;
    const factorDoc =
      ing.retentionFactor ||
      (rfCode && options.factorByCode ? options.factorByCode.get(rfCode) : null);

    if (options.applyRetention && factorDoc) {
      const ret = applyRetentionFactors(rawContrib, factorDoc, {
        cookingMethodOverride: ing.cookingMethod,
      });
      retainedContrib = ret.nutrients;
      retentionApplied = ret.retentionApplied;
      ingWarnings.push(...ret.warnings);
    }

    contributions.push({
      foodId: food.foodId,
      foodCode: food.foodCode,
      foodName: ing.foodName || food.foodName,
      amount: ing.amount,
      unit: ing.unit,
      weightGrams,
      unitConversionSource,
      nutrients: rawContrib,
      retainedNutrients: retainedContrib,
      retentionApplied,
      retentionCode: rfCode,
      warnings: ingWarnings,
    });
    warnings.push(...ingWarnings);
  }

  const totalRawNutrition = createEmptyNutrientMap();
  const totalCookedNutrition = createEmptyNutrientMap();
  const unknownNutrients: NutrientKey[] = [];
  const partialNutrients: NutrientKey[] = [];

  for (const key of INDB_NUTRIENT_KEYS) {
    let rawSum = 0;
    let cookedSum = 0;
    let knownCount = 0;
    let missingCount = 0;

    for (const c of contributions) {
      if (!c.nutrients || !c.retainedNutrients) {
        missingCount += 1;
        continue;
      }
      const rv = c.nutrients[key];
      const cv = c.retainedNutrients[key];
      if (rv === null || rv === undefined) {
        missingCount += 1;
      } else {
        rawSum += rv;
        cookedSum += cv ?? rv;
        knownCount += 1;
      }
    }

    if (knownCount === 0) {
      totalRawNutrition[key] = null;
      totalCookedNutrition[key] = null;
      unknownNutrients.push(key);
    } else {
      totalRawNutrition[key] = rawSum;
      totalCookedNutrition[key] = cookedSum;
      if (missingCount > 0) {
        partialNutrients.push(key);
      }
    }
  }

  const finalCookedWeightGrams =
    options.cookedWeightGrams && Number.isFinite(options.cookedWeightGrams) && options.cookedWeightGrams > 0
      ? options.cookedWeightGrams
      : totalRawWeightGrams;
  const yieldFactor =
    totalRawWeightGrams > 0 ? finalCookedWeightGrams / totalRawWeightGrams : 1;

  const nutritionPer100gRaw =
    totalRawWeightGrams > 0
      ? divideNutrientMap(totalRawNutrition, totalRawWeightGrams / 100)
      : null;
  const nutritionPer100gCooked =
    finalCookedWeightGrams > 0
      ? divideNutrientMap(totalCookedNutrition, finalCookedWeightGrams / 100)
      : null;

  const nutritionPerServingRaw = divideNutrientMap(totalRawNutrition, numberOfServings);
  const nutritionPerServingCooked = divideNutrientMap(totalCookedNutrition, numberOfServings);

  return {
    recipeName: options.recipeName,
    numberOfServings,
    totalRawWeightGrams,
    finalCookedWeightGrams,
    yieldFactor,
    ingredientContributions: contributions,
    totalRawNutrition,
    totalCookedNutrition,
    nutritionPer100gRaw,
    nutritionPer100gCooked,
    nutritionPerServingRaw,
    nutritionPerServingCooked,
    units: INDB_NUTRIENT_UNITS,
    unknownNutrients,
    partialNutrients,
    retentionApplied: contributions.some((c) => c.retentionApplied),
    warnings,
    calculatedAt: new Date().toISOString(),
  };
}
