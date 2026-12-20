import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, HttpError } from "../lib/http.js";
import { activitySchema, dateString, goalSchema, sexSchema, slotSchema, unitSchema } from "../lib/schemas.js";
import { engineLimiter } from "../middleware/rateLimit.js";
import { loadPool, makeInputs, rowsFromClient, today, type PlanSettings } from "../services/context.js";
import { rankCookable } from "../services/cookable.js";
import { alternativesFor, buildView, createDraft, regenerateDay, swapMeal } from "../services/planService.js";
import { deductForRecipe, rowsToEntries } from "../services/pantryOps.js";
import { buildPantry, evaluateCoverage } from "../services/planner/pantry.js";
import type { PlanDraft } from "../services/planner/types.js";

export const engineRouter = Router();
engineRouter.use(engineLimiter);

const pantryItem = z.object({
  id: z.string().optional(),
  productId: z.string(),
  quantity: z.number().min(0).max(100000),
  unit: unitSchema,
  expiresAt: z.string().nullable().optional(),
  alwaysHave: z.boolean().optional(),
});

const pantryList = z.array(pantryItem).max(300).default([]);

const baseSchema = z.object({
  profile: z.object({
    sex: sexSchema,
    age: z.number().int().min(10).max(100),
    heightCm: z.number().min(100).max(250),
    weightKg: z.number().min(30).max(300),
    activity: activitySchema,
    allergies: z.array(z.string()).max(20).default([]),
    dislikedFoods: z.array(z.string()).max(40).default([]),
  }),
  goal: goalSchema,
  days: z.number().int().min(1).max(14).default(3),
  mealsPerDay: z.number().int().min(1).max(6).default(3),
  pantryOnly: z.boolean().default(false),
  startDate: dateString.optional(),
  pantry: pantryList,
});

const draftSchema = z.object({
  days: z
    .array(
      z.object({
        dayIndex: z.number().int().min(0).max(13),
        date: z.string(),
        meals: z
          .array(
            z.object({
              id: z.string().optional(),
              slot: slotSchema,
              recipeId: z.string(),
              servings: z.number().min(0.25).max(6),
              locked: z.boolean().default(false),
              eaten: z.boolean().optional(),
            }),
          )
          .max(8),
      }),
    )
    .max(14),
});

type Base = z.infer<typeof baseSchema>;

const settingsOf = (b: Base, seed?: number): PlanSettings => ({
  goal: b.goal,
  days: b.days,
  mealsPerDay: b.mealsPerDay,
  pantryOnly: b.pantryOnly,
  startDate: b.startDate ?? today(),
  allergies: b.profile.allergies,
  dislikedFoods: b.profile.dislikedFoods,
  body: { sex: b.profile.sex, age: b.profile.age, heightCm: b.profile.heightCm, weightKg: b.profile.weightKg, activity: b.profile.activity },
  seed,
});

const prepare = async (b: Base, seed?: number) => {
  const pool = await loadPool();
  const rows = await rowsFromClient(b.pantry);
  return { pool, inputs: makeInputs(pool, rows, settingsOf(b, seed)) };
};

engineRouter.post(
  "/plan/generate",
  asyncHandler(async (req, res) => {
    const body = baseSchema.extend({ seed: z.number().int().optional() }).parse(req.body);
    const { pool, inputs } = await prepare(body, body.seed ?? Date.now() % 100000);
    const draft = createDraft(inputs);
    res.json({ draft, plan: buildView(inputs, draft, pool.summaries) });
  }),
);

engineRouter.post(
  "/plan/view",
  asyncHandler(async (req, res) => {
    const body = baseSchema.extend({ draft: draftSchema }).parse(req.body);
    const { pool, inputs } = await prepare(body);
    res.json({ plan: buildView(inputs, body.draft as PlanDraft, pool.summaries) });
  }),
);

engineRouter.post(
  "/plan/regenerate-day",
  asyncHandler(async (req, res) => {
    const body = baseSchema.extend({ draft: draftSchema, dayIndex: z.number().int() }).parse(req.body);
    const { pool, inputs } = await prepare(body, Date.now() % 100000);
    const draft = regenerateDay(inputs, body.draft as PlanDraft, body.dayIndex);
    res.json({ draft, plan: buildView(inputs, draft, pool.summaries) });
  }),
);

