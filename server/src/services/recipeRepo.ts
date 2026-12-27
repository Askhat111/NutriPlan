import { Prisma } from "@prisma/client";
import { sumNutrients } from "../../prisma/data/nutrients.js";
import { stepRows } from "../../prisma/data/steps.js";
import { prisma } from "../db.js";
import type { PlannerRecipe, Slot } from "./planner/types.js";

export const recipeInclude = { ingredients: { include: { product: true } } } satisfies Prisma.RecipeInclude;

export type DbRecipe = Prisma.RecipeGetPayload<{ include: typeof recipeInclude }>;

export interface RecipeSummary {
  id: string;
  title: string;
  titleRu: string | null;
  emoji: string;
  servings: number;
  timeMinutes: number;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  tags: string[];
  mealSlots: Slot[];
  source: string;
  cuisine: string | null;
  ownerId: string | null;
}

export const toSummary = (r: DbRecipe): RecipeSummary => ({
  id: r.id,
  title: r.title,
  titleRu: r.titleRu,
  emoji: r.emoji,
  servings: r.servings,
  timeMinutes: r.timeMinutes,
  kcal: r.kcal,
  protein: r.protein,
  fat: r.fat,
  carbs: r.carbs,
  tags: r.tags,
  mealSlots: r.mealSlots as Slot[],
  source: r.source,
  cuisine: r.cuisine,
  ownerId: r.ownerId,
});

const translatedSteps = new Map(stepRows.map(([title, ru, kk]) => [title, { ru: ru.split("|"), kk: kk.split("|") }]));

export const toDetail = (r: DbRecipe) => ({
  ...toSummary(r),
  description: r.description,
  steps: r.steps,
  stepsRu: (r.source === "SEED" && translatedSteps.get(r.title)?.ru) || null,
  stepsKk: (r.source === "SEED" && translatedSteps.get(r.title)?.kk) || null,
  nutrients: sumNutrients(
    r.ingredients.map((i) => ({ name: i.product.name, category: i.product.category, grams: i.grams })),
    r.servings,
  ),
  ingredients: r.ingredients.map((i) => ({
    id: i.id,
    productId: i.productId,
    name: i.product.name,
    nameRu: i.product.nameRu,
    emoji: i.product.emoji,
    category: i.product.category,
    allergens: i.product.allergens,
    gramsPerPiece: i.product.gramsPerPiece,
    grams: i.grams,
    amount: i.amount,
    unit: i.unit,
    fromPantry: i.fromPantry,
  })),
});

export const toPlanner = (r: DbRecipe): PlannerRecipe => ({
  id: r.id,
  title: r.title,
  titleRu: r.titleRu,
  emoji: r.emoji,
  servings: r.servings,
  timeMinutes: r.timeMinutes,
  kcal: r.kcal,
  protein: r.protein,
  fat: r.fat,
  carbs: r.carbs,
  tags: r.tags,
  mealSlots: r.mealSlots as Slot[],
  ingredients: r.ingredients.map((i) => ({
    productId: i.productId,
    name: i.product.name,
    nameRu: i.product.nameRu,
    category: i.product.category,
    grams: i.grams,
    isStaple: i.product.isStaple,
    allergens: i.product.allergens,
    gramsPerPiece: i.product.gramsPerPiece,
  })),
});

let seedCache: { at: number; rows: DbRecipe[] } | null = null;

const loadSeed = async (): Promise<DbRecipe[]> => {
  if (seedCache && Date.now() - seedCache.at < 5 * 60 * 1000) return seedCache.rows;
  const rows = await prisma.recipe.findMany({ where: { source: "SEED" }, include: recipeInclude, orderBy: { title: "asc" } });
  seedCache = { at: Date.now(), rows };
  return rows;
};

export const clearRecipeCache = (): void => {
  seedCache = null;
};

export const loadRecipes = async (userId?: string): Promise<DbRecipe[]> => {
  const seed = await loadSeed();
  if (!userId) return seed;
  const own = await prisma.recipe.findMany({ where: { ownerId: userId }, include: recipeInclude, orderBy: { createdAt: "desc" } });
  return [...seed, ...own];
};

export const loadRecipesByIds = async (ids: string[]): Promise<DbRecipe[]> =>
  prisma.recipe.findMany({ where: { id: { in: ids } }, include: recipeInclude });
