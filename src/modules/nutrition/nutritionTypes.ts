export type NutrientKey =
  | "energy_kj"
  | "energy_kcal"
  | "carb_g"
  | "protein_g"
  | "fat_g"
  | "freesugar_g"
  | "fibre_g"
  | "sfa_mg"
  | "mufa_mg"
  | "pufa_mg"
  | "cholesterol_mg"
  | "calcium_mg"
  | "phosphorus_mg"
  | "magnesium_mg"
  | "sodium_mg"
  | "potassium_mg"
  | "iron_mg"
  | "copper_mg"
  | "selenium_ug"
  | "chromium_mg"
  | "manganese_mg"
  | "molybdenum_mg"
  | "zinc_mg"
  | "vita_ug"
  | "vite_mg"
  | "vitd2_ug"
  | "vitd3_ug"
  | "vitk1_ug"
  | "vitk2_ug"
  | "folate_ug"
  | "vitb1_mg"
  | "vitb2_mg"
  | "vitb3_mg"
  | "vitb5_mg"
  | "vitb6_mg"
  | "vitb7_ug"
  | "vitb9_ug"
  | "vitc_mg"
  | "carotenoids_ug";

export type NutrientMap = Record<NutrientKey, number | null>;
export type NutrientUnitsMap = Record<NutrientKey, string>;
export type NutrientQualifier = "Tr" | "N" | "NA";

export type SupportedUnit =
  | "g"
  | "kg"
  | "mg"
  | "ml"
  | "liter"
  | "tsp"
  | "tbsp"
  | "cup"
  | "piece"
  | "sprig"
  | "pinch"
  | "serving"
  | "oz"
  | string;

export interface FoodSourceInfo {
  dataset: string;
  primary: string;
  secondary?: string | null;
  file?: string;
}

export interface FoodRecord {
  id?: string;
  foodId: string;
  foodCode: string;
  originalFoodCode?: string;
  foodName: string;
  name?: string;
  category: string;
  subCategory?: string | null;
  scientificName?: string | null;
  referenceBasis: "per 100g" | "per 100ml" | string;
  nutrients: NutrientMap;
  nutrientUnits: NutrientUnitsMap;
  nutrientQualifiers?: Partial<Record<NutrientKey, NutrientQualifier>>;
  retentionFactorCode?: string | null;
  calories?: number | null;
  protein?: number | null;
  carbs?: number | null;
  fat?: number | null;
  fiber?: number | null;
  searchTokens?: string[];
  source: FoodSourceInfo | string;
  createdAt?: string;
  updatedAt?: string;
}

export interface UnitIngredientRule {
  foodItem: string;
  rawMeasure: string;
  equivalentMeasure: string;
}

export interface UnitRecord {
  id?: string;
  unitId: string;
  unitName: string;
  abbreviation: string;
  conversionFactor: number;
  baseUnit: string;
  ingredientSpecific: boolean | UnitIngredientRule;
  remarks?: string | null;
  source?: string;
}

export interface NutrientFactorRecord {
  id?: string;
  factorId: string;
  retentionCode: string;
  description: string;
  nutrientName: string;
  retentionFactor: Partial<Record<NutrientKey, number>>;
  retentionFactors: Partial<Record<NutrientKey, number>>;
  processingMethod?: string | null;
  cookingMethod?: string | null;
  source: string;
  reference: string;
}

export interface UnitConversionResult {
  grams: number | null;
  amount: number;
  unit: string;
  normalizedUnit: string;
  source: string;
  isIngredientSpecific: boolean;
  valid: boolean;
  warning?: string;
}

export interface NutritionCalculationResult {
  foodId?: string;
  foodCode?: string;
  foodName: string;
  weightGrams: number;
  rawNutrients: NutrientMap;
  nutrients: NutrientMap;
  units: NutrientUnitsMap;
  unknownNutrients: NutrientKey[];
  partialNutrients: NutrientKey[];
  retentionApplied: boolean;
  retentionCode?: string | null;
  cookingMethod?: string | null;
  appliedRetentionNutrients: NutrientKey[];
  warnings: string[];
  source: string;
  calculatedAt: string;
}

export interface RecipeIngredientInput {
  foodId?: string;
  foodCode?: string;
  foodName: string;
  amount: number;
  unit: SupportedUnit;
  food?: FoodRecord | null;
  weightGrams?: number | null;
  retentionFactorCode?: string | null;
  retentionFactor?: NutrientFactorRecord | null;
  cookingMethod?: string | null;
}

export interface RecipeIngredientContribution {
  foodId?: string;
  foodCode?: string;
  foodName: string;
  amount: number;
  unit: string;
  weightGrams: number | null;
  unitConversionSource: string;
  nutrients: NutrientMap | null;
  retainedNutrients: NutrientMap | null;
  retentionApplied: boolean;
  retentionCode?: string | null;
  warnings: string[];
}

export interface RecipeRecord {
  id?: string;
  recipeId: string;
  recipeCode: string;
  originalRecipeCode?: string | null;
  recipeName: string;
  originalName?: string | null;
  ingredients: Array<{
    foodId: string;
    foodCode: string;
    foodName: string;
    ingredientNameOrg?: string | null;
    amount: number | null;
    unit: string | null;
    weightGrams: number | null;
    unitConversionSource?: string | null;
  }>;
  ingredientWeights: Record<string, number>;
  totalRawWeightGrams: number;
  servingSize: { value: number | null; unit: string | null } | null;
  numberOfServings: number | null;
  totalNutrition: NutrientMap;
  cookedTotalNutrition?: NutrientMap | null;
  nutritionPer100g: NutrientMap | null;
  cookedNutritionPer100g?: NutrientMap | null;
  nutritionPerServing: NutrientMap | null;
  cookedNutritionPerServing?: NutrientMap | null;
  unknownNutrients?: NutrientKey[];
  preparationMethod?: string | null;
  calories?: number | null;
  protein?: number | null;
  carbs?: number | null;
  fat?: number | null;
  fiber?: number | null;
  source: { dataset: string; primary: string; url?: string | null };
  createdAt?: string;
  updatedAt?: string;
}

export interface RecipeCalculationResult {
  recipeName?: string;
  numberOfServings: number;
  totalRawWeightGrams: number;
  finalCookedWeightGrams: number;
  yieldFactor: number;
  ingredientContributions: RecipeIngredientContribution[];
  totalRawNutrition: NutrientMap;
  totalCookedNutrition: NutrientMap;
  nutritionPer100gRaw: NutrientMap | null;
  nutritionPer100gCooked: NutrientMap | null;
  nutritionPerServingRaw: NutrientMap;
  nutritionPerServingCooked: NutrientMap;
  units: NutrientUnitsMap;
  unknownNutrients: NutrientKey[];
  partialNutrients: NutrientKey[];
  retentionApplied: boolean;
  warnings: string[];
  calculatedAt: string;
}
