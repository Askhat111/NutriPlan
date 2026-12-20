import { clamp } from "../../lib/units.js";
import { addDays, mulberry32 } from "./dates.js";
import { buildPantry, clonePantry, consume, type VirtualPantry } from "./pantry.js";
import { scoreRecipe, type ScoredRecipe, type UsageInfo } from "./scoring.js";
import type { DayTargets, DraftDay, DraftMeal, PantryEntry, PlanDraft, PlanOptions, PlannerRecipe, Slot } from "./types.js";

export interface SlotShare {
  slot: Slot;
  share: number;
}

export const slotLayout = (mealsPerDay: number): SlotShare[] => {
  switch (clamp(Math.round(mealsPerDay), 1, 6)) {
    case 1:
      return [{ slot: "LUNCH", share: 1 }];
    case 2:
      return [
        { slot: "LUNCH", share: 0.5 },
        { slot: "DINNER", share: 0.5 },
      ];
    case 3:
      return [
        { slot: "BREAKFAST", share: 0.28 },
        { slot: "LUNCH", share: 0.38 },
        { slot: "DINNER", share: 0.34 },
      ];
    case 4:
      return [
        { slot: "BREAKFAST", share: 0.25 },
        { slot: "LUNCH", share: 0.33 },
        { slot: "SNACK", share: 0.12 },
        { slot: "DINNER", share: 0.3 },
      ];
    case 5:
      return [
        { slot: "BREAKFAST", share: 0.22 },
        { slot: "SNACK", share: 0.08 },
        { slot: "LUNCH", share: 0.3 },
        { slot: "SNACK", share: 0.1 },
        { slot: "DINNER", share: 0.3 },
      ];
    default:
      return [
        { slot: "BREAKFAST", share: 0.2 },
        { slot: "SNACK", share: 0.08 },
        { slot: "LUNCH", share: 0.27 },
        { slot: "SNACK", share: 0.1 },
        { slot: "DINNER", share: 0.27 },
        { slot: "SNACK", share: 0.08 },
      ];
  }
};

export const scaleTargets = (t: DayTargets, share: number): DayTargets => ({
  kcal: t.kcal * share,
  protein: t.protein * share,
  fat: t.fat * share,
  carbs: t.carbs * share,
});

const includesText = (haystack: string, needle: string): boolean => haystack.toLowerCase().includes(needle);

export const isEligible = (
  r: PlannerRecipe,
  opts: Pick<PlanOptions, "goal" | "allergies" | "dislikedFoods">,
): boolean => {
  const allergies = opts.allergies.map((a) => a.trim().toLowerCase()).filter(Boolean);
  if (allergies.length && r.ingredients.some((i) => i.allergens.some((a) => allergies.includes(a.toLowerCase())))) {
    return false;
  }
  const disliked = opts.dislikedFoods.map((d) => d.trim().toLowerCase()).filter(Boolean);
  if (
    disliked.length &&
    disliked.some(
      (d) =>
        r.ingredients.some((i) => includesText(i.name, d) || includesText(i.nameRu, d)) ||
        includesText(r.title, d) ||
        (r.titleRu ? includesText(r.titleRu, d) : false),
    )
  ) {
    return false;
  }
  if (opts.goal === "VEGETARIAN" && !r.tags.includes("vegetarian")) return false;
  return true;
};

export const candidatesForSlot = (recipes: PlannerRecipe[], slot: Slot): PlannerRecipe[] => {
  const direct = recipes.filter((r) => r.mealSlots.includes(slot));
  if (direct.length >= 3) return direct;
  if (slot === "SNACK") return [...direct, ...recipes.filter((r) => r.kcal <= 400 && !direct.includes(r))];
  if (slot === "BREAKFAST") return [...direct, ...recipes.filter((r) => r.mealSlots.includes("SNACK") && !direct.includes(r))];
  return [...direct, ...recipes.filter((r) => r.mealSlots.includes("LUNCH") || r.mealSlots.includes("DINNER"))].filter(
    (r, i, arr) => arr.indexOf(r) === i,
  );
};

