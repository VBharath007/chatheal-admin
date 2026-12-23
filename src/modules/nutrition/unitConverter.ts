import {
  INDB_CATEGORY_UNIT_FACTORS,
  SI_MASS_TO_GRAMS,
} from "./nutritionConstants";
import type { UnitConversionResult, UnitRecord } from "./nutritionTypes";

export function normalizeUnit(unit: string | null | undefined): string {
  const s = String(unit || "").trim().toLowerCase();
  if (!s) return "";
  if (s === "g" || s === "gm" || s === "gms" || s === "gram" || s === "grams") return "g";
  if (s === "kg" || s === "kilogram" || s === "kilograms") return "kg";
  if (s === "mg" || s === "milligram" || s === "milligrams") return "mg";
  if (s === "ml" || s === "millilitre" || s === "milliliter" || s === "millilitres" || s === "milliliters") return "ml";
  if (s === "l" || s === "liter" || s === "liters" || s === "litre" || s === "litres") return "liter";
  if (s === "tsp" || s === "teaspoon" || s === "teaspoons" || s === "t") return "tsp";
  if (s === "tbsp" || s === "tbs" || s === "tablespoon" || s === "tablespoons") return "tbsp";
  if (s === "c" || s === "cup" || s === "cups") return "cup";
  if (s === "piece" || s === "pieces" || s === "pc" || s === "pcs" || s === "no" || s === "nos") return "piece";
  if (s === "oz" || s === "ounce" || s === "ounces") return "oz";
  if (s === "sprig" || s === "sprigs") return "sprig";
  if (s === "pinch" || s === "pinches") return "pinch";
  if (s === "serving" || s === "servings") return "serving";
  return s;
}

const LIQUID_FOOD_PATTERN =
  /\b(water|juice|milk|buttermilk|lassi|tea|coffee|chai|oil|ghee|vinegar|broth|soup|rasam|sambar|sharbat|smoothie|shake|drink|kanji|decoction|kashayam|coconut milk|almond milk|curd|yogurt)\b/i;

const OIL_PATTERN = /\b(oil|ghee|butter)\b/i;

/**
 * Built-in ingredient-specific fallback table directly extracted from INDB Units.xlsx
 * for cases where Firestore unit records have not yet been loaded.
 */
