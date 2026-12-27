import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import type { PlanOptionsInput, Preset, Product, ProfileInput, RecipeFilters } from "../lib/types";
import { useAuth } from "../state/auth";
import type { GenerateRecipeInput, NewPantry } from "../repo/types";

const useMode = () => {
  const { repo, status } = useAuth();
  return { repo, mode: repo.mode, enabled: status === "authed" || status === "guest" };
};

export const useProfile = () => {
  const { repo, mode, enabled } = useMode();
  return useQuery({ queryKey: [mode, "profile"], queryFn: () => repo.getProfile(), enabled });
};

export const useMutate = <TVars, TRes>(fn: (repo: ReturnType<typeof useMode>["repo"], v: TVars) => Promise<TRes>) => {
  const { repo } = useMode();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: TVars) => fn(repo, v),
    onSuccess: () => qc.invalidateQueries(),
  });
};

export const useSaveProfile = () => useMutate((r, p: ProfileInput) => r.saveProfile(p));

export const usePantry = () => {
  const { repo, mode, enabled } = useMode();
  return useQuery({ queryKey: [mode, "pantry"], queryFn: () => repo.listPantry(), enabled });
};
export const useAddPantry = () => useMutate((r, i: NewPantry) => r.addPantry(i));
export const useUpdatePantry = () =>
  useMutate((r, v: { id: string; patch: Partial<{ quantity: number; unit: "G" | "ML" | "PCS"; expiresAt: string | null; alwaysHave: boolean }> }) => r.updatePantry(v.id, v.patch));
export const useRemovePantry = () => useMutate((r, id: string) => r.removePantry(id));
export const useAddPreset = () => useMutate((r, p: Preset) => r.addPreset(p));

export const usePresets = () =>
  useQuery({ queryKey: ["presets"], queryFn: async () => (await api<{ presets: Preset[] }>("/products/presets")).presets, staleTime: 3600_000 });

export const useProductSearch = (q: string) =>
  useQuery({
    queryKey: ["products", q],
    queryFn: async () => (await api<{ products: Product[] }>("/products/search", { query: { q, limit: 12 } })).products,
    enabled: q.trim().length > 0,
    placeholderData: keepPreviousData,
  });

export const usePlan = () => {
  const { repo, mode, enabled } = useMode();
  return useQuery({ queryKey: [mode, "plan"], queryFn: () => repo.getPlan(), enabled });
};
export const useGeneratePlan = () => useMutate((r, o: PlanOptionsInput) => r.generatePlan(o));
export const useRegenerateDay = () => useMutate((r, dayIndex: number) => r.regenerateDay(dayIndex));
export const useSwapMeal = () => useMutate((r, v: { mealId: string; recipeId: string }) => r.swapMeal(v.mealId, v.recipeId));
export const usePatchMeal = () => useMutate((r, v: { mealId: string; patch: { locked?: boolean; eaten?: boolean } }) => r.patchMeal(v.mealId, v.patch));
export const useDeletePlan = () => useMutate((r, _v: void) => r.deletePlan());

export const useAlternatives = (mealId: string | null) => {
  const { repo, mode, enabled } = useMode();
  return useQuery({ queryKey: [mode, "alternatives", mealId], queryFn: () => repo.alternatives(mealId!), enabled: enabled && Boolean(mealId), staleTime: 0, gcTime: 0 });
};

export const useShopping = () => {
  const { repo, mode, enabled } = useMode();
  return useQuery({ queryKey: [mode, "shopping"], queryFn: () => repo.getShopping(), enabled });
};
export const useShoppingChecked = () => useMutate((r, v: { id: string; checked: boolean }) => r.setShoppingChecked(v.id, v.checked));
export const useAddShopping = () => useMutate((r, v: { product: Product; amount: number; unit: "G" | "ML" | "PCS" }) => r.addShopping(v.product, v.amount, v.unit));
export const useRemoveShopping = () => useMutate((r, id: string) => r.removeShopping(id));
export const useBuyShopping = () => useMutate((r, _v: void) => r.buyShopping());
export const useClearBought = () => useMutate((r, _v: void) => r.clearBought());

export const useProgress = () => {
  const { repo, mode, enabled } = useMode();
  return useQuery({ queryKey: [mode, "progress"], queryFn: () => repo.getProgress(), enabled });
};
export const useAddWeight = () => useMutate((r, v: { weightKg: number; date: string }) => r.addWeight(v.weightKg, v.date));
export const useRemoveWeight = () => useMutate((r, id: string) => r.removeWeight(id));

export const useWater = (date: string) => {
  const { repo, mode, enabled } = useMode();
  return useQuery({ queryKey: [mode, "water", date], queryFn: () => repo.getWater(date), enabled });
};
export const useAddWater = () => useMutate((r, v: { date: string; deltaMl: number }) => r.addWater(v.date, v.deltaMl));

export const useFavoriteIds = () => {
  const { repo, mode, enabled } = useMode();
  return useQuery({ queryKey: [mode, "favorites"], queryFn: () => repo.favoriteIds(), enabled });
};
export const useToggleFavorite = () => useMutate((r, id: string) => r.toggleFavorite(id));

export const useRecipes = (f: RecipeFilters) => {
  const { repo, mode, enabled } = useMode();
  return useQuery({ queryKey: [mode, "recipes", f], queryFn: () => repo.listRecipes(f), enabled, placeholderData: keepPreviousData });
};

export const useRecipe = (id: string | undefined) => {
  const { repo, mode, enabled } = useMode();
  return useQuery({ queryKey: [mode, "recipe", id], queryFn: () => repo.getRecipe(id!), enabled: enabled && Boolean(id) });
};

export const useRecipeMatch = (id: string | undefined, servings: number) => {
  const { repo, mode, enabled } = useMode();
  return useQuery({ queryKey: [mode, "match", id, servings], queryFn: () => repo.recipeMatch(id!, servings), enabled: enabled && Boolean(id) });
};

export const useCookable = () => {
  const { repo, mode, enabled } = useMode();
  return useQuery({ queryKey: [mode, "cookable"], queryFn: () => repo.cookable(), enabled });
};

export const useCook = () => useMutate((r, v: { recipeId: string; servings: number; planMealId?: string }) => r.cook(v.recipeId, v.servings, v.planMealId));
export const useGenerateRecipe = () => useMutate((r, v: GenerateRecipeInput) => r.generateRecipe(v));
export const useUpdateRecipe = () => useMutate((r, v: { id: string; patch: Record<string, unknown> }) => r.updateRecipe(v.id, v.patch));
export const useDeleteRecipe = () => useMutate((r, id: string) => r.deleteRecipe(id));

export const useQuota = () => {
  const { status } = useAuth();
  return useQuery({
    queryKey: ["quota"],
    queryFn: () => api<{ limit: number; used: number; remaining: number; enabled: boolean }>("/ai/quota"),
    enabled: status === "authed",
  });
};
