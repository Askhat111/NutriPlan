import { api } from "../lib/api";
import type { RecipeFilters, RecipeSummary } from "../lib/types";

export const recipeQuery = (f: RecipeFilters): Record<string, string | number | boolean | undefined | string[]> => ({
  q: f.q,
  goal: f.goal || undefined,
  diet: f.diet,
  maxTime: f.maxTime,
  minKcal: f.minKcal,
  maxKcal: f.maxKcal,
  ingredients: f.ingredients,
  source: f.source || undefined,
  favorites: f.favorites ? "1" : undefined,
  sort: f.sort,
  excludeAllergens: f.excludeAllergens,
  page: f.page,
  limit: 24,
});

export const fetchRecipes = (f: RecipeFilters): Promise<{ recipes: RecipeSummary[]; total: number }> =>
  api("/recipes", { query: recipeQuery(f) });
