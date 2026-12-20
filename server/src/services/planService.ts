import { defaultUnit, fromGrams, type UnitCode } from "../lib/units.js";
import { analyzePlan, buildShoppingList, type ShoppingLine } from "./planner/analysis.js";
import { balanceDay, generatePlan, slotLayout, suggestAlternatives, type Alternative } from "./planner/generator.js";
import { idealServings } from "./planner/scoring.js";
import { scaleTargets } from "./planner/generator.js";
import type {
  DayTargets,
  DraftDay,
  MealAnalysis,
  PantryEntry,
  PlanAnalysis,
  PlanDraft,
  PlanOptions,
  PlannerRecipe,
} from "./planner/types.js";
import type { RecipeSummary } from "./recipeRepo.js";

export interface PlanInputs {
  recipes: PlannerRecipe[];
  pantry: PantryEntry[];
  opts: PlanOptions;
}

export interface ViewMeal extends MealAnalysis {
  id: string;
  recipe: RecipeSummary | null;
}

export interface ViewDay {
  id?: string;
  dayIndex: number;
  date: string;
  totals: DayTargets;
  meals: ViewMeal[];
}

export interface ShoppingEntry extends ShoppingLine {
  amount: number;
  unit: UnitCode;
}

export const toShoppingEntry = (l: ShoppingLine): ShoppingEntry => {
  const unit = defaultUnit({ category: l.category, gramsPerPiece: l.gramsPerPiece });
  const raw = fromGrams(l.grams, unit, l.gramsPerPiece);
  const amount = unit === "PCS" ? Math.max(1, Math.ceil(raw - 0.05)) : raw > 50 ? Math.ceil(raw / 10) * 10 : Math.ceil(raw);
  return { ...l, unit, amount };
};

export interface PlanView {
  id?: string;
  goal: string;
  mealsPerDay: number;
  pantryOnly: boolean;
  startDate: string;
  targets: DayTargets;
  days: ViewDay[];
  weeklyTotals: DayTargets;
  pantryUsagePercent: number;
  shopping: ShoppingEntry[];
}

export const createDraft = (inputs: PlanInputs): PlanDraft => generatePlan(inputs);

export const regenerateDay = (inputs: PlanInputs, draft: PlanDraft, dayIndex: number): PlanDraft =>
  generatePlan({ ...inputs, existing: draft, regenerateDays: [dayIndex] });

export const alternativesFor = (inputs: PlanInputs, draft: PlanDraft, dayIndex: number, mealIndex: number): Alternative[] =>
  suggestAlternatives({ ...inputs, draft, dayIndex, mealIndex, limit: 8 });

export const swapMeal = (
  inputs: PlanInputs,
  draft: PlanDraft,
  dayIndex: number,
  mealIndex: number,
  recipeId: string,
  servings?: number,
): PlanDraft => {
  const next: PlanDraft = { days: draft.days.map((d) => ({ ...d, meals: d.meals.map((m) => ({ ...m })) })) };
  const day = next.days.find((d) => d.dayIndex === dayIndex);
  const meal = day?.meals[mealIndex];
  const recipe = inputs.recipes.find((r) => r.id === recipeId);
  if (!day || !meal || !recipe) return draft;
  const share = slotLayout(inputs.opts.mealsPerDay).find((l) => l.slot === meal.slot)?.share ?? 0.3;
  meal.recipeId = recipeId;
  meal.servings = servings ?? idealServings(recipe, scaleTargets(inputs.opts.targets, share).kcal);
  meal.eaten = false;
  meal.locked = false;
  return next;
};

export const rebalanceDay = (inputs: PlanInputs, day: DraftDay): void => {
  const byId = new Map(inputs.recipes.map((r) => [r.id, r]));
  balanceDay(day.meals, byId, inputs.opts.targets.kcal, !inputs.opts.pantryOnly);
};

export const buildView = (
  inputs: PlanInputs,
  draft: PlanDraft,
  summaries: Map<string, RecipeSummary>,
  extra: { id?: string; dayIds?: Map<number, string> } = {},
): PlanView => {
  const analysis: PlanAnalysis = analyzePlan(draft, inputs.recipes, inputs.pantry);
  return {
    id: extra.id,
    goal: inputs.opts.goal,
    mealsPerDay: inputs.opts.mealsPerDay,
    pantryOnly: inputs.opts.pantryOnly,
    startDate: inputs.opts.startDate,
    targets: inputs.opts.targets,
    days: analysis.days.map((d) => ({
      id: extra.dayIds?.get(d.dayIndex),
      dayIndex: d.dayIndex,
      date: d.date,
      totals: d.totals,
      meals: d.meals.map((m, i) => ({
        ...m,
        id: m.id ?? `g-${d.dayIndex}-${i}`,
        recipe: summaries.get(m.recipeId) ?? null,
      })),
    })),
    weeklyTotals: analysis.weeklyTotals,
    pantryUsagePercent: analysis.pantryUsagePercent,
    shopping: buildShoppingList(analysis).map(toShoppingEntry),
  };
};
