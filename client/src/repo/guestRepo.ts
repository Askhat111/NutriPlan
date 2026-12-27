import { ApiError, api } from "../lib/api";
import { addDaysIso, todayIso, uid } from "../lib/format";
import type {
  Adherence,
  Alternative,
  CookableResult,
  Missing,
  PantryItem,
  PlanOptionsInput,
  PlanView,
  ProfileInput,
  RecipeDetail,
  ShoppingItem,
  Targets,
  Unit,
} from "../lib/types";
import { type DraftLocal, loadGuest, updateGuest } from "./guestStore";
import { fetchRecipes } from "./shared";
import type { Repo } from "./types";

const bodyBase = (g: ReturnType<typeof loadGuest>, options: PlanOptionsInput) => {
  const p = g.profile;
  if (!p) throw new ApiError(400, "Complete your profile first", "profile_required");
  return {
    profile: { sex: p.sex, age: p.age, heightCm: p.heightCm, weightKg: p.weightKg, activity: p.activity, allergies: p.allergies, dislikedFoods: p.dislikedFoods },
    goal: options.goal,
    days: options.days,
    mealsPerDay: options.mealsPerDay,
    pantryOnly: options.pantryOnly,
    startDate: options.startDate,
    pantry: g.pantry.map((i) => ({ id: i.id, productId: i.productId, quantity: i.quantity, unit: i.unit, expiresAt: i.expiresAt, alwaysHave: i.alwaysHave })),
  };
};

const view = async (): Promise<PlanView | null> => {
  const g = loadGuest();
  if (!g.plan || !g.profile) return null;
  const res = await api<{ plan: PlanView }>("/engine/plan/view", { body: { ...bodyBase(g, g.plan.options), draft: g.plan.draft } });
  return res.plan;
};

const locate = (mealId: string): { dayIndex: number; mealIndex: number } => {
  const m = /^g-(\d+)-(\d+)$/.exec(mealId);
  if (!m) throw new Error("Bad meal id");
  return { dayIndex: Number(m[1]), mealIndex: Number(m[2]) };
};

const stripIds = (d: DraftLocal): DraftLocal => ({
  days: d.days.map((day) => ({ ...day, meals: day.meals.map(({ slot, recipeId, servings, locked, eaten }) => ({ slot, recipeId, servings, locked, eaten })) })),
});

const saveDraft = (draft: DraftLocal, options?: PlanOptionsInput): void => {
  updateGuest((d) => {
    d.plan = { options: options ?? d.plan!.options, draft: stripIds(draft) };
  });
};

const guestAdherence = (plan: PlanView | null): Adherence => {
  const today = todayIso();
  const stats = (plan?.days ?? []).map((d) => ({ date: d.date, total: d.meals.length, eaten: d.meals.filter((m) => m.eaten).length }));
  const past = stats.filter((s) => s.date <= today && s.total > 0).sort((a, b) => a.date.localeCompare(b.date));
  const total = past.reduce((a, s) => a + s.total, 0);
  const eaten = past.reduce((a, s) => a + s.eaten, 0);
  const ok = (d: string): boolean => {
    const s = stats.find((x) => x.date === d);
    return Boolean(s && s.total > 0 && s.eaten / s.total >= 0.5);
  };
  let cursor = today;
  if (!ok(cursor)) cursor = addDaysIso(cursor, -1);
  let streak = 0;
  while (ok(cursor)) {
    streak += 1;
    cursor = addDaysIso(cursor, -1);
  }
  return { overallPercent: total ? Math.round((eaten / total) * 100) : 0, streak, daily: past.slice(-14).map((s) => ({ ...s, percent: Math.round((s.eaten / s.total) * 100) })) };
};

const pantryPayload = (items: PantryItem[]) =>
  items.map((i) => ({ id: i.id, productId: i.productId, quantity: i.quantity, unit: i.unit, expiresAt: i.expiresAt, alwaysHave: i.alwaysHave }));

