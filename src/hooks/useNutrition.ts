"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  calculateFoodNutritionWithUnit,
  calculateSingleFoodNutrition,
  roundNutrientsForDisplay,
} from "@/modules/nutrition/nutritionCalculator";
import { calculateRecipeNutrition } from "@/modules/nutrition/recipeCalculator";
import type {
  FoodRecord,
  NutrientFactorRecord,
  RecipeIngredientInput,
  UnitRecord,
} from "@/modules/nutrition/nutritionTypes";
import {
  getAllRetentionFactors,
  getAllUnits,
} from "@/services/firebase/unitService";

export function useNutrition() {
  const [units, setUnits] = useState<UnitRecord[]>([]);
  const [factors, setFactors] = useState<NutrientFactorRecord[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([getAllUnits(), getAllRetentionFactors()])
      .then(([u, f]) => {
        if (!active) return;
        setUnits(u);
        setFactors(f);
        setReady(true);
      })
      .catch(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const factorByCode = useMemo(
    () => new Map(factors.map((f) => [f.retentionCode, f])),
    [factors],
  );

  const computeFoodNutrition = useCallback(
    (
      food: FoodRecord,
      amount: number,
      unit = "g",
      applyRetention = false,
      retentionCode?: string | null,
    ) => {
      const code = retentionCode ?? food.retentionFactorCode;
      const factor = code ? factorByCode.get(String(code)) ?? null : null;
      return calculateFoodNutritionWithUnit(food, amount, unit, units, {
        applyRetention,
        retentionFactor: factor,
      });
    },
    [units, factorByCode],
  );

  const computeSingleFoodGrams = useCallback(
    (food: FoodRecord, grams: number, applyRetention = false) => {
      const factor = food.retentionFactorCode
        ? factorByCode.get(String(food.retentionFactorCode)) ?? null
        : null;
      return calculateSingleFoodNutrition(food, grams, {
        applyRetention,
        retentionFactor: factor,
      });
    },
    [factorByCode],
  );

  const computeRecipe = useCallback(
    (
      ingredients: RecipeIngredientInput[],
      options: {
        recipeName?: string;
        numberOfServings?: number;
        cookedWeightGrams?: number | null;
        applyRetention?: boolean;
      } = {},
    ) => {
      return calculateRecipeNutrition(ingredients, {
        ...options,
        unitRecords: units,
        factorByCode,
      });
    },
    [units, factorByCode],
  );

  return {
    ready,
    units,
    factors,
    factorByCode,
    computeFoodNutrition,
    computeSingleFoodGrams,
    computeRecipe,
    roundNutrientsForDisplay,
  };
}
