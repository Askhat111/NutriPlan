import { createHash } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import { config } from "../../config.js";
import { prisma } from "../../db.js";
import { HttpError } from "../../lib/http.js";
import { daysBetween } from "../planner/dates.js";
import { rankCookable } from "../cookable.js";
import { loadPantryRows, today } from "../context.js";
import { calcTargets } from "../nutrition.js";
import { rowsToEntries } from "../pantryOps.js";
import { clearRecipeCache, loadRecipes, recipeInclude, toDetail, toPlanner } from "../recipeRepo.js";
import { AiFailure, requestRecipe, type AiRequest, type CatalogProduct, type LlmClient } from "./core.js";

let sharedClient: LlmClient | null = null;

export const getClient = (): LlmClient | null => {
  if (!config.anthropicKey) return null;
  if (!sharedClient) sharedClient = new Anthropic({ apiKey: config.anthropicKey }) as unknown as LlmClient;
  return sharedClient;
};

export interface GenerateInput {
  goal?: string;
  target?: { kcal: number; protein?: number; fat?: number; carbs?: number };
  slot: "BREAKFAST" | "LUNCH" | "DINNER" | "SNACK";
  maxMinutes: number;
  cuisine?: string;
  language: "en" | "ru" | "kk";
  variation?: number;
}

const roundTo = (n: number, step: number): number => Math.round(n / step) * step;

export const hashInput = (req: AiRequest): string => {
  const normalized = {
    pantry: req.pantry.map((p) => `${p.name}:${Math.round(p.quantity / 50)}:${p.expiresInDays === null ? "n" : Math.min(p.expiresInDays, 5)}`).sort(),
    goal: req.goal,
    target: { kcal: roundTo(req.target.kcal, 25), protein: roundTo(req.target.protein, 5), fat: roundTo(req.target.fat, 5), carbs: roundTo(req.target.carbs, 5) },
    allergies: [...req.allergies].map((a) => a.toLowerCase()).sort(),
    disliked: [...req.dislikedFoods].map((a) => a.toLowerCase()).sort(),
    maxMinutes: req.maxMinutes,
    cuisine: req.cuisine?.toLowerCase() ?? "",
    language: req.language,
    slot: req.slot,
    variation: req.variation ?? 0,
  };
  return createHash("sha256").update(JSON.stringify(normalized)).digest("hex");
};

export const usedToday = async (userId: string): Promise<number> =>
  prisma.aiGeneration.count({ where: { userId, cached: false, createdAt: { gte: new Date(Date.now() - 24 * 3600 * 1000) } } });

export interface GenerateOutcome {
  recipe: ReturnType<typeof toDetail>;
  source: "ai" | "cache" | "fallback";
  fallbackReason?: string;
  remaining: number;
}

