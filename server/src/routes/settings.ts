import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, HttpError, requireUser } from "../lib/http.js";
import { dateString, profileSchema, unitSchema } from "../lib/schemas.js";
import { requireAuth } from "../middleware/auth.js";
import { clearRecipeCache, recipeInclude } from "../services/recipeRepo.js";
import { computeMacros, deriveTags } from "../services/recipeUtils.js";
import { defaultUnit, fromGrams } from "../lib/units.js";

export const settingsRouter = Router();
settingsRouter.use(requireAuth);

settingsRouter.patch(
  "/",
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const body = z.object({ units: z.enum(["metric", "imperial"]).optional(), language: z.enum(["en", "ru", "kk"]).optional() }).parse(req.body);
    const user = await prisma.user.update({ where: { id: userId }, data: body });
    res.json({ units: user.units, language: user.language });
  }),
);

settingsRouter.get(
  "/export",
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const [user, profile, pantry, weights, favorites, recipes] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: userId } }),
      prisma.profile.findUnique({ where: { userId } }),
      prisma.pantryItem.findMany({ where: { userId }, include: { product: true } }),
      prisma.weightLog.findMany({ where: { userId }, orderBy: { date: "asc" } }),
      prisma.favorite.findMany({ where: { userId }, include: { recipe: { select: { title: true, source: true } } } }),
      prisma.recipe.findMany({ where: { ownerId: userId }, include: recipeInclude }),
    ]);
    res.setHeader("Content-Disposition", 'attachment; filename="nutriplan-export.json"');
    res.json({
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: { units: user.units, language: user.language },
      profile: profile && {
        sex: profile.sex,
        age: profile.age,
        heightCm: profile.heightCm,
        weightKg: profile.weightKg,
        activity: profile.activity,
        goal: profile.goal,
        allergies: profile.allergies,
        dislikedFoods: profile.dislikedFoods,
        mealsPerDay: profile.mealsPerDay,
      },
      pantry: pantry.map((p) => ({
        product: p.product.name,
        quantity: p.quantity,
        unit: p.unit,
        expiresAt: p.expiresAt ? p.expiresAt.toISOString().slice(0, 10) : null,
        alwaysHave: p.alwaysHave,
      })),
      weights: weights.map((w) => ({ date: w.date.toISOString().slice(0, 10), weightKg: w.weightKg })),
      favorites: favorites.map((f) => f.recipe.title),
      recipes: recipes.map((r) => ({
        title: r.title,
        titleRu: r.titleRu,
        emoji: r.emoji,
        servings: r.servings,
        timeMinutes: r.timeMinutes,
        steps: r.steps,
        source: r.source,
        ingredients: r.ingredients.map((i) => ({ product: i.product.name, grams: i.grams, fromPantry: i.fromPantry })),
      })),
    });
  }),
);

const importSchema = z.object({
  version: z.literal(1),
  settings: z.object({ units: z.enum(["metric", "imperial"]), language: z.enum(["en", "ru", "kk"]) }).partial().optional(),
  profile: profileSchema.nullable().optional(),
  pantry: z
    .array(z.object({ product: z.string(), quantity: z.number().min(0), unit: unitSchema, expiresAt: dateString.nullable().optional(), alwaysHave: z.boolean().default(false) }))
    .max(500)
    .default([]),
  weights: z.array(z.object({ date: dateString, weightKg: z.number().min(30).max(400) })).max(5000).default([]),
  favorites: z.array(z.string()).max(1000).default([]),
  recipes: z
    .array(
      z.object({
        title: z.string().min(1).max(120),
        titleRu: z.string().nullable().optional(),
        emoji: z.string().max(8).optional(),
        servings: z.number().int().min(1).max(20),
        timeMinutes: z.number().int().min(1).max(600),
        steps: z.array(z.string()).min(1).max(30),
        source: z.enum(["AI", "USER", "SEED"]).default("USER"),
        ingredients: z.array(z.object({ product: z.string(), grams: z.number().min(0.1), fromPantry: z.boolean().default(false) })).min(1).max(40),
      }),
    )
    .max(300)
    .default([]),
});

