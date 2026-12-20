import { daysBetween } from "./dates.js";
import type { Missing, PantryEntry, PlannerIngredient, PlannerRecipe } from "./types.js";

export interface Stock {
  grams: number;
  expiresAt: string | null;
  alwaysHave: boolean;
}

export type VirtualPantry = Map<string, Stock>;

export const buildPantry = (entries: PantryEntry[]): VirtualPantry => {
  const map: VirtualPantry = new Map();
  for (const e of entries) {
    const cur = map.get(e.productId);
    const exp = e.expiresAt ? e.expiresAt.slice(0, 10) : null;
    if (!cur) {
      map.set(e.productId, { grams: e.alwaysHave ? 0 : e.grams, expiresAt: exp, alwaysHave: e.alwaysHave });
      continue;
    }
    cur.grams += e.alwaysHave ? 0 : e.grams;
    cur.alwaysHave = cur.alwaysHave || e.alwaysHave;
    if (exp && (!cur.expiresAt || exp < cur.expiresAt)) cur.expiresAt = exp;
  }
  return map;
};

export const clonePantry = (p: VirtualPantry): VirtualPantry => {
  const m: VirtualPantry = new Map();
  for (const [k, v] of p) m.set(k, { ...v });
  return m;
};

export const isFree = (ing: PlannerIngredient): boolean => ing.name === "Water";

export const availableGrams = (p: VirtualPantry, productId: string, date: string): number => {
  const s = p.get(productId);
  if (!s) return 0;
  if (s.alwaysHave) return Number.POSITIVE_INFINITY;
  if (s.expiresAt && s.expiresAt < date.slice(0, 10)) return 0;
  return s.grams;
};

export const daysLeft = (p: VirtualPantry, productId: string, date: string): number | null => {
  const s = p.get(productId);
  if (!s || s.alwaysHave || !s.expiresAt || s.grams <= 0) return null;
  return daysBetween(date, s.expiresAt);
};

export const scaleFactor = (recipe: PlannerRecipe, servings: number): number =>
  servings / Math.max(1, recipe.servings);

export interface Coverage {
  match: number;
  missing: Missing[];
  expiring: number;
  maxServings: number;
}

export const evaluateCoverage = (
  recipe: PlannerRecipe,
  servings: number,
  pantry: VirtualPantry,
  date: string,
): Coverage => {
  const f = scaleFactor(recipe, servings);
  const missing: Missing[] = [];
  let covered = 0;
  let counted = 0;
  let expiring = 0;
  let maxServings = Number.POSITIVE_INFINITY;
  for (const ing of recipe.ingredients) {
    if (isFree(ing)) continue;
    counted += 1;
    const need = ing.grams * f;
    const avail = availableGrams(pantry, ing.productId, date);
    covered += Math.min(1, avail / Math.max(need, 0.0001));
    const perServing = ing.grams / Math.max(1, recipe.servings);
    if (Number.isFinite(avail)) maxServings = Math.min(maxServings, avail / Math.max(perServing, 0.0001));
    else if (!Number.isFinite(avail)) maxServings = Math.min(maxServings, Number.POSITIVE_INFINITY);
    if (avail < need - 0.5) {
      missing.push({
        productId: ing.productId,
        name: ing.name,
        nameRu: ing.nameRu,
        category: ing.category,
        gramsPerPiece: ing.gramsPerPiece,
        grams: Math.round((need - (Number.isFinite(avail) ? avail : 0)) * 10) / 10,
      });
    }
    const left = daysLeft(pantry, ing.productId, date);
    if (left !== null && left >= 0 && left <= 3 && avail > 0) {
      const used = Math.min(1, Math.min(need, avail) / Math.max(avail, 0.0001));
      expiring += Math.sqrt(used) / (1 + 0.5 * left);
    }
  }
  return {
    match: counted === 0 ? 1 : covered / counted,
    missing,
    expiring: Math.min(1, expiring),
    maxServings,
  };
};

export const consume = (pantry: VirtualPantry, recipe: PlannerRecipe, servings: number): void => {
  const f = scaleFactor(recipe, servings);
  for (const ing of recipe.ingredients) {
    const s = pantry.get(ing.productId);
    if (!s || s.alwaysHave) continue;
    s.grams = Math.max(0, s.grams - ing.grams * f);
  }
};