const recipeMap = (recipes: PlannerRecipe[]): Map<string, PlannerRecipe> => new Map(recipes.map((r) => [r.id, r]));

const bumpUsage = (usage: Map<string, UsageInfo>, id: string, dayIndex: number): void => {
  const cur = usage.get(id);
  usage.set(id, { count: (cur?.count ?? 0) + 1, lastDay: dayIndex });
};

export const balanceDay = (
  meals: DraftMeal[],
  byId: Map<string, PlannerRecipe>,
  target: number,
  allowUpscale: boolean,
): void => {
  for (let iter = 0; iter < 4; iter += 1) {
    let locked = 0;
    let free = 0;
    for (const m of meals) {
      const r = byId.get(m.recipeId);
      if (!r) continue;
      const k = r.kcal * m.servings;
      if (m.locked) locked += k;
      else free += k;
    }
    if (free <= 0) return;
    const total = locked + free;
    if (Math.abs(total - target) / target <= 0.02) return;
    let factor = (target - locked) / free;
    if (!allowUpscale) factor = Math.min(1, factor);
    for (const m of meals) {
      if (m.locked) continue;
      const max = m.slot === "SNACK" ? 2.5 : 3;
      m.servings = Math.round(clamp(m.servings * factor, 0.5, max) * 10) / 10;
    }
  }
};

interface FillArgs {
  day: DraftDay;
  recipes: PlannerRecipe[];
  byId: Map<string, PlannerRecipe>;
  opts: PlanOptions;
  pantry: VirtualPantry;
  usage: Map<string, UsageInfo>;
  rng: () => number;
  avoid?: Set<string>;
}

const fillDay = ({ day, recipes, byId, opts, pantry, usage, rng, avoid }: FillArgs): void => {
  const layout = slotLayout(opts.mealsPerDay);
  const dayPantry = clonePantry(pantry);
  const kept = day.meals.filter((m) => m.locked && byId.has(m.recipeId));
  const remainingKept = [...kept];
  const result: DraftMeal[] = [];
  const chosenToday = new Set<string>();
  for (const m of kept) {
    const r = byId.get(m.recipeId)!;
    consume(dayPantry, r, m.servings);
    chosenToday.add(m.recipeId);
  }
  for (const { slot, share } of layout) {
    const idx = remainingKept.findIndex((m) => m.slot === slot);
    if (idx >= 0) {
      result.push(remainingKept.splice(idx, 1)[0]);
      continue;
    }
    const base = candidatesForSlot(recipes, slot).filter((r) => !chosenToday.has(r.id));
    const slotTarget = scaleTargets(opts.targets, share);
    const pick = (pool: PlannerRecipe[]): ScoredRecipe | null => {
      let top: ScoredRecipe | null = null;
      for (const r of pool) {
        const s = scoreRecipe(r, {
          slot,
          slotTarget,
          goal: opts.goal,
          pantry: dayPantry,
          date: day.date,
          dayIndex: day.dayIndex,
          usage,
          pantryOnly: opts.pantryOnly,
          jitter: rng() * 6,
        });
        if (s && (!top || s.score > top.score)) top = s;
      }
      return top;
    };
    const best = pick(avoid ? base.filter((r) => !avoid.has(r.id)) : base) ?? pick(base);
    if (!best) continue;
    consume(dayPantry, best.recipe, best.servings);
    chosenToday.add(best.recipe.id);
    result.push({ slot, recipeId: best.recipe.id, servings: best.servings, locked: false });
  }
  balanceDay(result, byId, opts.targets.kcal, !opts.pantryOnly);
  day.meals = result;
  for (const m of result) {
    if (!m.locked) bumpUsage(usage, m.recipeId, day.dayIndex);
  }
  for (const m of result) consume(pantry, byId.get(m.recipeId)!, m.servings);
};

