import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, HttpError, requireUser } from "../lib/http.js";
import { defaultUnit, fromGrams } from "../lib/units.js";
import { optionalAuth, requireAuth } from "../middleware/auth.js";
import { loadPantryRows } from "../services/context.js";
import { deductForRecipe, rowsToEntries } from "../services/pantryOps.js";
import { rankCookable } from "../services/cookable.js";
import { buildPantry, evaluateCoverage } from "../services/planner/pantry.js";
import { computeMacros, deriveTags } from "../services/recipeUtils.js";
import { clearRecipeCache, loadRecipes, recipeInclude, toDetail, toPlanner, toSummary, type DbRecipe } from "../services/recipeRepo.js";
import { goalSchema, slotSchema } from "../lib/schemas.js";
import { aiRouter } from "./ai.js";

export const recipesRouter = Router();

const csv = z
  .string()
  .optional()
  .transform((v) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : []));

const listQuery = z.object({
  q: z.string().trim().max(80).optional(),
  goal: goalSchema.optional(),
  diet: csv,
  excludeAllergens: csv,
  maxTime: z.coerce.number().int().min(1).max(600).optional(),
  minKcal: z.coerce.number().min(0).optional(),
  maxKcal: z.coerce.number().min(0).optional(),
  slot: slotSchema.optional(),
  ingredients: csv,
  source: z.enum(["SEED", "AI", "USER"]).optional(),
  favorites: z.enum(["0", "1"]).optional(),
  sort: z.enum(["title", "time", "kcal", "match"]).default("title"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
});

const has = (text: string, needle: string): boolean => text.toLowerCase().includes(needle.toLowerCase());

const filterRecipes = (rows: DbRecipe[], q: z.infer<typeof listQuery>, favIds: Set<string>): DbRecipe[] =>
  rows.filter((r) => {
    if (q.q && !(has(r.title, q.q) || (r.titleRu ? has(r.titleRu, q.q) : false) || r.ingredients.some((i) => has(i.product.name, q.q!) || has(i.product.nameRu, q.q!)))) return false;
    if (q.goal && !r.tags.includes(q.goal.toLowerCase())) return false;
    if (q.diet.some((d) => !r.tags.includes(d))) return false;
    if (q.excludeAllergens.length && r.ingredients.some((i) => i.product.allergens.some((a) => q.excludeAllergens.includes(a)))) return false;
    if (q.maxTime && r.timeMinutes > q.maxTime) return false;
    if (q.minKcal !== undefined && r.kcal < q.minKcal) return false;
    if (q.maxKcal !== undefined && r.kcal > q.maxKcal) return false;
    if (q.slot && !r.mealSlots.includes(q.slot)) return false;
    if (q.source && r.source !== q.source) return false;
    if (q.favorites === "1" && !favIds.has(r.id)) return false;
    if (q.ingredients.length && !q.ingredients.every((n) => r.ingredients.some((i) => has(i.product.name, n) || has(i.product.nameRu, n)))) return false;
    return true;
  });

recipesRouter.get(
  "/",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const q = listQuery.parse(req.query);
    const userId = req.userId;
    const all = await loadRecipes(userId);
    const favs = userId ? await prisma.favorite.findMany({ where: { userId }, select: { recipeId: true } }) : [];
    const favIds = new Set(favs.map((f) => f.recipeId));
    const filtered = filterRecipes(all, q, favIds);
    const matches = new Map<string, number>();
    if (userId) {
      const stock = buildPantry(rowsToEntries(await loadPantryRows(userId)));
      const date = new Date().toISOString().slice(0, 10);
      for (const r of filtered) matches.set(r.id, Math.round(evaluateCoverage(toPlanner(r), 1, stock, date).match * 100));
    }
    const sorted = [...filtered].sort((a, b) => {
      if (q.sort === "time") return a.timeMinutes - b.timeMinutes;
      if (q.sort === "kcal") return a.kcal - b.kcal;
      if (q.sort === "match") return (matches.get(b.id) ?? 0) - (matches.get(a.id) ?? 0);
      return a.title.localeCompare(b.title);
    });
    const start = (q.page - 1) * q.limit;
    res.json({
      total: sorted.length,
      page: q.page,
      recipes: sorted.slice(start, start + q.limit).map((r) => ({
        ...toSummary(r),
        favorite: favIds.has(r.id),
        matchPercent: userId ? (matches.get(r.id) ?? 0) : null,
        ingredientNames: r.ingredients.map((i) => ({ name: i.product.name, nameRu: i.product.nameRu })),
      })),
    });
  }),
);

