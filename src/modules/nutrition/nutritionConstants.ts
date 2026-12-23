import type { NutrientKey, NutrientMap, NutrientUnitsMap } from "./nutritionTypes";

export const INDB_NUTRIENT_UNITS: NutrientUnitsMap = {
  energy_kj: "kJ",
  energy_kcal: "kcal",
  carb_g: "g",
  protein_g: "g",
  fat_g: "g",
  freesugar_g: "g",
  fibre_g: "g",
  sfa_mg: "mg",
  mufa_mg: "mg",
  pufa_mg: "mg",
  cholesterol_mg: "mg",
  calcium_mg: "mg",
  phosphorus_mg: "mg",
  magnesium_mg: "mg",
  sodium_mg: "mg",
  potassium_mg: "mg",
  iron_mg: "mg",
  copper_mg: "mg",
  selenium_ug: "µg",
  chromium_mg: "mg",
  manganese_mg: "mg",
  molybdenum_mg: "mg",
  zinc_mg: "mg",
  vita_ug: "µg",
  vite_mg: "mg",
  vitd2_ug: "µg",
  vitd3_ug: "µg",
  vitk1_ug: "µg",
  vitk2_ug: "µg",
  folate_ug: "µg",
  vitb1_mg: "mg",
  vitb2_mg: "mg",
  vitb3_mg: "mg",
  vitb5_mg: "mg",
  vitb6_mg: "mg",
  vitb7_ug: "µg",
  vitb9_ug: "µg",
  vitc_mg: "mg",
  carotenoids_ug: "µg",
};

export const INDB_NUTRIENT_KEYS = Object.keys(INDB_NUTRIENT_UNITS) as NutrientKey[];

export const INDB_NUTRIENT_LABELS: Record<NutrientKey, string> = {
  energy_kj: "Energy (kJ)",
  energy_kcal: "Energy",
  carb_g: "Carbohydrates",
  protein_g: "Protein",
  fat_g: "Total Fat",
  freesugar_g: "Free Sugars",
  fibre_g: "Dietary Fibre",
  sfa_mg: "Saturated Fatty Acids",
  mufa_mg: "Monounsaturated Fatty Acids",
  pufa_mg: "Polyunsaturated Fatty Acids",
  cholesterol_mg: "Cholesterol",
  calcium_mg: "Calcium",
  phosphorus_mg: "Phosphorus",
  magnesium_mg: "Magnesium",
  sodium_mg: "Sodium",
  potassium_mg: "Potassium",
  iron_mg: "Iron",
  copper_mg: "Copper",
  selenium_ug: "Selenium",
  chromium_mg: "Chromium",
  manganese_mg: "Manganese",
  molybdenum_mg: "Molybdenum",
  zinc_mg: "Zinc",
  vita_ug: "Vitamin A",
  vite_mg: "Vitamin E",
  vitd2_ug: "Vitamin D2",
  vitd3_ug: "Vitamin D3",
  vitk1_ug: "Vitamin K1",
  vitk2_ug: "Vitamin K2",
  folate_ug: "Folate",
  vitb1_mg: "Thiamine (B1)",
  vitb2_mg: "Riboflavin (B2)",
  vitb3_mg: "Niacin (B3)",
  vitb5_mg: "Pantothenic Acid (B5)",
  vitb6_mg: "Vitamin B6",
  vitb7_ug: "Biotin (B7)",
  vitb9_ug: "Folic Acid (B9)",
  vitc_mg: "Vitamin C",
  carotenoids_ug: "Carotenoids",
};

export const INDB_CATEGORY_BY_PREFIX: Record<string, string> = {
  A: "Cereals and millets",
  B: "Grain legumes",
  C: "Green leafy vegetables",
  D: "Other vegetables",
  E: "Fruits",
  F: "Roots and tubers",
  G: "Condiments and spices",
  H: "Nuts and oil seeds",
  I: "Sugars",
  J: "Mushrooms",
  K: "Miscellaneous foods & beverages",
  L: "Milk and milk products",
  M: "Egg and egg products",
  N: "Poultry",
  O: "Animal meat",
  P: "Marine fish",
  Q: "Marine shellfish",
  R: "Marine mollusks",
  S: "Freshwater fish and shellfish",
  T: "Oil and oil products",
  U: "Spices & herbs (supplementary)",
  V: "Beverages & juices",
  W: "Sauces & condiments",
  X: "Prepared sauces & mixes",
};

export const SI_MASS_TO_GRAMS: Record<string, number> = {
  g: 1,
  kg: 1000,
  mg: 0.001,
  oz: 30,
};

/**
 * Exact category-based household measure weights from INDB.do.
 * Used when ingredient-specific Units.xlsx record is not present.
 */
export const INDB_CATEGORY_UNIT_FACTORS: Record<
  string,
  Partial<Record<"tsp" | "tbsp" | "cup" | "ml" | "liter" | "sprig", number>>
> = {
  A: { tsp: 2.5, tbsp: 7, sprig: 2 },
  B: { tsp: 2, tbsp: 7, sprig: 2 },
  C: { tsp: 0.5, tbsp: 5, sprig: 2 },
  D: { tsp: 2, tbsp: 7 },
  E: { tsp: 5, tbsp: 15, cup: 240, ml: 1, liter: 1000 },
  F: { tbsp: 40 },
  G: { tsp: 2, tbsp: 7, ml: 1, sprig: 2 },
  H: { tsp: 2, tbsp: 7, ml: 1 },
  I: { tsp: 4, tbsp: 12, cup: 200, ml: 1 },
  K: { tsp: 5, tbsp: 15, cup: 240, ml: 1, liter: 1000 },
  L: { tsp: 5, tbsp: 15, cup: 240, ml: 1, liter: 1000 },
  M: { tsp: 5 },
  T: { tsp: 4, tbsp: 13.5, ml: 0.92 },
  U: { tsp: 2, tbsp: 7, sprig: 2 },
  V: { tsp: 2, tbsp: 8, cup: 240, ml: 1, liter: 1000 },
  W: { tsp: 6, tbsp: 20 },
  X: { tsp: 6, tbsp: 20, ml: 1 },
  Z: { tbsp: 15 },
};

/**
 * Indian culinary synonyms & spelling variants -> canonical INDB food/recipe keywords.
 * Never invents nutrient numbers; only assists lookup against INDB records.
 */
export const INDB_FOOD_SYNONYMS: Record<string, string> = {
  "white pumkin juice": "Ash gourd",
  "white pumpkin juice": "Ash gourd",
  "white pumkin": "Ash gourd",
  "white pumpkin": "Ash gourd",
  "pacha payaru": "Green gram, whole",
  "payaru": "Green gram",
  "moong": "Green gram",
  "black channa": "Bengal gram, whole",
  "white channa": "Kabuli chana",
  "dosai": "Dosa",
  "idly": "Idli",
  "keerai": "Amaranth",
  "curd": "Curd",
  "sombu": "Fennel",
  "malli": "Coriander",
  "vendhayam": "Fenugreek",
  "jeera": "Cumin",
  "carror": "Carrot",
  "soyachunks": "Soya bean",
  "soya chunks": "Soya bean",
  "badam": "Almond",
  "amla": "Amla",
};

export function createEmptyNutrientMap(): NutrientMap {
  return INDB_NUTRIENT_KEYS.reduce((acc, k) => {
    acc[k] = null;
    return acc;
  }, {} as NutrientMap);
}

export const DISPLAY_PRECISION_BY_UNIT: Record<string, number> = {
  kcal: 1,
  kJ: 1,
  g: 2,
  mg: 2,
  "µg": 2,
};
