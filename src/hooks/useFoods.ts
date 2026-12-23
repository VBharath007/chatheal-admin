"use client";

import { useCallback, useEffect, useState } from "react";
import type { FoodRecord } from "@/modules/nutrition/nutritionTypes";
import {
  getFoodById,
  getFoodCategories,
  searchFoods,
} from "@/services/firebase/foodService";

export function useFoods(initialQuery = "", initialCategory = "All", pageSize = 25) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory);
  const [foods, setFoods] = useState<FoodRecord[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getFoodCategories().then((cats) => {
      if (active) setCategories(cats);
    });
    return () => {
      active = false;
    };
  }, []);

  const loadFoods = useCallback(
    async (reset = true, nextCursor: string | null = null) => {
      setLoading(true);
      setError(null);
      try {
        const res = await searchFoods({
          searchQuery: query,
          category,
          pageSize,
          cursor: reset ? null : nextCursor,
        });
        setFoods((prev) => (reset ? res.items : [...prev, ...res.items]));
        setCursor(res.nextCursor);
        setHasMore(res.hasMore);
      } catch (err) {
        setError((err as Error)?.message || "Failed to load foods.");
      } finally {
        setLoading(false);
      }
    },
    [query, category, pageSize],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadFoods(true, null);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [loadFoods]);

  const loadMore = useCallback(() => {
    if (!loading && hasMore && cursor) {
      void loadFoods(false, cursor);
    }
  }, [loading, hasMore, cursor, loadFoods]);

  const fetchSingleFood = useCallback(async (idOrCode: string) => {
    return getFoodById(idOrCode);
  }, []);

  return {
    foods,
    categories,
    query,
    setQuery,
    category,
    setCategory,
    hasMore,
    loading,
    error,
    loadMore,
    refresh: () => loadFoods(true, null),
    fetchSingleFood,
  };
}