recipesRouter.get(
  "/cookable",
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const profile = await prisma.profile.findUnique({ where: { userId } });
    const all = await loadRecipes(userId);
    const ranked = rankCookable(all.map(toPlanner), rowsToEntries(await loadPantryRows(userId)), {
      allergies: profile?.allergies ?? [],
      dislikedFoods: profile?.dislikedFoods ?? [],
      goal: profile?.goal,
    });
    const byId = new Map(all.map((r) => [r.id, r]));
    const favs = new Set((await prisma.favorite.findMany({ where: { userId } })).map((f) => f.recipeId));
    res.json({
      results: ranked.slice(0, 60).map((c) => ({ ...c, recipe: { ...toSummary(byId.get(c.recipeId)!), favorite: favs.has(c.recipeId) } })),
    });
  }),
);

recipesRouter.use("/generate", aiRouter);

recipesRouter.post(
  "/summaries",
  asyncHandler(async (req, res) => {
    const { ids } = z.object({ ids: z.array(z.string()).max(200) }).parse(req.body);
    const rows = await prisma.recipe.findMany({ where: { id: { in: ids } }, include: recipeInclude });
    res.json({ recipes: rows.map((r) => ({ ...toSummary(r), ingredientNames: r.ingredients.map((i) => ({ name: i.product.name, nameRu: i.product.nameRu })) })) });
  }),
);

recipesRouter.get(
  "/:id",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const r = await prisma.recipe.findUnique({ where: { id: String(req.params.id) }, include: recipeInclude });
    if (!r || (r.ownerId && r.ownerId !== req.userId)) throw new HttpError(404, "Recipe not found", "not_found");
    let favorite = false;
    let match: { matchPercent: number; missing: unknown[] } | null = null;
    if (req.userId) {
      favorite = Boolean(await prisma.favorite.findUnique({ where: { userId_recipeId: { userId: req.userId, recipeId: r.id } } }));
      const stock = buildPantry(rowsToEntries(await loadPantryRows(req.userId)));
      const cov = evaluateCoverage(toPlanner(r), r.servings, stock, new Date().toISOString().slice(0, 10));
      match = { matchPercent: Math.round(cov.match * 100), missing: cov.missing };
    }
    res.json({ recipe: toDetail(r), favorite, match });
  }),
);

recipesRouter.post(
  "/:id/favorite",
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const recipeId = String(req.params.id);
    const recipe = await prisma.recipe.findUnique({ where: { id: recipeId } });
    if (!recipe || (recipe.ownerId && recipe.ownerId !== userId)) throw new HttpError(404, "Recipe not found", "not_found");
    const existing = await prisma.favorite.findUnique({ where: { userId_recipeId: { userId, recipeId } } });
    if (existing) {
      await prisma.favorite.delete({ where: { id: existing.id } });
      res.json({ favorite: false });
      return;
    }
    await prisma.favorite.create({ data: { userId, recipeId } });
    res.json({ favorite: true });
  }),
);

const editSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  titleRu: z.string().trim().max(120).nullable().optional(),
  emoji: z.string().max(8).optional(),
  servings: z.coerce.number().int().min(1).max(20).optional(),
  timeMinutes: z.coerce.number().int().min(1).max(600).optional(),
  steps: z.array(z.string().trim().min(1).max(600)).min(1).max(30).optional(),
  ingredients: z.array(z.object({ productId: z.string(), grams: z.coerce.number().min(0.1).max(5000) })).min(1).max(40).optional(),
});

