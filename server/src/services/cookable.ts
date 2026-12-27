import { today } from "./context.js";
import { isEligible } from "./planner/generator.js";
import { buildPantry, evaluateCoverage } from "./planner/pantry.js";
import type { Missing, PantryEntry, PlannerRecipe } from "./planner/types.js";
import type { GoalCode } from "./nutrition.js";

export interface CookableResult {
  recipeId: string;
  matchPercent: number;
  missing: Missing[];
}

export interface CookableFilter {
  allergies?: string[];
  dislikedFoods?: string[];
  goal?: GoalCode;
  minMatch?: number;
}

export const rankCookable = (recipes: PlannerRecipe[], pantry: PantryEntry[], f: CookableFilter = {}): CookableResult[] => {
  const stock = buildPantry(pantry);
  const date = today();
  const out: (CookableResult & { expiring: number })[] = [];
  for (const r of recipes) {
    if (!isEligible(r, { goal: f.goal ?? "MAINTENANCE", allergies: f.allergies ?? [], dislikedFoods: f.dislikedFoods ?? [] })) continue;
    const cov = evaluateCoverage(r, 1, stock, date);
    const matchPercent = Math.round(cov.match * 100);
    if (matchPercent < (f.minMatch ?? 0)) continue;
    out.push({ recipeId: r.id, matchPercent, missing: cov.missing, expiring: cov.expiring });
  }
  out.sort((a, b) => b.matchPercent - a.matchPercent || b.expiring - a.expiring || a.missing.length - b.missing.length);
  return out.map(({ expiring: _e, ...rest }) => rest);
};