export const generateForUser = async (
  userId: string,
  input: GenerateInput,
  client: LlmClient | null = getClient(),
  model: string = config.anthropicModel,
): Promise<GenerateOutcome> => {
  const profile = await prisma.profile.findUnique({ where: { userId } });
  if (!profile) throw new HttpError(400, "Complete your profile first", "profile_required");
  const goal = input.goal ?? profile.goal;
  const dayTargets = calcTargets(profile, profile.goal);
  const shares = { BREAKFAST: 0.28, LUNCH: 0.37, DINNER: 0.35, SNACK: 0.12 } as const;
  const target = {
    kcal: input.target?.kcal ?? Math.round(dayTargets.kcal * shares[input.slot]),
    protein: input.target?.protein ?? Math.round(dayTargets.protein * shares[input.slot]),
    fat: input.target?.fat ?? Math.round(dayTargets.fat * shares[input.slot]),
    carbs: input.target?.carbs ?? Math.round(dayTargets.carbs * shares[input.slot]),
  };
  const pantryItems = await prisma.pantryItem.findMany({ where: { userId }, include: { product: true } });
  const date = today();
  const req: AiRequest = {
    pantry: pantryItems
      .filter((i) => i.alwaysHave || i.quantity > 0)
      .map((i) => ({
        name: i.product.name,
        quantity: i.alwaysHave ? 0 : i.quantity,
        unit: i.unit.toLowerCase(),
        expiresInDays: i.expiresAt ? daysBetween(date, i.expiresAt.toISOString().slice(0, 10)) : null,
      }))
      .sort((a, b) => (a.expiresInDays ?? 999) - (b.expiresInDays ?? 999))
      .slice(0, 40),
    goal,
    target,
    allergies: profile.allergies,
    dislikedFoods: profile.dislikedFoods,
    maxMinutes: input.maxMinutes,
    cuisine: input.cuisine,
    language: input.language,
    slot: input.slot,
    variation: input.variation,
  };
  const inputHash = hashInput(req);
  const used = await usedToday(userId);
  const remainingAfter = (n: number): number => Math.max(0, config.aiDailyLimit - used - n);

  const cached = await prisma.aiGeneration.findFirst({
    where: { userId, inputHash, recipeId: { not: null } },
    orderBy: { createdAt: "desc" },
  });
  if (cached?.recipeId) {
    const recipe = await prisma.recipe.findUnique({ where: { id: cached.recipeId }, include: recipeInclude });
    if (recipe) {
      await prisma.aiGeneration.create({ data: { userId, inputHash, recipeId: recipe.id, cached: true } });
      return { recipe: toDetail(recipe), source: "cache", remaining: remainingAfter(0) };
    }
  }

  if (used >= config.aiDailyLimit) {
    throw new HttpError(429, `Daily AI generation limit (${config.aiDailyLimit}) reached`, "ai_limit_reached");
  }

  const fallback = async (reason: string): Promise<GenerateOutcome> => {
    const all = await loadRecipes(userId);
    const seeds = all.filter((r) => r.source === "SEED" && r.mealSlots.includes(input.slot));
    const ranked = rankCookable(seeds.map(toPlanner), rowsToEntries(await loadPantryRows(userId)), {
      allergies: profile.allergies,
      dislikedFoods: profile.dislikedFoods,
      goal: profile.goal,
    });
    const scored = ranked
      .map((c) => {
        const r = seeds.find((s) => s.id === c.recipeId)!;
        return { r, score: c.matchPercent - Math.abs(r.kcal - target.kcal) / 10 };
      })
      .sort((a, b) => b.score - a.score);
    const pick = scored[0]?.r;
    if (!pick) throw new HttpError(503, "Recipe generation is unavailable right now", "ai_unavailable");
    await prisma.aiGeneration.create({ data: { userId, inputHash, recipeId: null, cached: true } });
    return { recipe: toDetail(pick), source: "fallback", fallbackReason: reason, remaining: remainingAfter(0) };
  };

  if (!client) return fallback("no_api_key");

  const products = await prisma.product.findMany();
  const catalog: CatalogProduct[] = products.map((p) => ({
    id: p.id,
    name: p.name,
    nameRu: p.nameRu,
    category: p.category,
    kcal: p.kcal,
    protein: p.protein,
    fat: p.fat,
    carbs: p.carbs,
    allergens: p.allergens,
    gramsPerPiece: p.gramsPerPiece,
  }));
  const pantryIds = new Set(pantryItems.filter((i) => i.alwaysHave || i.quantity > 0).map((i) => i.productId));

  let resolved;
  try {
    resolved = await requestRecipe(client, model, req, catalog, pantryIds);
  } catch (e) {
    if (e instanceof AiFailure) return fallback(e.reason);
    console.error("AI generation error", e instanceof Error ? e.message : e);
    return fallback("upstream_error");
  }

  const created = await prisma.recipe.create({
    data: {
      title: resolved.title,
      titleRu: input.language === "ru" ? resolved.title : null,
      emoji: "✨",
      servings: resolved.servings,
      timeMinutes: resolved.timeMinutes,
      ...resolved.macros,
      tags: resolved.tags,
      mealSlots: [input.slot],
      steps: resolved.steps,
      cuisine: input.cuisine ?? null,
      source: "AI",
      ownerId: userId,
      ingredients: {
        create: resolved.ingredients.map((i) => ({
          productId: i.product.id,
          grams: i.grams,
          amount: i.amount,
          unit: i.unit,
          fromPantry: i.fromPantry,
        })),
      },
    },
    include: recipeInclude,
  });
  clearRecipeCache();
  await prisma.aiGeneration.create({ data: { userId, inputHash, recipeId: created.id, cached: false } });
  return { recipe: toDetail(created), source: "ai", remaining: remainingAfter(1) };
};