export interface GenerateArgs {
  recipes: PlannerRecipe[];
  pantry: PantryEntry[];
  opts: PlanOptions;
  existing?: PlanDraft;
  regenerateDays?: number[];
}

export const generatePlan = ({ recipes, pantry, opts, existing, regenerateDays }: GenerateArgs): PlanDraft => {
  const eligible = recipes.filter((r) => isEligible(r, opts));
  const byId = recipeMap(recipes);
  const rng = mulberry32(opts.seed ?? 1);
  const stock = buildPantry(pantry);
  const usage = new Map<string, UsageInfo>();
  const days: DraftDay[] = [];
  const total = existing ? existing.days.length : clamp(Math.round(opts.days), 1, 14);
  for (let i = 0; i < total; i += 1) {
    const prev = existing?.days.find((d) => d.dayIndex === i);
    const date = prev?.date ?? addDays(opts.startDate, i);
    const regenerate = !existing || !prev || (regenerateDays ?? []).includes(i);
    if (!regenerate && prev) {
      const kept: DraftDay = { dayIndex: i, date, meals: prev.meals.map((m) => ({ ...m })) };
      for (const m of kept.meals) {
        const r = byId.get(m.recipeId);
        if (r) {
          consume(stock, r, m.servings);
          bumpUsage(usage, m.recipeId, i);
        }
      }
      days.push(kept);
      continue;
    }
    const day: DraftDay = { dayIndex: i, date, meals: prev ? prev.meals.map((m) => ({ ...m })) : [] };
    const avoid = prev ? new Set(prev.meals.filter((m) => !m.locked).map((m) => m.recipeId)) : undefined;
    fillDay({ day, recipes: eligible, byId, opts, pantry: stock, usage, rng, avoid });
    days.push(day);
  }
  return { days };
};

export interface Alternative {
  recipeId: string;
  servings: number;
  score: number;
  match: number;
}

export const suggestAlternatives = (
  args: Omit<GenerateArgs, "existing" | "regenerateDays"> & {
    draft: PlanDraft;
    dayIndex: number;
    mealIndex: number;
    limit?: number;
    excludeIds?: string[];
  },
): Alternative[] => {
  const { recipes, pantry, opts, draft, dayIndex, mealIndex } = args;
  const byId = recipeMap(recipes);
  const eligible = recipes.filter((r) => isEligible(r, opts));
  const stock = buildPantry(pantry);
  const usage = new Map<string, UsageInfo>();
  for (const d of draft.days) {
    for (const m of d.meals) {
      bumpUsage(usage, m.recipeId, d.dayIndex);
      if (d.dayIndex < dayIndex) {
        const r = byId.get(m.recipeId);
        if (r) consume(stock, r, m.servings);
      }
    }
  }
  const day = draft.days.find((d) => d.dayIndex === dayIndex);
  const meal = day?.meals[mealIndex];
  if (!day || !meal) return [];
  const layout = slotLayout(opts.mealsPerDay);
  const share = layout.find((l) => l.slot === meal.slot)?.share ?? 1 / Math.max(1, day.meals.length);
  const slotTarget = scaleTargets(opts.targets, share);
  const taken = new Set([...day.meals.map((m) => m.recipeId), ...(args.excludeIds ?? [])]);
  const rng = mulberry32(opts.seed ?? 7);
  const out: ScoredRecipe[] = [];
  for (const r of candidatesForSlot(eligible, meal.slot)) {
    if (taken.has(r.id)) continue;
    const s = scoreRecipe(r, {
      slot: meal.slot,
      slotTarget,
      goal: opts.goal,
      pantry: stock,
      date: day.date,
      dayIndex,
      usage,
      pantryOnly: opts.pantryOnly,
      jitter: rng() * 3,
    });
    if (s) out.push(s);
  }
  out.sort((a, b) => b.score - a.score);
  return out.slice(0, args.limit ?? 6).map((s) => ({
    recipeId: s.recipe.id,
    servings: s.servings,
    score: Math.round(s.score * 10) / 10,
    match: Math.round(s.match * 100),
  }));
};
