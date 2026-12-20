import { buildPantry, consume, evaluateCoverage } from "./pantry.js";
import type { DayAnalysis, DayTargets, MealAnalysis, Missing, PantryEntry, PlanAnalysis, PlanDraft, PlannerRecipe } from "./types.js";

const zero = (): DayTargets => ({ kcal: 0, protein: 0, fat: 0, carbs: 0 });

const add = (a: DayTargets, b: DayTargets): void => {
  a.kcal += b.kcal;
  a.protein += b.protein;
  a.fat += b.fat;
  a.carbs += b.carbs;
};

export const analyzePlan = (draft: PlanDraft, recipes: PlannerRecipe[], pantry: PantryEntry[]): PlanAnalysis => {
  const byId = new Map(recipes.map((r) => [r.id, r]));
  const stock = buildPantry(pantry);
  const days: DayAnalysis[] = [];
  const weekly = zero();
  let usedMatch = 0;
  let mealCount = 0;
  for (const d of [...draft.days].sort((a, b) => a.dayIndex - b.dayIndex)) {
    const totals = zero();
    const meals: MealAnalysis[] = [];
    for (const m of d.meals) {
      const r = byId.get(m.recipeId);
      if (!r) continue;
      const cov = evaluateCoverage(r, m.servings, stock, d.date);
      const macros = {
        kcal: Math.round(r.kcal * m.servings),
        protein: Math.round(r.protein * m.servings * 10) / 10,
        fat: Math.round(r.fat * m.servings * 10) / 10,
        carbs: Math.round(r.carbs * m.servings * 10) / 10,
      };
      add(totals, macros);
      usedMatch += cov.match;
      mealCount += 1;
      meals.push({
        id: m.id,
        eaten: m.eaten ?? false,
        slot: m.slot,
        recipeId: m.recipeId,
        servings: m.servings,
        locked: m.locked,
        ...macros,
        matchPercent: Math.round(cov.match * 100),
        missing: cov.missing,
      });
      consume(stock, r, m.servings);
    }
    add(weekly, totals);
    days.push({ dayIndex: d.dayIndex, date: d.date, meals, totals });
  }
  return {
    days,
    weeklyTotals: weekly,
    pantryUsagePercent: mealCount === 0 ? 0 : Math.round((usedMatch / mealCount) * 100),
  };
};

export interface ShoppingLine {
  productId: string;
  name: string;
  nameRu: string;
  category: string;
  gramsPerPiece: number | null;
  grams: number;
}

export const buildShoppingList = (analysis: PlanAnalysis): ShoppingLine[] => {
  const map = new Map<string, ShoppingLine>();
  for (const d of analysis.days) {
    for (const m of d.meals) {
      for (const miss of m.missing as Missing[]) {
        const cur = map.get(miss.productId);
        if (cur) cur.grams += miss.grams;
        else map.set(miss.productId, { ...miss });
      }
    }
  }
  return [...map.values()]
    .map((l) => ({ ...l, grams: Math.max(1, Math.ceil(l.grams)) }))
    .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
};
