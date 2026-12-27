import { api } from "../lib/api";
import type { PantryItem, PlanView, ShoppingItem } from "../lib/types";
import { fetchRecipes } from "./shared";
import type { Repo } from "./types";

let currentPlanId: string | null = null;

const remember = (p: PlanView | null): PlanView | null => {
  currentPlanId = p?.id ?? null;
  return p;
};

const planId = async (): Promise<string> => {
  if (currentPlanId) return currentPlanId;
  const { plan } = await api<{ plan: PlanView | null }>("/plans/current");
  if (!plan?.id) throw new Error("No plan");
  currentPlanId = plan.id;
  return plan.id;
};

const mealRoute = async (mealId: string): Promise<string> => `/plans/${await planId()}/meals/${mealId}`;

export const serverRepo: Repo = {
  mode: "server",
  getProfile: () => api("/profile"),
  saveProfile: (p) => api("/profile", { method: "PUT", body: p }),
  listPantry: async () => (await api<{ items: PantryItem[] }>("/pantry")).items,
  addPantry: async (i) => {
    await api("/pantry", { body: { productId: i.product.id, quantity: i.quantity, unit: i.unit, expiresAt: i.expiresAt, alwaysHave: i.alwaysHave } });
  },
  updatePantry: async (id, patch) => {
    await api(`/pantry/${id}`, { method: "PATCH", body: patch });
  },
  removePantry: async (id) => {
    await api(`/pantry/${id}`, { method: "DELETE" });
  },
  addPreset: async (preset) => (await api<{ added: number }>(`/pantry/presets/${preset.id}`, { method: "POST" })).added,
  getPlan: async () => remember((await api<{ plan: PlanView | null }>("/plans/current")).plan),
  generatePlan: async (o) => remember((await api<{ plan: PlanView }>("/plans", { body: o })).plan) as PlanView,
  regenerateDay: async (dayIndex) => (await api<{ plan: PlanView }>(`/plans/${await planId()}/days/${dayIndex}/regenerate`, { method: "POST", body: {} })).plan,
  alternatives: async (mealId) => (await api<{ alternatives: import("../lib/types").Alternative[] }>(`${await mealRoute(mealId)}/alternatives`)).alternatives,
  swapMeal: async (mealId, recipeId) => (await api<{ plan: PlanView }>(`${await mealRoute(mealId)}/swap`, { body: { recipeId } })).plan,
  patchMeal: async (mealId, patch) => (await api<{ plan: PlanView }>(await mealRoute(mealId), { method: "PATCH", body: patch })).plan,
  deletePlan: async () => {
    await api(`/plans/${await planId()}`, { method: "DELETE" });
    currentPlanId = null;
  },
  getShopping: async () => (await api<{ items: ShoppingItem[] }>("/shopping")).items,
  setShoppingChecked: async (id, checked) => {
    await api(`/shopping/${id}`, { method: "PATCH", body: { checked } });
  },
  addShopping: async (product, amount, unit) => {
    await api("/shopping", { body: { productId: product.id, amount, unit } });
  },
  removeShopping: async (id) => {
    await api(`/shopping/${id}`, { method: "DELETE" });
  },
  buyShopping: async () => (await api<{ bought: number }>("/shopping/buy", { body: {} })).bought,
  clearBought: async () => {
    await api("/shopping/bought", { method: "DELETE" });
  },
  getProgress: () => api("/progress"),
  addWeight: async (weightKg, date) => {
    await api("/progress/weight", { body: { weightKg, date } });
  },
  removeWeight: async (id) => {
    await api(`/progress/weight/${id}`, { method: "DELETE" });
  },
  getWater: async (date) => (await api<{ ml: number }>("/water", { query: { date } })).ml,
  addWater: async (date, deltaMl) => (await api<{ ml: number }>("/water", { body: { date, deltaMl } })).ml,
  favoriteIds: async () => (await fetchRecipes({ favorites: true })).recipes.map((r) => r.id),
  toggleFavorite: async (id) => (await api<{ favorite: boolean }>(`/recipes/${id}/favorite`, { method: "POST", body: {} })).favorite,
  recipeMatch: async (id) => (await api<{ match: { matchPercent: number; missing: import("../lib/types").Missing[] } | null }>(`/recipes/${id}`)).match,
  cook: async (id, servings, planMealId) => {
    await api(`/recipes/${id}/cook`, { body: { servings, planMealId } });
  },
  cookable: async () => (await api<{ results: import("../lib/types").CookableResult[] }>("/recipes/cookable")).results,
  listRecipes: fetchRecipes,
  getRecipe: async (id) => {
    const r = await api<{ recipe: import("../lib/types").RecipeDetail; favorite: boolean }>(`/recipes/${id}`);
    return { recipe: r.recipe, favorite: r.favorite };
  },
  updateRecipe: async (id, patch) => (await api<{ recipe: import("../lib/types").RecipeDetail }>(`/recipes/${id}`, { method: "PATCH", body: patch })).recipe,
  deleteRecipe: async (id) => {
    await api(`/recipes/${id}`, { method: "DELETE" });
  },
  generateRecipe: (input) => api("/recipes/generate", { body: input }),
  exportData: () => api("/settings/export"),
  importData: async (data) => {
    await api("/settings/import", { body: data });
  },
};
