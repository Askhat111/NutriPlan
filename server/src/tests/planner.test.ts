import { describe, expect, it } from "vitest";
import { analyzePlan, buildShoppingList } from "../services/planner/analysis.js";
import { generatePlan, isEligible, slotLayout, suggestAlternatives } from "../services/planner/generator.js";
import { scoreRecipe, WEIGHTS } from "../services/planner/scoring.js";
import { buildPantry } from "../services/planner/pantry.js";
import type { PantryEntry, PlanOptions } from "../services/planner/types.js";
import { ing, pool, recipe, targets } from "./fixtures.js";

const baseOpts = (over: Partial<PlanOptions> = {}): PlanOptions => ({
  goal: "MAINTENANCE",
  days: 5,
  mealsPerDay: 3,
  pantryOnly: false,
  allergies: [],
  dislikedFoods: [],
  targets,
  startDate: "2026-01-05",
  seed: 3,
  ...over,
});

describe("slotLayout", () => {
  it("sums to 1 for every meals-per-day setting", () => {
    for (let n = 1; n <= 6; n += 1) {
      const total = slotLayout(n).reduce((a, s) => a + s.share, 0);
      expect(total).toBeCloseTo(1, 5);
      expect(slotLayout(n)).toHaveLength(n);
    }
  });
});

describe("isEligible", () => {
  it("rejects recipes with allergens", () => {
    const r = recipe("x", { ingredients: [ing("Milk", 100, { allergens: ["dairy"] })] });
    expect(isEligible(r, { goal: "MAINTENANCE", allergies: ["dairy"], dislikedFoods: [] })).toBe(false);
    expect(isEligible(r, { goal: "MAINTENANCE", allergies: ["nuts"], dislikedFoods: [] })).toBe(true);
  });

  it("rejects disliked foods by ingredient or title", () => {
    const r = recipe("Mushroom soup", { ingredients: [ing("Mushrooms", 100)] });
    expect(isEligible(r, { goal: "MAINTENANCE", allergies: [], dislikedFoods: ["mushroom"] })).toBe(false);
  });

  it("requires vegetarian tag for the vegetarian goal", () => {
    const veg = recipe("v", { tags: ["vegetarian"] });
    const meat = recipe("m", { tags: [] });
    expect(isEligible(veg, { goal: "VEGETARIAN", allergies: [], dislikedFoods: [] })).toBe(true);
    expect(isEligible(meat, { goal: "VEGETARIAN", allergies: [], dislikedFoods: [] })).toBe(false);
  });
});

describe("scoreRecipe", () => {
  const ctxBase = {
    slot: "LUNCH" as const,
    slotTarget: { kcal: 600, protein: 40, fat: 20, carbs: 70 },
    goal: "MAINTENANCE" as const,
    date: "2026-01-05",
    dayIndex: 0,
    usage: new Map(),
    pantryOnly: false,
  };

  it("prefers recipes covered by the pantry", () => {
    const a = recipe("a");
    const b = recipe("b");
    const pantry = buildPantry([
      { productId: "p-a-a", grams: 500, alwaysHave: false },
      { productId: "p-a-b", grams: 500, alwaysHave: false },
    ]);
    const sa = scoreRecipe(a, { ...ctxBase, pantry })!;
    const sb = scoreRecipe(b, { ...ctxBase, pantry })!;
    expect(sa.score).toBeGreaterThan(sb.score);
    expect(sa.match).toBe(1);
  });

  it("boosts recipes that use soon-to-expire products", () => {
    const a = recipe("a");
    const b = recipe("b");
    const pantry = buildPantry([
      { productId: "p-a-a", grams: 500, expiresAt: "2026-01-06", alwaysHave: false },
      { productId: "p-a-b", grams: 500, alwaysHave: false },
      { productId: "p-b-a", grams: 500, expiresAt: "2026-02-20", alwaysHave: false },
      { productId: "p-b-b", grams: 500, alwaysHave: false },
    ]);
    const sa = scoreRecipe(a, { ...ctxBase, pantry })!;
    const sb = scoreRecipe(b, { ...ctxBase, pantry })!;
    expect(sa.breakdown.expiring).toBeGreaterThan(sb.breakdown.expiring);
    expect(sa.score - sb.score).toBeGreaterThan(WEIGHTS.expiring * 0.2);
  });

  it("penalizes repeats", () => {
    const r = recipe("a");
    const pantry = buildPantry([]);
    const fresh = scoreRecipe(r, { ...ctxBase, pantry })!;
    const repeated = scoreRecipe(r, { ...ctxBase, pantry, dayIndex: 1, usage: new Map([["a", { count: 1, lastDay: 0 }]]) })!;
    expect(repeated.score).toBeLessThan(fresh.score - WEIGHTS.repeat + 1);
  });

  it("rewards goal-matching tags", () => {
    const tagged = recipe("t", { tags: ["maintenance", "high_protein"] });
    const plain = recipe("p", { tags: [] });
    const pantry = buildPantry([]);
    const a = scoreRecipe(tagged, { ...ctxBase, pantry, goal: "HIGH_PROTEIN" })!;
    const b = scoreRecipe(plain, { ...ctxBase, pantry, goal: "HIGH_PROTEIN" })!;
    expect(a.breakdown.goal).toBe(1);
    expect(b.breakdown.goal).toBe(0);
  });

  it("returns null in pantry-only mode when ingredients are missing", () => {
    expect(scoreRecipe(recipe("a"), { ...ctxBase, pantry: buildPantry([]), pantryOnly: true })).toBeNull();
  });

  it("limits servings by pantry stock in pantry-only mode", () => {
    const pantry = buildPantry([
      { productId: "p-a-a", grams: 150, alwaysHave: false },
      { productId: "p-a-b", grams: 150, alwaysHave: false },
    ]);
    const s = scoreRecipe(recipe("a"), { ...ctxBase, pantry, pantryOnly: true })!;
    expect(s.servings).toBeLessThanOrEqual(1.5);
  });
});