engineRouter.post(
  "/plan/alternatives",
  asyncHandler(async (req, res) => {
    const body = baseSchema.extend({ draft: draftSchema, dayIndex: z.number().int(), mealIndex: z.number().int() }).parse(req.body);
    const { pool, inputs } = await prepare(body, Date.now() % 100000);
    const alts = alternativesFor(inputs, body.draft as PlanDraft, body.dayIndex, body.mealIndex);
    res.json({ alternatives: alts.map((a) => ({ ...a, recipe: pool.summaries.get(a.recipeId) })).filter((a) => a.recipe) });
  }),
);

engineRouter.post(
  "/plan/swap",
  asyncHandler(async (req, res) => {
    const body = baseSchema
      .extend({ draft: draftSchema, dayIndex: z.number().int(), mealIndex: z.number().int(), recipeId: z.string(), servings: z.number().optional() })
      .parse(req.body);
    const { pool, inputs } = await prepare(body);
    const draft = swapMeal(inputs, body.draft as PlanDraft, body.dayIndex, body.mealIndex, body.recipeId, body.servings);
    res.json({ draft, plan: buildView(inputs, draft, pool.summaries) });
  }),
);

engineRouter.post(
  "/cookable",
  asyncHandler(async (req, res) => {
    const body = z
      .object({ pantry: pantryList, allergies: z.array(z.string()).default([]), dislikedFoods: z.array(z.string()).default([]), goal: goalSchema.optional() })
      .parse(req.body);
    const pool = await loadPool();
    const rows = await rowsFromClient(body.pantry);
    const ranked = rankCookable(pool.planner, rowsToEntries(rows), { allergies: body.allergies, dislikedFoods: body.dislikedFoods, goal: body.goal });
    res.json({ results: ranked.slice(0, 60).map((c) => ({ ...c, recipe: pool.summaries.get(c.recipeId) })) });
  }),
);

engineRouter.post(
  "/match",
  asyncHandler(async (req, res) => {
    const body = z.object({ recipeId: z.string(), servings: z.number().min(0.25).max(50).optional(), pantry: pantryList }).parse(req.body);
    const pool = await loadPool();
    const recipe = pool.planner.find((r) => r.id === body.recipeId);
    if (!recipe) throw new HttpError(404, "Recipe not found", "not_found");
    const stock = buildPantry(rowsToEntries(await rowsFromClient(body.pantry)));
    const cov = evaluateCoverage(recipe, body.servings ?? recipe.servings, stock, today());
    res.json({ matchPercent: Math.round(cov.match * 100), missing: cov.missing });
  }),
);

engineRouter.post(
  "/cook",
  asyncHandler(async (req, res) => {
    const body = z
      .object({ recipeId: z.string(), servings: z.number().min(0.25).max(50), pantry: z.array(pantryItem.extend({ id: z.string() })).max(300) })
      .parse(req.body);
    const pool = await loadPool();
    const recipe = pool.planner.find((r) => r.id === body.recipeId);
    if (!recipe) throw new HttpError(404, "Recipe not found", "not_found");
    const rows = await rowsFromClient(body.pantry);
    res.json({ deductions: deductForRecipe(rows, recipe, body.servings) });
  }),
);

engineRouter.post(
  "/demo",
  asyncHandler(async (req, res) => {
    const body = baseSchema
      .omit({ pantry: true })
      .extend({ days: z.number().int().min(1).max(3).default(1), pantryNames: z.array(z.string()).max(30).default([]) })
      .parse(req.body);
    const products = body.pantryNames.length
      ? await prisma.product.findMany({ where: { name: { in: body.pantryNames } } })
      : [];
    const pantry = products.map((p) => ({ productId: p.id, quantity: 600, unit: "G" as const, alwaysHave: false }));
    const { pool, inputs } = await prepare({ ...body, pantry }, Date.now() % 100000);
    const draft = createDraft(inputs);
    res.json({ plan: buildView(inputs, draft, pool.summaries) });
  }),
);