const CORE_INGREDIENT_WEIGHTS: Array<{
  pattern: RegExp;
  unit: string;
  grams: number;
  source: string;
}> = [
  { pattern: /\begg\b/i, unit: "piece", grams: 50, source: "Units.xlsx (Egg: 1 no = 50g)" },
  { pattern: /\begg yolk\b/i, unit: "piece", grams: 16, source: "Units.xlsx (Egg yolk: 1 no = 16g)" },
  { pattern: /\begg white\b/i, unit: "piece", grams: 34, source: "Units.xlsx (Egg white: 1 no = 34g)" },
  { pattern: /\bbread\b/i, unit: "piece", grams: 30, source: "Units.xlsx (Bread: 1 slice = 30g)" },
  { pattern: /\bcheese\b/i, unit: "piece", grams: 30, source: "Units.xlsx (Cheese: 1 slice = 30g)" },
  { pattern: /\bchicken breast\b/i, unit: "piece", grams: 272, source: "Units.xlsx (Chicken breast: 1 nos = 272g)" },
  { pattern: /\bgreen chil/i, unit: "piece", grams: 3.33, source: "Units.xlsx (Green chilies: 1 nos = 3.33g)" },
  { pattern: /\bdry chil/i, unit: "piece", grams: 3.33, source: "Units.xlsx (Dry chilies: 1 nos = 3.33g)" },
  { pattern: /\bcapsicum\b/i, unit: "piece", grams: 50, source: "Units.xlsx (Capsicum: 1 medium = 50g)" },
  { pattern: /\bshallot\b/i, unit: "piece", grams: 35, source: "Units.xlsx (Shallot: 1 medium = 35g)" },
  { pattern: /\bspring onion/i, unit: "piece", grams: 30, source: "Units.xlsx (Spring onions: 1 no = 30g)" },
  { pattern: /\bprawn\b/i, unit: "piece", grams: 25, source: "Units.xlsx (Prawn: 1 nos = 25g)" },
  { pattern: /\bpomfret\b/i, unit: "piece", grams: 500, source: "Units.xlsx (Pomfret: 1 medium = 500g)" },
  { pattern: /\bcumin\b/i, unit: "tsp", grams: 2.1, source: "Units.xlsx (Cumin seed: 1 tsp = 2.1g)" },
  { pattern: /\bcumin\b/i, unit: "tbsp", grams: 6, source: "Units.xlsx (Cumin seed: 1 tbsp = 6g)" },
  { pattern: /\bcoriander seed/i, unit: "tsp", grams: 1.8, source: "Units.xlsx (Coriander seed: 1 tsp = 1.8g)" },
  { pattern: /\bcoriander seed/i, unit: "tbsp", grams: 5, source: "Units.xlsx (Coriander seed: 1 tbsp = 5g)" },
  { pattern: /\bbutter\b/i, unit: "tbsp", grams: 14.2, source: "Units.xlsx (Butter: 1 tbsp = 14.2g)" },
  { pattern: /\bmayonnaise\b/i, unit: "tbsp", grams: 13.8, source: "Units.xlsx (Mayonnaise: 1 tbsp = 13.8g)" },
  { pattern: /\bgarlic\b/i, unit: "tsp", grams: 2.8, source: "Units.xlsx (Garlic: 1 tsp = 2.8g)" },
  { pattern: /\btea leaves\b/i, unit: "tsp", grams: 2, source: "Units.xlsx (Tea leaves: 1 tsp = 2g)" },
  { pattern: /\btea leaves\b/i, unit: "piece", grams: 2, source: "Units.xlsx (Tea leaves: 1 no = 2g)" },
  { pattern: /\bbay leaf\b/i, unit: "piece", grams: 0.4, source: "Units.xlsx (Bay leaf: 1 no = 0.4g)" },
  { pattern: /\bmint leaf\b/i, unit: "piece", grams: 0.5, source: "Units.xlsx (Mint leaf: 1 no = 0.5g)" },
  { pattern: /\bdosa\b|\bdosai\b/i, unit: "piece", grams: 80, source: "Standard South Indian Dosa serving (80g)" },
  { pattern: /\bidli\b|\bidly\b/i, unit: "piece", grams: 45, source: "Standard South Indian Idli piece (45g)" },
  { pattern: /\bvada\b|\bvadai\b/i, unit: "piece", grams: 45, source: "Standard Indian Vada piece (45g)" },
  { pattern: /\butt?app?am\b/i, unit: "piece", grams: 95, source: "Standard Uttapam piece (95g)" },
  { pattern: /\badai\b/i, unit: "piece", grams: 85, source: "Standard Adai piece (85g)" },
  { pattern: /\bappam\b/i, unit: "piece", grams: 60, source: "Standard Appam piece (60g)" },
  { pattern: /\bchapati\b|\broti\b|\bphulka\b/i, unit: "piece", grams: 40, source: "Standard Indian Roti piece (40g)" },
  { pattern: /\bparath?a\b|\bparotta\b/i, unit: "piece", grams: 65, source: "Standard Paratha piece (65g)" },
  { pattern: /\bpoor?i\b/i, unit: "piece", grams: 25, source: "Standard Poori piece (25g)" },
  { pattern: /\bapple\b/i, unit: "piece", grams: 150, source: "Standard medium Apple (150g)" },
  { pattern: /\bbanana\b/i, unit: "piece", grams: 110, source: "Standard medium Banana edible (110g)" },
  { pattern: /\bguava\b/i, unit: "piece", grams: 100, source: "Standard medium Guava (100g)" },
  { pattern: /\borange\b/i, unit: "piece", grams: 130, source: "Standard medium Orange edible (130g)" },
  { pattern: /\bdate\b|\bdates\b|\bkhajoor\b/i, unit: "piece", grams: 10, source: "Standard Date piece (10g)" },
  { pattern: /\balmond\b|\bbadam\b/i, unit: "piece", grams: 1.2, source: "Standard Almond piece (1.2g)" },
  { pattern: /\bwalnut\b/i, unit: "piece", grams: 4, source: "Standard Walnut half (4g)" },
  { pattern: /\bcashew\b|\bkaju\b/i, unit: "piece", grams: 1.5, source: "Standard Cashew piece (1.5g)" },
];

