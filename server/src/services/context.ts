import { AsyncLocalStorage } from "node:async_hooks";
import type { RequestHandler } from "express";
import { prisma } from "../db.js";
import type { UnitCode } from "../lib/units.js";
import { calcTargets, type GoalCode } from "./nutrition.js";
import type { PlanOptions, PlannerRecipe } from "./planner/types.js";
import { rowsToEntries, type PantryRow } from "./pantryOps.js";
import { loadRecipes, toPlanner, toSummary, type RecipeSummary } from "./recipeRepo.js";
import type { PlanInputs } from "./planService.js";

export const loadPantryRows = async (userId: string): Promise<PantryRow[]> => {
  const items = await prisma.pantryItem.findMany({ where: { userId }, include: { product: true } });
  return items.map((i) => ({
    id: i.id,
    productId: i.productId,
    quantity: i.quantity,
    unit: i.unit as UnitCode,
    expiresAt: i.expiresAt ? i.expiresAt.toISOString().slice(0, 10) : null,
    alwaysHave: i.alwaysHave,
    gramsPerPiece: i.product.gramsPerPiece,
  }));
};

export interface ClientPantryItem {
  id?: string;
  productId: string;
  quantity: number;
  unit: UnitCode;
  expiresAt?: string | null;
  alwaysHave?: boolean;
}

export const rowsFromClient = async (items: ClientPantryItem[]): Promise<PantryRow[]> => {
  const ids = [...new Set(items.map((i) => i.productId))];
  const products = await prisma.product.findMany({ where: { id: { in: ids } }, select: { id: true, gramsPerPiece: true } });
  const gpp = new Map(products.map((p) => [p.id, p.gramsPerPiece]));
  return items
    .filter((i) => gpp.has(i.productId))
    .map((i, idx) => ({
      id: i.id ?? `p${idx}`,
      productId: i.productId,
      quantity: i.quantity,
      unit: i.unit,
      expiresAt: i.expiresAt ?? null,
      alwaysHave: Boolean(i.alwaysHave),
      gramsPerPiece: gpp.get(i.productId) ?? null,
    }));
};

export interface RecipePool {
  planner: PlannerRecipe[];
  summaries: Map<string, RecipeSummary>;
}

export const loadPool = async (userId?: string): Promise<RecipePool> => {
  const rows = await loadRecipes(userId);
  return { planner: rows.map(toPlanner), summaries: new Map(rows.map((r) => [r.id, toSummary(r)])) };
};

export interface PlanSettings {
  goal: GoalCode;
  days: number;
  mealsPerDay: number;
  pantryOnly: boolean;
  startDate: string;
  allergies: string[];
  dislikedFoods: string[];
  body: { sex: "MALE" | "FEMALE"; age: number; heightCm: number; weightKg: number; activity: "SEDENTARY" | "LIGHT" | "MODERATE" | "ACTIVE" | "VERY_ACTIVE" };
  seed?: number;
}

export const makeInputs = (pool: RecipePool, pantry: PantryRow[], s: PlanSettings): PlanInputs => {
  const t = calcTargets(s.body, s.goal);
  const opts: PlanOptions = {
    goal: s.goal,
    days: s.days,
    mealsPerDay: s.mealsPerDay,
    pantryOnly: s.pantryOnly,
    allergies: s.allergies,
    dislikedFoods: s.dislikedFoods,
    targets: { kcal: t.kcal, protein: t.protein, fat: t.fat, carbs: t.carbs },
    startDate: s.startDate,
    seed: s.seed,
  };
  return { recipes: pool.planner, pantry: rowsToEntries(pantry), opts };
};

const clientDate = new AsyncLocalStorage<string>();
const DAY_MS = 86_400_000;

export const withClientDate: RequestHandler = (req, _res, next) => {
  const value = req.get("x-local-date");
  const plausible = value !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(value) && Math.abs(Date.parse(value) - Date.now()) < 2 * DAY_MS;
  if (plausible) clientDate.run(value, next);
  else next();
};

export const today = (): string => clientDate.getStore() ?? new Date().toISOString().slice(0, 10);