export const guestRepo: Repo = {
  mode: "guest",
  getProfile: async () => {
    const { profile } = loadGuest();
    if (!profile) return { profile: null, targets: null };
    const { targets } = await api<{ targets: Targets }>("/engine/targets", { body: { ...profile } });
    return { profile, targets };
  },
  saveProfile: async (p: ProfileInput) => {
    updateGuest((d) => {
      d.profile = p;
    });
    const { targets } = await api<{ targets: Targets }>("/engine/targets", { body: { ...p } });
    return { profile: p, targets };
  },
  listPantry: async () => loadGuest().pantry,
  addPantry: async (i) => {
    updateGuest((d) => {
      d.pantry.unshift({ id: uid(), productId: i.product.id, product: i.product, quantity: i.alwaysHave ? 0 : i.quantity, unit: i.unit, expiresAt: i.expiresAt, alwaysHave: i.alwaysHave });
    });
  },
  updatePantry: async (id, patch) => {
    updateGuest((d) => {
      const item = d.pantry.find((x) => x.id === id);
      if (item) Object.assign(item, patch);
    });
  },
  removePantry: async (id) => {
    updateGuest((d) => {
      d.pantry = d.pantry.filter((x) => x.id !== id);
    });
  },
  addPreset: async (preset) => {
    let added = 0;
    updateGuest((d) => {
      const have = new Set(d.pantry.map((p) => p.productId));
      for (const it of preset.items) {
        if (have.has(it.product.id)) continue;
        const unit: Unit = it.product.category === "beverages" || it.product.category === "oils" ? "ML" : it.product.gramsPerPiece && it.product.gramsPerPiece >= 30 ? "PCS" : "G";
        d.pantry.push({
          id: uid(),
          productId: it.product.id,
          product: it.product,
          quantity: it.alwaysHave ? 0 : Math.round((unit === "PCS" ? it.quantity / (it.product.gramsPerPiece || 100) : it.quantity) * 10) / 10,
          unit,
          alwaysHave: Boolean(it.alwaysHave),
          expiresAt: it.expiresInDays ? addDaysIso(todayIso(), it.expiresInDays) : null,
        });
        added += 1;
      }
    });
    return added;
  },
  getPlan: view,
  generatePlan: async (o) => {
    const g = loadGuest();
    const res = await api<{ draft: DraftLocal; plan: PlanView }>("/engine/plan/generate", { body: bodyBase(g, o) });
    saveDraft(res.draft, o);
    updateGuest((d) => {
      d.checked = [];
    });
    return res.plan;
  },
  regenerateDay: async (dayIndex) => {
    const g = loadGuest();
    const res = await api<{ draft: DraftLocal; plan: PlanView }>("/engine/plan/regenerate-day", { body: { ...bodyBase(g, g.plan!.options), draft: g.plan!.draft, dayIndex } });
    saveDraft(res.draft);
    return res.plan;
  },
  alternatives: async (mealId) => {
    const g = loadGuest();
    const { dayIndex, mealIndex } = locate(mealId);
    const res = await api<{ alternatives: Alternative[] }>("/engine/plan/alternatives", { body: { ...bodyBase(g, g.plan!.options), draft: g.plan!.draft, dayIndex, mealIndex } });
    return res.alternatives;
  },
  swapMeal: async (mealId, recipeId) => {
    const g = loadGuest();
    const { dayIndex, mealIndex } = locate(mealId);
    const res = await api<{ draft: DraftLocal; plan: PlanView }>("/engine/plan/swap", { body: { ...bodyBase(g, g.plan!.options), draft: g.plan!.draft, dayIndex, mealIndex, recipeId } });
    saveDraft(res.draft);
    return res.plan;
  },
  patchMeal: async (mealId, patch) => {
    const { dayIndex, mealIndex } = locate(mealId);
    updateGuest((d) => {
      const meal = d.plan?.draft.days.find((x) => x.dayIndex === dayIndex)?.meals[mealIndex];
      if (meal) Object.assign(meal, patch);
    });
    return (await view()) as PlanView;
  },
  deletePlan: async () => {
    updateGuest((d) => {
      d.plan = null;
      d.checked = [];
    });
  },
  getShopping: async () => {
    const g = loadGuest();
    const plan = await view();
    const fromPlan: ShoppingItem[] = (plan?.shopping ?? []).map((s) => ({
      id: `plan-${s.productId}`,
      productId: s.productId,
      name: s.name,
      nameRu: s.nameRu,
      emoji: "",
      category: s.category,
      amount: s.amount,
      unit: s.unit,
      checked: g.checked.includes(s.productId),
      bought: false,
    }));
    const manual: ShoppingItem[] = g.manual.map((m) => ({
      id: m.id,
      productId: m.product.id,
      name: m.product.name,
      nameRu: m.product.nameRu,
      emoji: m.product.emoji,
      category: m.product.category,
      amount: m.amount,
      unit: m.unit,
      checked: m.checked,
      bought: false,
    }));
    updateGuest((d) => {
      d.lastShopping = plan?.shopping ?? [];
    });
    return [...fromPlan, ...manual];
  },
  setShoppingChecked: async (id, checked) => {
    updateGuest((d) => {
      if (id.startsWith("plan-")) {
        const pid = id.slice(5);
        d.checked = checked ? [...new Set([...d.checked, pid])] : d.checked.filter((x) => x !== pid);
      } else {
        const m = d.manual.find((x) => x.id === id);
        if (m) m.checked = checked;
      }
    });
  },
  addShopping: async (product, amount, unit) => {
    updateGuest((d) => {
      d.manual.push({ id: uid(), product, amount, unit, checked: false });
    });
  },
  removeShopping: async (id) => {
    updateGuest((d) => {
      if (id.startsWith("plan-")) d.checked = d.checked.filter((x) => x !== id.slice(5));
      else d.manual = d.manual.filter((x) => x.id !== id);
    });
  },
  buyShopping: async () => {
    const g = loadGuest();
    const items = await guestRepo.getShopping();
    const checked = items.filter((i) => i.checked && i.productId);
    for (const it of checked) {
      let product = g.manual.find((m) => m.id === it.id)?.product;
      if (!product) product = (await api<{ product: import("../lib/types").Product }>(`/products/${it.productId}`)).product;
      const p = product;
      updateGuest((d) => {
        const existing = d.pantry.find((x) => x.productId === p.id && x.unit === it.unit && !x.alwaysHave);
        if (existing) existing.quantity += it.amount;
        else d.pantry.unshift({ id: uid(), productId: p.id, product: p, quantity: it.amount, unit: it.unit, expiresAt: null, alwaysHave: false });
      });
    }
    updateGuest((d) => {
      d.checked = [];
      d.manual = d.manual.filter((m) => !m.checked);
    });
    return checked.length;
  },
  clearBought: async () => undefined,
  getProgress: async () => {
    const g = loadGuest();
    const plan = await view();
    return { weights: [...g.weights].sort((a, b) => a.date.localeCompare(b.date)), adherence: guestAdherence(plan) };
  },
  addWeight: async (weightKg, date) => {
    updateGuest((d) => {
      const existing = d.weights.find((w) => w.date === date);
      if (existing) existing.weightKg = weightKg;
      else d.weights.push({ id: uid(), date, weightKg });
    });
  },
  removeWeight: async (id) => {
    updateGuest((d) => {
      d.weights = d.weights.filter((w) => w.id !== id);
    });
  },
  getWater: async (date) => loadGuest().water[date] ?? 0,
  addWater: async (date, deltaMl) => {
    let ml = 0;
    updateGuest((d) => {
      ml = Math.min(10000, Math.max(0, (d.water[date] ?? 0) + deltaMl));
      d.water[date] = ml;
    });
    return ml;
  },
  favoriteIds: async () => loadGuest().favorites,
  toggleFavorite: async (id) => {
    let on = false;
    updateGuest((d) => {
      on = !d.favorites.includes(id);
      d.favorites = on ? [...d.favorites, id] : d.favorites.filter((x) => x !== id);
    });
    return on;
  },
  recipeMatch: async (recipeId, servings) => {
    const g = loadGuest();
    return api<{ matchPercent: number; missing: Missing[] }>("/engine/match", { body: { recipeId, servings, pantry: pantryPayload(g.pantry) } });
  },
  cook: async (recipeId, servings, planMealId) => {
    const g = loadGuest();
    const res = await api<{ deductions: { id: string; quantity: number }[] }>("/engine/cook", { body: { recipeId, servings, pantry: pantryPayload(g.pantry) } });
    updateGuest((d) => {
      for (const ded of res.deductions) {
        if (ded.quantity <= 0) d.pantry = d.pantry.filter((p) => p.id !== ded.id);
        else {
          const item = d.pantry.find((p) => p.id === ded.id);
          if (item) item.quantity = ded.quantity;
        }
      }
      if (planMealId) {
        const m = /^g-(\d+)-(\d+)$/.exec(planMealId);
        if (m) {
          const meal = d.plan?.draft.days.find((x) => x.dayIndex === Number(m[1]))?.meals[Number(m[2])];
          if (meal) meal.eaten = true;
        }
      }
    });
  },
  cookable: async () => {
    const g = loadGuest();
    const res = await api<{ results: CookableResult[] }>("/engine/cookable", {
      body: { pantry: pantryPayload(g.pantry), allergies: g.profile?.allergies ?? [], dislikedFoods: g.profile?.dislikedFoods ?? [], goal: g.profile?.goal },
    });
    return res.results;
  },
  listRecipes: async (f) => {
    const g = loadGuest();
    if (!f.favorites) return fetchRecipes({ ...f, excludeAllergens: f.excludeAllergens ?? g.profile?.allergies });
    if (!g.favorites.length) return { recipes: [], total: 0 };
    const res = await api<{ recipes: import("../lib/types").RecipeSummary[] }>("/recipes/summaries", { body: { ids: g.favorites } });
    return { recipes: res.recipes.map((r) => ({ ...r, favorite: true })), total: res.recipes.length };
  },
  getRecipe: async (id) => {
    const res = await api<{ recipe: RecipeDetail }>(`/recipes/${id}`);
    return { recipe: res.recipe, favorite: loadGuest().favorites.includes(id) };
  },
  updateRecipe: async () => {
    throw new ApiError(401, "Sign in to edit recipes", "unauthorized");
  },
  deleteRecipe: async () => {
    throw new ApiError(401, "Sign in to delete recipes", "unauthorized");
  },
  generateRecipe: async () => {
    throw new ApiError(401, "Sign in to generate recipes with AI", "unauthorized");
  },
  exportData: async () => {
    const g = loadGuest();
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      profile: g.profile,
      pantry: g.pantry.map((p) => ({ product: p.product.name, quantity: p.quantity, unit: p.unit, expiresAt: p.expiresAt, alwaysHave: p.alwaysHave })),
      weights: g.weights.map((w) => ({ date: w.date, weightKg: w.weightKg })),
      favorites: [] as string[],
      recipes: [] as unknown[],
    };
  },
  importData: async (data) => {
    const d = data as { profile?: ProfileInput | null; pantry?: { product: string; quantity: number; unit: Unit; expiresAt?: string | null; alwaysHave?: boolean }[]; weights?: { date: string; weightKg: number }[] };
    const pantry: PantryItem[] = [];
    for (const p of d.pantry ?? []) {
      const res = await api<{ products: import("../lib/types").Product[] }>("/products/search", { query: { q: p.product, limit: 5 } });
      const product = res.products.find((x) => x.name.toLowerCase() === p.product.toLowerCase());
      if (product) pantry.push({ id: uid(), productId: product.id, product, quantity: p.quantity, unit: p.unit, expiresAt: p.expiresAt ?? null, alwaysHave: Boolean(p.alwaysHave) });
    }
    updateGuest((g) => {
      if (d.profile) g.profile = d.profile;
      if (pantry.length) g.pantry = pantry;
      if (d.weights) g.weights = d.weights.map((w) => ({ id: uid(), date: w.date, weightKg: w.weightKg }));
    });
  },
};