settingsRouter.post(
  "/import",
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const data = importSchema.parse(req.body);
    const products = await prisma.product.findMany();
    const byName = new Map(products.map((p) => [p.name, p]));
    const summary = { pantry: 0, weights: 0, favorites: 0, recipes: 0 };

    if (data.settings && Object.keys(data.settings).length) await prisma.user.update({ where: { id: userId }, data: data.settings });
    if (data.profile) await prisma.profile.upsert({ where: { userId }, update: data.profile, create: { ...data.profile, userId } });

    await prisma.pantryItem.deleteMany({ where: { userId } });
    const pantryRows = data.pantry.flatMap((p) => {
      const product = byName.get(p.product);
      return product
        ? [{ userId, productId: product.id, quantity: p.quantity, unit: p.unit, expiresAt: p.expiresAt ? new Date(p.expiresAt) : null, alwaysHave: p.alwaysHave }]
        : [];
    });
    await prisma.pantryItem.createMany({ data: pantryRows });
    summary.pantry = pantryRows.length;

    for (const w of data.weights) {
      const date = new Date(w.date);
      await prisma.weightLog.upsert({ where: { userId_date: { userId, date } }, update: { weightKg: w.weightKg }, create: { userId, date, weightKg: w.weightKg } });
      summary.weights += 1;
    }

    for (const r of data.recipes) {
      if (r.source === "SEED") continue;
      const exists = await prisma.recipe.findFirst({ where: { ownerId: userId, title: r.title } });
      if (exists) continue;
      const parsed = r.ingredients.flatMap((i) => {
        const p = byName.get(i.product);
        return p ? [{ p, grams: i.grams, fromPantry: i.fromPantry }] : [];
      });
      if (!parsed.length) continue;
      const macros = computeMacros(parsed.map(({ p, grams }) => ({ grams, kcal: p.kcal, protein: p.protein, fat: p.fat, carbs: p.carbs })), r.servings);
      const tags = deriveTags(parsed.map(({ p, grams }) => ({ grams, category: p.category, name: p.name, allergens: p.allergens })), macros, r.timeMinutes);
      await prisma.recipe.create({
        data: {
          title: r.title,
          titleRu: r.titleRu ?? null,
          emoji: r.emoji ?? "🍽️",
          servings: r.servings,
          timeMinutes: r.timeMinutes,
          steps: r.steps,
          source: r.source,
          ownerId: userId,
          tags,
          mealSlots: ["LUNCH", "DINNER"],
          ...macros,
          ingredients: {
            create: parsed.map(({ p, grams, fromPantry }) => {
              const unit = defaultUnit(p);
              return { productId: p.id, grams, unit, amount: Math.round(fromGrams(grams, unit, p.gramsPerPiece) * 10) / 10, fromPantry };
            }),
          },
        },
      });
      summary.recipes += 1;
    }
    clearRecipeCache();

    for (const title of data.favorites) {
      const recipe = await prisma.recipe.findFirst({ where: { title, OR: [{ ownerId: userId }, { source: "SEED" }] } });
      if (!recipe) continue;
      await prisma.favorite.upsert({ where: { userId_recipeId: { userId, recipeId: recipe.id } }, update: {}, create: { userId, recipeId: recipe.id } });
      summary.favorites += 1;
    }
    res.json({ imported: summary });
  }),
);

settingsRouter.delete(
  "/account",
  asyncHandler(async (req, res) => {
    const userId = requireUser(req);
    const { password } = z.object({ password: z.string().min(1) }).parse(req.body);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await bcrypt.compare(password, user.passwordHash))) throw new HttpError(403, "Wrong password", "wrong_password");
    await prisma.user.delete({ where: { id: userId } });
    res.clearCookie("refresh_token", { path: "/api/auth" });
    res.status(204).end();
  }),
);
