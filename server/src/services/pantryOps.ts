import { fromGrams, toGrams, type UnitCode } from "../lib/units.js";
import type { PantryEntry, PlannerRecipe } from "./planner/types.js";

export interface PantryRow {
  id: string;
  productId: string;
  quantity: number;
  unit: UnitCode;
  expiresAt: string | null;
  alwaysHave: boolean;
  gramsPerPiece: number | null;
}

export const rowsToEntries = (rows: PantryRow[]): PantryEntry[] =>
  rows.map((r) => ({
    productId: r.productId,
    grams: toGrams(r.quantity, r.unit, r.gramsPerPiece),
    expiresAt: r.expiresAt,
    alwaysHave: r.alwaysHave,
  }));

export interface Deduction {
  id: string;
  quantity: number;
}

export const deductForRecipe = (rows: PantryRow[], recipe: PlannerRecipe, servings: number): Deduction[] => {
  const state = new Map(rows.map((r) => [r.id, r.quantity]));
  const factor = servings / Math.max(1, recipe.servings);
  for (const ing of recipe.ingredients) {
    let need = ing.grams * factor;
    const candidates = rows
      .filter((r) => r.productId === ing.productId && !r.alwaysHave)
      .sort((a, b) => (a.expiresAt ?? "9999").localeCompare(b.expiresAt ?? "9999"));
    for (const row of candidates) {
      if (need <= 0) break;
      const haveG = toGrams(state.get(row.id) ?? 0, row.unit, row.gramsPerPiece);
      const take = Math.min(need, haveG);
      const left = haveG - take;
      state.set(row.id, Math.round(fromGrams(left, row.unit, row.gramsPerPiece) * 100) / 100);
      need -= take;
    }
  }
  const out: Deduction[] = [];
  for (const r of rows) {
    const q = state.get(r.id);
    if (q !== undefined && q !== r.quantity) out.push({ id: r.id, quantity: q <= 0.001 ? 0 : q });
  }
  return out;
};