describe("generatePlan", () => {
  it("creates the requested number of days and meals", () => {
    const plan = generatePlan({ recipes: pool(), pantry: [], opts: baseOpts() });
    expect(plan.days).toHaveLength(5);
    for (const d of plan.days) expect(d.meals).toHaveLength(3);
  });

  it("fits daily kcal within 5% of the target", () => {
    const plan = generatePlan({ recipes: pool(), pantry: [], opts: baseOpts() });
    const analysis = analyzePlan(plan, pool(), []);
    for (const d of analysis.days) expect(Math.abs(d.totals.kcal - targets.kcal) / targets.kcal).toBeLessThanOrEqual(0.05);
  });

  it("avoids repeating dishes when the pool is large enough", () => {
    const plan = generatePlan({ recipes: pool(), pantry: [], opts: baseOpts({ days: 4 }) });
    const lunches = plan.days.map((d) => d.meals.find((m) => m.slot === "LUNCH")!.recipeId);
    expect(new Set(lunches).size).toBe(lunches.length);
  });

  it("never uses the same recipe twice on a single day", () => {
    const plan = generatePlan({ recipes: pool(), pantry: [], opts: baseOpts({ days: 6, mealsPerDay: 5 }) });
    for (const d of plan.days) {
      const ids = d.meals.map((m) => m.recipeId);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("excludes allergens and disliked foods from the plan", () => {
    const recipes = pool();
    recipes[8] = recipe("m0", { mealSlots: ["LUNCH", "DINNER"], ingredients: [ing("Peanut butter", 30, { allergens: ["peanuts"] })] });
    const plan = generatePlan({ recipes, pantry: [], opts: baseOpts({ allergies: ["peanuts"], days: 10 }) });
    const ids = plan.days.flatMap((d) => d.meals.map((m) => m.recipeId));
    expect(ids).not.toContain("m0");
  });

  it("prefers pantry ingredients and expiring items", () => {
    const recipes = pool();
    const pantry: PantryEntry[] = [
      { productId: "p-m3-a", grams: 1000, expiresAt: "2026-01-06", alwaysHave: false },
      { productId: "p-m3-b", grams: 1000, expiresAt: "2026-01-06", alwaysHave: false },
    ];
    const plan = generatePlan({ recipes, pantry, opts: baseOpts({ days: 2 }) });
    const day0 = plan.days[0].meals.map((m) => m.recipeId);
    const day1 = plan.days[1].meals.map((m) => m.recipeId);
    expect([...day0, ...day1]).toContain("m3");
  });

  it("in pantry-only mode only schedules fully covered recipes", () => {
    const recipes = pool();
    const pantry: PantryEntry[] = ["b2", "m4", "m5"].flatMap((id) => [
      { productId: `p-${id}-a`, grams: 2000, alwaysHave: false },
      { productId: `p-${id}-b`, grams: 2000, alwaysHave: false },
    ]);
    const plan = generatePlan({ recipes, pantry, opts: baseOpts({ pantryOnly: true, days: 1 }) });
    const analysis = analyzePlan(plan, recipes, pantry);
    for (const m of analysis.days[0].meals) {
      expect(m.missing).toHaveLength(0);
      expect(m.matchPercent).toBe(100);
    }
  });

  it("keeps locked meals when regenerating a day", () => {
    const recipes = pool();
    const plan = generatePlan({ recipes, pantry: [], opts: baseOpts({ days: 2 }) });
    plan.days[0].meals[1].locked = true;
    const lockedId = plan.days[0].meals[1].recipeId;
    const next = generatePlan({ recipes, pantry: [], opts: baseOpts({ seed: 99 }), existing: plan, regenerateDays: [0] });
    expect(next.days[0].meals[1].recipeId).toBe(lockedId);
    expect(next.days[0].meals[1].locked).toBe(true);
    expect(next.days[1].meals.map((m) => m.recipeId)).toEqual(plan.days[1].meals.map((m) => m.recipeId));
  });

  it("changes unlocked meals when regenerating a day", () => {
    const recipes = pool();
    const plan = generatePlan({ recipes, pantry: [], opts: baseOpts({ days: 1 }) });
    const next = generatePlan({ recipes, pantry: [], opts: baseOpts({ seed: 11 }), existing: plan, regenerateDays: [0] });
    const before = plan.days[0].meals.map((m) => m.recipeId);
    const after = next.days[0].meals.map((m) => m.recipeId);
    expect(after.some((id, i) => id !== before[i])).toBe(true);
  });

  it("is deterministic for the same seed", () => {
    const a = generatePlan({ recipes: pool(), pantry: [], opts: baseOpts() });
    const b = generatePlan({ recipes: pool(), pantry: [], opts: baseOpts() });
    expect(a).toEqual(b);
  });
});

describe("suggestAlternatives", () => {
  it("suggests different recipes for the slot", () => {
    const recipes = pool();
    const opts = baseOpts({ days: 2 });
    const draft = generatePlan({ recipes, pantry: [], opts });
    const current = draft.days[0].meals[1].recipeId;
    const alts = suggestAlternatives({ recipes, pantry: [], opts, draft, dayIndex: 0, mealIndex: 1 });
    expect(alts.length).toBeGreaterThan(0);
    expect(alts.map((a) => a.recipeId)).not.toContain(current);
  });
});

describe("analysis and shopping", () => {
  it("reports match percent and missing ingredients", () => {
    const r = recipe("r", { ingredients: [ing("Rice", 100), ing("Chicken", 200)] });
    const draft = { days: [{ dayIndex: 0, date: "2026-01-05", meals: [{ slot: "LUNCH" as const, recipeId: "r", servings: 1, locked: false }] }] };
    const analysis = analyzePlan(draft, [r], [{ productId: "p-Rice", grams: 100, alwaysHave: false }]);
    const meal = analysis.days[0].meals[0];
    expect(meal.matchPercent).toBe(50);
    expect(meal.missing).toHaveLength(1);
    expect(meal.missing[0].name).toBe("Chicken");
    expect(meal.missing[0].grams).toBe(200);
  });

  it("subtracts the pantry across the plan and aggregates the shopping list", () => {
    const r = recipe("r", { ingredients: [ing("Rice", 100, { category: "grains" })] });
    const draft = {
      days: [0, 1].map((i) => ({ dayIndex: i, date: `2026-01-0${5 + i}`, meals: [{ slot: "LUNCH" as const, recipeId: "r", servings: 1, locked: false }] })),
    };
    const analysis = analyzePlan(draft, [r], [{ productId: "p-Rice", grams: 130, alwaysHave: false }]);
    const list = buildShoppingList(analysis);
    expect(list).toHaveLength(1);
    expect(list[0].grams).toBe(70);
  });

  it("treats always-have items as available", () => {
    const r = recipe("r", { ingredients: [ing("Salt", 2)] });
    const draft = { days: [{ dayIndex: 0, date: "2026-01-05", meals: [{ slot: "LUNCH" as const, recipeId: "r", servings: 1, locked: false }] }] };
    const analysis = analyzePlan(draft, [r], [{ productId: "p-Salt", grams: 0, alwaysHave: true }]);
    expect(analysis.days[0].meals[0].matchPercent).toBe(100);
    expect(buildShoppingList(analysis)).toHaveLength(0);
  });

  it("ignores expired pantry stock", () => {
    const r = recipe("r", { ingredients: [ing("Milk", 200)] });
    const draft = { days: [{ dayIndex: 0, date: "2026-01-05", meals: [{ slot: "LUNCH" as const, recipeId: "r", servings: 1, locked: false }] }] };
    const analysis = analyzePlan(draft, [r], [{ productId: "p-Milk", grams: 500, expiresAt: "2026-01-01", alwaysHave: false }]);
    expect(analysis.days[0].meals[0].matchPercent).toBe(0);
  });
});
