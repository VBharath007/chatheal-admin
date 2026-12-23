"use client";

import { useCallback, useEffect, useState } from "react";
import type { RecipeRecord } from "@/modules/nutrition/nutritionTypes";
import {
  getRecipeById,
  saveRecipeRecord,
  searchRecipes,
} from "@/services/firebase/recipeService";

export function useRecipes(initialQuery = "", pageSize = 25) {
  const [query, setQuery] = useState(initialQuery);
  const [recipes, setRecipes] = useState<RecipeRecord[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRecipes = useCallback(
    async (reset = true, nextCursor: string | null = null) => {
      setLoading(true);
      setError(null);
      try {
        const res = await searchRecipes({
          searchQuery: query,
          pageSize,
          cursor: reset ? null : nextCursor,
        });
        setRecipes((prev) => (reset ? res.items : [...prev, ...res.items]));
        setCursor(res.nextCursor);
        setHasMore(res.hasMore);
      } catch (err) {
        setError((err as Error)?.message || "Failed to load recipes.");
      } finally {
        setLoading(false);
      }
    },
    [query, pageSize],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadRecipes(true, null);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [loadRecipes]);

  const loadMore = useCallback(() => {
    if (!loading && hasMore && cursor) {
      void loadRecipes(false, cursor);
    }
  }, [loading, hasMore, cursor, loadRecipes]);

  return {
    recipes,
    query,
    setQuery,
    hasMore,
    loading,
    error,
    loadMore,
    refresh: () => loadRecipes(true, null),
    fetchRecipe: getRecipeById,
    saveRecipe: saveRecipeRecord,
  };
}
