import { clamp } from "../../lib/units.js";
import type { GoalCode } from "../nutrition.js";
import { evaluateCoverage, type VirtualPantry } from "./pantry.js";
import type { DayTargets, PlannerRecipe, Slot } from "./types.js";

export const WEIGHTS = {
  coverage: 40,
  expiring: 25,
  macro: 35,
  goal: 15,
  repeat: 60,
  recent: 25,
};

export const MIN_SERVINGS = 0.5;
export const MAX_SERVINGS = 2.5;

export interface UsageInfo {
  count: number;
  lastDay: number;
}

export interface ScoreContext {
  slot: Slot;
  slotTarget: DayTargets;
  goal: GoalCode;
  pantry: VirtualPantry;
  date: string;
  dayIndex: number;
  usage: Map<string, UsageInfo>;
  pantryOnly: boolean;
  jitter?: number;
}

export interface ScoreBreakdown {
  coverage: number;
  expiring: number;
  macro: number;
  goal: number;
  repeat: number;
  jitter: number;
}

export interface ScoredRecipe {
  recipe: PlannerRecipe;
  servings: number;
  score: number;
  breakdown: ScoreBreakdown;
  match: number;
}

const relErr = (actual: number, target: number): number =>
  target <= 0 ? 0 : clamp(Math.abs(actual - target) / target, 0, 1);

export const macroFit = (recipe: PlannerRecipe, servings: number, target: DayTargets): number => {
  const d =
    0.5 * relErr(recipe.kcal * servings, target.kcal) +
    0.2 * relErr(recipe.protein * servings, target.protein) +
    0.15 * relErr(recipe.fat * servings, target.fat) +
    0.15 * relErr(recipe.carbs * servings, target.carbs);
  return 1 - d;
};

export const idealServings = (recipe: PlannerRecipe, slotKcal: number, max = MAX_SERVINGS): number => {
  const raw = slotKcal / Math.max(1, recipe.kcal);
  return Math.round(clamp(raw, MIN_SERVINGS, max) * 10) / 10;
};

export const scoreRecipe = (recipe: PlannerRecipe, ctx: ScoreContext): ScoredRecipe | null => {
  const max = ctx.slot === "SNACK" ? 2 : MAX_SERVINGS;
  let servings = idealServings(recipe, ctx.slotTarget.kcal, max);
  let cov = evaluateCoverage(recipe, servings, ctx.pantry, ctx.date);
  if (ctx.pantryOnly) {
    const feasible = Math.floor(Math.min(servings, cov.maxServings) * 10) / 10;
    if (feasible < MIN_SERVINGS) return null;
    servings = feasible;
    cov = evaluateCoverage(recipe, servings, ctx.pantry, ctx.date);
    if (cov.missing.length > 0) return null;
  }
  const macro = macroFit(recipe, servings, ctx.slotTarget);
  const goalTag = ctx.goal.toLowerCase();
  const goal = recipe.tags.includes(goalTag) ? 1 : 0;
  const used = ctx.usage.get(recipe.id);
  let repeat = 0;
  if (used) {
    repeat = WEIGHTS.repeat * used.count;
    if (ctx.dayIndex - used.lastDay <= 2) repeat += WEIGHTS.recent;
  }
  const jitter = ctx.jitter ?? 0;
  const score =
    WEIGHTS.coverage * cov.match +
    WEIGHTS.expiring * cov.expiring +
    WEIGHTS.macro * macro +
    WEIGHTS.goal * goal -
    repeat +
    jitter;
  return {
    recipe,
    servings,
    score,
    match: cov.match,
    breakdown: { coverage: cov.match, expiring: cov.expiring, macro, goal, repeat, jitter },
  };
};