recipesRouter.patch(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const id = String(req.params.id);
    const body = editSchema.parse(req.body);
    const recipe = await prisma.recipe.findFirst({ where: { id, ownerId: userId }, include: recipeInclude });
    if (!recipe) throw new HttpError(404, "Recipe not found or not editable", "not_found");
    const servings = body.servings ?? recipe.servings;
    const minutes = body.timeMinutes ?? recipe.timeMinutes;
    let macroData = {};
    if (body.ingredients) {
      const products = await prisma.product.findMany({ where: { id: { in: body.ingredients.map((i) => i.productId) } } });
      const byId = new Map(products.map((p) => [p.id, p]));
      const parsed = body.ingredients.map((i) => {
        const p = byId.get(i.productId);
        if (!p) throw new HttpError(400, "Unknown product", "bad_product");
        return { p, grams: i.grams };
      });
      const macros = computeMacros(parsed.map(({ p, grams }) => ({ grams, kcal: p.kcal, protein: p.protein, fat: p.fat, carbs: p.carbs })), servings);
      const tags = deriveTags(parsed.map(({ p, grams }) => ({ grams, category: p.category, name: p.name, allergens: p.allergens })), macros, minutes);
      macroData = { ...macros, tags: [...new Set([...tags, ...recipe.tags.filter((t) => t === "ai")])] };
      await prisma.recipeIngredient.deleteMany({ where: { recipeId: id } });
      await prisma.recipeIngredient.createMany({
        data: parsed.map(({ p, grams }) => {
          const unit = defaultUnit(p);
          return { recipeId: id, productId: p.id, grams, unit, amount: Math.round(fromGrams(grams, unit, p.gramsPerPiece) * 10) / 10 };
        }),
      });
    } else if (body.servings && body.servings !== recipe.servings) {
      const macros = computeMacros(
        recipe.ingredients.map((i) => ({ grams: i.grams, kcal: i.product.kcal, protein: i.product.protein, fat: i.product.fat, carbs: i.product.carbs })),
        servings,
      );
      macroData = macros;
    }
    await prisma.recipe.update({
      where: { id },
      data: {
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.titleRu !== undefined ? { titleRu: body.titleRu } : {}),
        ...(body.emoji ? { emoji: body.emoji } : {}),
        ...(body.servings ? { servings: body.servings } : {}),
        ...(body.timeMinutes ? { timeMinutes: body.timeMinutes } : {}),
        ...(body.steps ? { steps: body.steps } : {}),
        ...macroData,
      },
    });
    clearRecipeCache();
    const fresh = await prisma.recipe.findUniqueOrThrow({ where: { id }, include: recipeInclude });
    res.json({ recipe: toDetail(fresh) });
  }),
);

recipesRouter.delete(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const r = await prisma.recipe.deleteMany({ where: { id: String(req.params.id), ownerId: requireUser(req) } });
    if (r.count === 0) throw new HttpError(404, "Recipe not found or not deletable", "not_found");
    res.status(204).end();
  }),
);

recipesRouter.post(
  "/:id/cook",
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const body = z.object({ servings: z.coerce.number().min(0.25).max(50).default(1), planMealId: z.string().optional() }).parse(req.body);
    const r = await prisma.recipe.findUnique({ where: { id: String(req.params.id) }, include: recipeInclude });
    if (!r || (r.ownerId && r.ownerId !== userId)) throw new HttpError(404, "Recipe not found", "not_found");
    const rows = await loadPantryRows(userId);
    const deductions = deductForRecipe(rows, toPlanner(r), body.servings);
    await prisma.$transaction([
      ...deductions.map((d) =>
        d.quantity <= 0
          ? prisma.pantryItem.delete({ where: { id: d.id } })
          : prisma.pantryItem.update({ where: { id: d.id }, data: { quantity: d.quantity } }),
      ),
      ...(body.planMealId
        ? [prisma.planMeal.updateMany({ where: { id: body.planMealId, day: { plan: { userId } } }, data: { eaten: true, eatenAt: new Date() } })]
        : []),
    ]);
    res.json({ updated: deductions.length });
  }),
);