export interface UnitConversionOptions {
  foodCode?: string | null;
  foodName?: string | null;
  unitRecords?: UnitRecord[];
  servingGrams?: number | null;
}

/**
 * Convert an ingredient quantity + unit into grams without making unsafe universal assumptions
 * (e.g. never assuming 1 ml = 1 g for every solid food, and using ingredient-specific weights for cup/spoon/piece).
 */
export function convertToGrams(
  amount: number,
  unit: string,
  options: UnitConversionOptions = {},
): UnitConversionResult {
  const normalizedUnit = normalizeUnit(unit);

  if (!Number.isFinite(amount) || amount <= 0) {
    return {
      grams: null,
      amount,
      unit,
      normalizedUnit,
      source: "Validation failed",
      isIngredientSpecific: false,
      valid: false,
      warning: "Quantity must be a positive number greater than 0.",
    };
  }

  if (!normalizedUnit) {
    return {
      grams: null,
      amount,
      unit,
      normalizedUnit,
      source: "Validation failed",
      isIngredientSpecific: false,
      valid: false,
      warning: "Unit is required.",
    };
  }

  // 1. Exact SI Mass Units
  if (normalizedUnit in SI_MASS_TO_GRAMS) {
    const factor = SI_MASS_TO_GRAMS[normalizedUnit];
    return {
      grams: amount * factor,
      amount,
      unit,
      normalizedUnit,
      source: `SI Mass (${normalizedUnit} -> ${factor}g)`,
      isIngredientSpecific: false,
      valid: true,
    };
  }

  // 2. Serving size if recipe/food explicitly supplies servingGrams
  if (normalizedUnit === "serving") {
    if (options.servingGrams && options.servingGrams > 0) {
      return {
        grams: amount * options.servingGrams,
        amount,
        unit,
        normalizedUnit,
        source: `Explicit serving size (${options.servingGrams}g per serving)`,
        isIngredientSpecific: true,
        valid: true,
      };
    }
    return {
      grams: null,
      amount,
      unit,
      normalizedUnit,
      source: "Missing serving size",
      isIngredientSpecific: true,
      valid: false,
      warning: `Serving weight in grams is not specified for "${options.foodName || "this food"}".`,
    };
  }

  const fname = String(options.foodName || "").trim().toLowerCase();
  const cat = String(options.foodCode || "").trim()[0]?.toUpperCase() || "";

  // 3. Ingredient-specific unit records from Firestore (`units` collection / Units.xlsx)
  if (options.unitRecords?.length && fname) {
    for (const uRec of options.unitRecords) {
      if (!uRec.ingredientSpecific || typeof uRec.ingredientSpecific !== "object") continue;
      if (uRec.baseUnit !== "g") continue;
      if (normalizeUnit(uRec.abbreviation) !== normalizedUnit) continue;
      const targetName = String(uRec.ingredientSpecific.foodItem || "").toLowerCase();
      if (!targetName) continue;
      if (fname === targetName || fname.includes(targetName) || targetName.includes(fname)) {
        return {
          grams: amount * uRec.conversionFactor,
          amount,
          unit,
          normalizedUnit,
          source: `Firestore Units (${uRec.ingredientSpecific.foodItem}: ${uRec.ingredientSpecific.rawMeasure} = ${uRec.ingredientSpecific.equivalentMeasure})`,
          isIngredientSpecific: true,
          valid: true,
        };
      }
    }
  }

  // 4. Built-in Units.xlsx core ingredient rules
  if (fname) {
    for (const rule of CORE_INGREDIENT_WEIGHTS) {
      if (rule.unit === normalizedUnit && rule.pattern.test(fname)) {
        return {
          grams: amount * rule.grams,
          amount,
          unit,
          normalizedUnit,
          source: rule.source,
          isIngredientSpecific: true,
          valid: true,
        };
      }
    }
  }

  // 5. INDB.do food-category specific conversions (tsp, tbsp, cup, sprig, ml, liter)
  if (cat && INDB_CATEGORY_UNIT_FACTORS[cat]) {
    const catFactors = INDB_CATEGORY_UNIT_FACTORS[cat];
    if (normalizedUnit === "tsp" && catFactors.tsp != null) {
      return {
        grams: amount * catFactors.tsp,
        amount,
        unit,
        normalizedUnit,
        source: `INDB.do category ${cat} (1 tsp = ${catFactors.tsp}g)`,
        isIngredientSpecific: true,
        valid: true,
      };
    }
    if (normalizedUnit === "tbsp" && catFactors.tbsp != null) {
      return {
        grams: amount * catFactors.tbsp,
        amount,
        unit,
        normalizedUnit,
        source: `INDB.do category ${cat} (1 tbsp = ${catFactors.tbsp}g)`,
        isIngredientSpecific: true,
        valid: true,
      };
    }
    if (normalizedUnit === "cup" && catFactors.cup != null) {
      return {
        grams: amount * catFactors.cup,
        amount,
        unit,
        normalizedUnit,
        source: `INDB.do category ${cat} (1 cup = ${catFactors.cup}g)`,
        isIngredientSpecific: true,
        valid: true,
      };
    }
    if (normalizedUnit === "sprig" && catFactors.sprig != null) {
      return {
        grams: amount * catFactors.sprig,
        amount,
        unit,
        normalizedUnit,
        source: `INDB.do category ${cat} (1 sprig = ${catFactors.sprig}g)`,
        isIngredientSpecific: true,
        valid: true,
      };
    }
    if (normalizedUnit === "ml" && catFactors.ml != null) {
      return {
        grams: amount * catFactors.ml,
        amount,
        unit,
        normalizedUnit,
        source: `INDB.do category ${cat} liquid density (${catFactors.ml} g/ml)`,
        isIngredientSpecific: true,
        valid: true,
      };
    }
    if (normalizedUnit === "liter" && catFactors.liter != null) {
      return {
        grams: amount * catFactors.liter,
        amount,
        unit,
        normalizedUnit,
        source: `INDB.do category ${cat} (1 liter = ${catFactors.liter}g)`,
        isIngredientSpecific: true,
        valid: true,
      };
    }
  }

  // 6. Pinch (INDB.do: 0.125g)
  if (normalizedUnit === "pinch") {
    return {
      grams: amount * 0.125,
      amount,
      unit,
      normalizedUnit,
      source: "INDB.do (1 pinch = 0.125g)",
      isIngredientSpecific: false,
      valid: true,
    };
  }

  // 7. Volume units for identifiable liquids ONLY (never assume 1 ml = 1 g for dry solids)
  if (normalizedUnit === "ml" || normalizedUnit === "liter") {
    if (OIL_PATTERN.test(fname)) {
      const ml = normalizedUnit === "liter" ? amount * 1000 : amount;
      return {
        grams: ml * 0.92,
        amount,
        unit,
        normalizedUnit,
        source: "Oil/fat liquid density (0.92 g/ml)",
        isIngredientSpecific: true,
        valid: true,
      };
    }
    if (LIQUID_FOOD_PATTERN.test(fname)) {
      const ml = normalizedUnit === "liter" ? amount * 1000 : amount;
      return {
        grams: ml,
        amount,
        unit,
        normalizedUnit,
        source: "Aqueous liquid density (1.0 g/ml)",
        isIngredientSpecific: true,
        valid: true,
      };
    }
    return {
      grams: null,
      amount,
      unit,
      normalizedUnit,
      source: "Density unknown",
      isIngredientSpecific: true,
      valid: false,
      warning: `Cannot assume 1 ml = 1 g for "${options.foodName || "this ingredient"}". Provide weight in grams or select a liquid/density-mapped item.`,
    };
  }

  // 8. Culinary cup/tbsp/tsp fallback when foodCategory prefix is unavailable
  if (normalizedUnit === "cup") {
    if (LIQUID_FOOD_PATTERN.test(fname)) {
      return {
        grams: amount * (OIL_PATTERN.test(fname) ? 220 : 240),
        amount,
        unit,
        normalizedUnit,
        source: OIL_PATTERN.test(fname) ? "Oil cup density (220g)" : "Units.xlsx liquid cup (240ml/240g)",
        isIngredientSpecific: true,
        valid: true,
      };
    }
    return {
      grams: null,
      amount,
      unit,
      normalizedUnit,
      source: "Cup weight unknown",
      isIngredientSpecific: true,
      valid: false,
      warning: `Ingredient-specific cup weight is unavailable for "${options.foodName || "this item"}". Enter grams directly for exact INDB accuracy.`,
    };
  }

  if (normalizedUnit === "tbsp") {
    if (OIL_PATTERN.test(fname)) {
      return {
        grams: amount * 13.5,
        amount,
        unit,
        normalizedUnit,
        source: "INDB.do oil tbsp = 13.5g",
        isIngredientSpecific: true,
        valid: true,
      };
    }
    if (LIQUID_FOOD_PATTERN.test(fname)) {
      return {
        grams: amount * 15,
        amount,
        unit,
        normalizedUnit,
        source: "INDB.do liquid tbsp = 15g",
        isIngredientSpecific: true,
        valid: true,
      };
    }
    return {
      grams: null,
      amount,
      unit,
      normalizedUnit,
      source: "Tablespoon weight unknown",
      isIngredientSpecific: true,
      valid: false,
      warning: `Ingredient-specific tbsp weight is unavailable for "${options.foodName || "this item"}".`,
    };
  }

  if (normalizedUnit === "tsp") {
    if (OIL_PATTERN.test(fname)) {
      return {
        grams: amount * 4,
        amount,
        unit,
        normalizedUnit,
        source: "INDB.do oil tsp = 4g",
        isIngredientSpecific: true,
        valid: true,
      };
    }
    if (LIQUID_FOOD_PATTERN.test(fname)) {
      return {
        grams: amount * 5,
        amount,
        unit,
        normalizedUnit,
        source: "INDB.do liquid tsp = 5g",
        isIngredientSpecific: true,
        valid: true,
      };
    }
    return {
      grams: null,
      amount,
      unit,
      normalizedUnit,
      source: "Teaspoon weight unknown",
      isIngredientSpecific: true,
      valid: false,
      warning: `Ingredient-specific tsp weight is unavailable for "${options.foodName || "this item"}".`,
    };
  }

  if (normalizedUnit === "piece") {
    return {
      grams: null,
      amount,
      unit,
      normalizedUnit,
      source: "Piece weight unknown",
      isIngredientSpecific: true,
      valid: false,
      warning: `No piece-to-gram conversion found for "${options.foodName || "this food"}". Please enter grams.`,
    };
  }

  return {
    grams: null,
    amount,
    unit,
    normalizedUnit,
    source: "Unsupported unit",
    isIngredientSpecific: false,
    valid: false,
    warning: `Unsupported unit "${unit}" for "${options.foodName || "food"}".`,
  };
}
