import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, HttpError, requireUser } from "../lib/http.js";
import { dateString, goalSchema } from "../lib/schemas.js";
import { requireAuth } from "../middleware/auth.js";
import { loadPantryRows, loadPool, makeInputs, today, type PlanSettings } from "../services/context.js";
import { alternativesFor, buildView, createDraft, regenerateDay, swapMeal, type PlanView } from "../services/planService.js";
import type { PlanDraft, PlanOptions, Slot } from "../services/planner/types.js";
import { rowsToEntries } from "../services/pantryOps.js";
import { syncShopping } from "../services/shoppingSync.js";

export const plansRouter = Router();
plansRouter.use(requireAuth);

const planInclude = { days: { include: { meals: { orderBy: { position: "asc" as const } } }, orderBy: { dayIndex: "asc" as const } } };

const loadPlan = async (userId: string, id: string) => {
  const plan = await prisma.mealPlan.findFirst({ where: { id, userId }, include: planInclude });
  if (!plan) throw new HttpError(404, "Plan not found", "not_found");
  return plan;
};

type DbPlan = Awaited<ReturnType<typeof loadPlan>>;

const draftOf = (plan: DbPlan): PlanDraft => ({
  days: plan.days.map((d) => ({
    dayIndex: d.dayIndex,
    date: d.date.toISOString().slice(0, 10),
    meals: d.meals.map((m) => ({ id: m.id, slot: m.slot as Slot, recipeId: m.recipeId, servings: m.servings, locked: m.locked, eaten: m.eaten })),
  })),
});

const contextFor = async (userId: string, plan: DbPlan) => {
  const [profile, pool, pantry] = await Promise.all([prisma.profile.findUnique({ where: { userId } }), loadPool(userId), loadPantryRows(userId)]);
  const opts: PlanOptions = {
    goal: plan.goal,
    days: plan.days.length,
    mealsPerDay: plan.mealsPerDay,
    pantryOnly: plan.pantryOnly,
    allergies: profile?.allergies ?? [],
    dislikedFoods: profile?.dislikedFoods ?? [],
    targets: { kcal: plan.targetKcal, protein: plan.targetProtein, fat: plan.targetFat, carbs: plan.targetCarbs },
    startDate: plan.startDate.toISOString().slice(0, 10),
    seed: Date.now() % 100000,
  };
  const inputs = { recipes: pool.planner, pantry: rowsToEntries(pantry), opts };
  return { inputs, pool };
};

const viewOf = async (userId: string, planId: string): Promise<PlanView> => {
  const plan = await loadPlan(userId, planId);
  const { inputs, pool } = await contextFor(userId, plan);
  return buildView(inputs, draftOf(plan), pool.summaries, { id: plan.id, dayIds: new Map(plan.days.map((d) => [d.dayIndex, d.id])) });
};

const persistDraftDay = async (planId: string, dayIndex: number, draft: PlanDraft): Promise<void> => {
  const day = await prisma.planDay.findUniqueOrThrow({ where: { planId_dayIndex: { planId, dayIndex } }, include: { meals: true } });
  const target = draft.days.find((d) => d.dayIndex === dayIndex);
  if (!target) return;
  const keepIds = new Set(target.meals.map((m) => m.id).filter((x): x is string => Boolean(x)));
  await prisma.$transaction([
    prisma.planMeal.deleteMany({ where: { dayId: day.id, id: { notIn: [...keepIds] } } }),
    ...target.meals.map((m, position) =>
      m.id && day.meals.some((x) => x.id === m.id)
        ? prisma.planMeal.update({ where: { id: m.id }, data: { slot: m.slot, recipeId: m.recipeId, servings: m.servings, locked: m.locked, eaten: m.eaten ?? false, position } })
        : prisma.planMeal.create({ data: { dayId: day.id, slot: m.slot, recipeId: m.recipeId, servings: m.servings, locked: m.locked, eaten: false, position } }),
    ),
  ]);
};

const createSchema = z.object({
  goal: goalSchema.optional(),
  days: z.coerce.number().int().min(1).max(14).default(7),
  mealsPerDay: z.coerce.number().int().min(1).max(6).optional(),
  pantryOnly: z.boolean().default(false),
  startDate: dateString.optional(),
});

plansRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const body = createSchema.parse(req.body);
    const profile = await prisma.profile.findUnique({ where: { userId } });
    if (!profile) throw new HttpError(400, "Complete your profile first", "profile_required");
    const goal = body.goal ?? profile.goal;
    const settings: PlanSettings = {
      goal,
      days: body.days,
      mealsPerDay: body.mealsPerDay ?? profile.mealsPerDay,
      pantryOnly: body.pantryOnly,
      startDate: body.startDate ?? today(),
      allergies: profile.allergies,
      dislikedFoods: profile.dislikedFoods,
      body: profile,
      seed: Date.now() % 100000,
    };
    const [pool, pantry] = await Promise.all([loadPool(userId), loadPantryRows(userId)]);
    const inputs = makeInputs(pool, pantry, settings);
    const draft = createDraft(inputs);
    if (draft.days.every((d) => d.meals.length === 0)) {
      throw new HttpError(422, "No recipes match your filters. Try disabling pantry-only mode.", "no_recipes");
    }
    const plan = await prisma.mealPlan.create({
      data: {
        userId,
        goal,
        mealsPerDay: settings.mealsPerDay,
        pantryOnly: settings.pantryOnly,
        targetKcal: inputs.opts.targets.kcal,
        targetProtein: inputs.opts.targets.protein,
        targetFat: inputs.opts.targets.fat,
        targetCarbs: inputs.opts.targets.carbs,
        startDate: new Date(settings.startDate),
        days: {
          create: draft.days.map((d) => ({
            dayIndex: d.dayIndex,
            date: new Date(d.date),
            meals: { create: d.meals.map((m, position) => ({ slot: m.slot, recipeId: m.recipeId, servings: m.servings, locked: m.locked, position })) },
          })),
        },
      },
    });
    await syncShopping(userId, plan.id);
    res.status(201).json({ plan: await viewOf(userId, plan.id) });
  }),
);

plansRouter.get(
  "/current",
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const latest = await prisma.mealPlan.findFirst({ where: { userId }, orderBy: { createdAt: "desc" }, select: { id: true } });
    res.json({ plan: latest ? await viewOf(userId, latest.id) : null });
  }),
);

plansRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    res.json({ plan: await viewOf(requireUser(req), String(req.params.id)) });
  }),
);

plansRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const r = await prisma.mealPlan.deleteMany({ where: { id: String(req.params.id), userId: requireUser(req) } });
    if (r.count === 0) throw new HttpError(404, "Plan not found", "not_found");
    res.status(204).end();
  }),
);

plansRouter.post(
  "/:id/days/:dayIndex/regenerate",
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const plan = await loadPlan(userId, String(req.params.id));
    const dayIndex = z.coerce.number().int().min(0).max(13).parse(req.params.dayIndex);
    const { inputs } = await contextFor(userId, plan);
    const draft = regenerateDay(inputs, draftOf(plan), dayIndex);
    await persistDraftDay(plan.id, dayIndex, draft);
    await syncShopping(userId, plan.id);
    res.json({ plan: await viewOf(userId, plan.id) });
  }),
);

const findMeal = (plan: DbPlan, mealId: string) => {
  for (const d of plan.days) {
    const idx = d.meals.findIndex((m) => m.id === mealId);
    if (idx >= 0) return { day: d, mealIndex: idx, meal: d.meals[idx] };
  }
  throw new HttpError(404, "Meal not found", "not_found");
};

plansRouter.get(
  "/:id/meals/:mealId/alternatives",
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const plan = await loadPlan(userId, String(req.params.id));
    const { day, mealIndex } = findMeal(plan, String(req.params.mealId));
    const { inputs, pool } = await contextFor(userId, plan);
    const alts = alternativesFor(inputs, draftOf(plan), day.dayIndex, mealIndex);
    res.json({ alternatives: alts.map((a) => ({ ...a, recipe: pool.summaries.get(a.recipeId) })).filter((a) => a.recipe) });
  }),
);

plansRouter.post(
  "/:id/meals/:mealId/swap",
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const body = z.object({ recipeId: z.string(), servings: z.number().min(0.25).max(6).optional() }).parse(req.body);
    const plan = await loadPlan(userId, String(req.params.id));
    const { day, mealIndex } = findMeal(plan, String(req.params.mealId));
    const { inputs } = await contextFor(userId, plan);
    if (!inputs.recipes.some((r) => r.id === body.recipeId)) throw new HttpError(404, "Recipe not found", "not_found");
    const draft = swapMeal(inputs, draftOf(plan), day.dayIndex, mealIndex, body.recipeId, body.servings);
    await persistDraftDay(plan.id, day.dayIndex, draft);
    await syncShopping(userId, plan.id);
    res.json({ plan: await viewOf(userId, plan.id) });
  }),
);

plansRouter.patch(
  "/:id/meals/:mealId",
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const body = z.object({ locked: z.boolean().optional(), eaten: z.boolean().optional(), servings: z.number().min(0.25).max(6).optional() }).parse(req.body);
    const plan = await loadPlan(userId, String(req.params.id));
    const { meal } = findMeal(plan, String(req.params.mealId));
    await prisma.planMeal.update({
      where: { id: meal.id },
      data: {
        ...(body.locked !== undefined ? { locked: body.locked } : {}),
        ...(body.servings !== undefined ? { servings: body.servings } : {}),
        ...(body.eaten !== undefined ? { eaten: body.eaten, eatenAt: body.eaten ? new Date() : null } : {}),
      },
    });
    if (body.servings !== undefined) await syncShopping(userId, plan.id);
    res.json({ plan: await viewOf(userId, plan.id) });
  }),
);
